import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from '../shared/transport';
import {
	getFields,
	getManyFields,
	parseDomain,
	parseFields,
	readOne,
	searchRead,
} from '../shared/read';
import { stampResumeUrlAndWait, waitFields } from '../shared/wait';

const MODEL = 'itsm.request.task';
const RESOURCE = 'task';

export const taskDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a task',
				description: 'Add a task on an existing Service Request',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a task',
				description: 'Read fields from a single task by ID',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many tasks',
				description: 'Search and read several tasks',
			},
			{
				name: 'Mark as Done',
				value: 'markDone',
				action: 'Mark a task as done',
				description: 'Move a task to the done state',
			},
			{
				name: 'Start',
				value: 'start',
				action: 'Start a task',
				description: 'Move a task from to do to in progress',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a task',
				description: 'Update editable fields on an existing task',
			},
		],
		default: 'create',
	},

	// ============================ Create =====================================
	{
		displayName: 'Service Request ID',
		name: 'requestId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'ID of the itsm.request the task belongs to',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'Task title (visible to the assignee)',
	},
	{
		displayName: 'Sequence',
		name: 'sequence',
		type: 'number',
		default: 10,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description:
			'Order in which the task runs. Same sequence as another task = parallel. Different sequence = cascade.',
	},
	{
		displayName: 'Assignee User ID',
		name: 'assigneeId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'User (res.users) ID of the assignee. Leave 0 for none.',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'Long-form description shown to the assignee',
	},

	// ============================ Wait for Completion ========================
	...waitFields(RESOURCE, ['create']),

	// ============================ Update / Start / MarkDone ==================
	{
		displayName: 'Record ID',
		name: 'recordId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: {
				resource: [RESOURCE],
				operation: ['update', 'start', 'markDone'],
			},
		},
		description: 'ID of the task to act on',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave empty to keep the current value',
	},
	{
		displayName: 'Sequence',
		name: 'sequence',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave 0 to keep the current value',
	},
	{
		displayName: 'Assignee User ID',
		name: 'assigneeId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave 0 to keep the current value',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave empty to keep the current value',
	},
	{
		displayName: 'Notes',
		name: 'notes',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Free-form notes from the assignee. Leave empty to keep the current value.',
	},

	// ============================ Get / Get many =============================
	...getFields(RESOURCE),
	...getManyFields(RESOURCE),
];

export async function executeTask(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'create') {
		const requestId = this.getNodeParameter('requestId', i) as number;
		const name = this.getNodeParameter('name', i) as string;
		const sequence = this.getNodeParameter('sequence', i, 10) as number;
		const assigneeId = this.getNodeParameter('assigneeId', i, 0) as number;
		const description = this.getNodeParameter('description', i, '') as string;
		const waitForCompletion = this.getNodeParameter(
			'waitForCompletion',
			i,
			false,
		) as boolean;

		const vals: IDataObject = {
			request_id: requestId,
			name,
			sequence,
		};
		if (assigneeId) vals.assignee_id = assigneeId;
		if (description) vals.description = description;

		const id = await odooExecuteKw<number>(this, MODEL, 'create', [vals]);
		const out: IDataObject = { id, model: MODEL, request_id: requestId };
		if (waitForCompletion) {
			const maxWaitHours = this.getNodeParameter('maxWaitHours', i, 720) as number;
			await stampResumeUrlAndWait(this, i, MODEL, id, maxWaitHours);
			out.waiting = true;
		}
		return out;
	}

	if (operation === 'update') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const name = this.getNodeParameter('name', i, '') as string;
		const sequence = this.getNodeParameter('sequence', i, 0) as number;
		const assigneeId = this.getNodeParameter('assigneeId', i, 0) as number;
		const description = this.getNodeParameter('description', i, '') as string;
		const notes = this.getNodeParameter('notes', i, '') as string;

		const vals: IDataObject = {};
		if (name) vals.name = name;
		if (sequence) vals.sequence = sequence;
		if (assigneeId) vals.assignee_id = assigneeId;
		if (description) vals.description = description;
		if (notes) vals.notes = notes;

		if (Object.keys(vals).length === 0) {
			return { id: recordId, model: MODEL, updated: false };
		}

		await odooExecuteKw<boolean>(this, MODEL, 'write', [[recordId], vals]);
		return { id: recordId, model: MODEL, updated: true };
	}

	if (operation === 'get') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const fields = parseFields(this.getNodeParameter('fields', i, '') as string);
		return readOne(this, MODEL, recordId, fields);
	}

	if (operation === 'getMany') {
		const domain = parseDomain(
			this,
			this.getNodeParameter('domain', i, '[]') as string,
			i,
		);
		const fields = parseFields(this.getNodeParameter('fields', i, '') as string);
		const limit = this.getNodeParameter('limit', i, 50) as number;
		const offset = this.getNodeParameter('offset', i, 0) as number;
		const order = this.getNodeParameter('order', i, '') as string;
		return searchRead(this, MODEL, domain, fields, limit, offset, order);
	}

	if (operation === 'start') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		await odooExecuteKw(this, MODEL, 'action_start', [[recordId]]);
		return { id: recordId, model: MODEL, operation: 'start' };
	}

	if (operation === 'markDone') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		await odooExecuteKw(this, MODEL, 'action_done', [[recordId]]);
		return { id: recordId, model: MODEL, operation: 'markDone' };
	}

	throw new Error(`Unknown operation for Task: ${operation}`);
}
