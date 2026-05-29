import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from '../shared/transport';

export const taskDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['task'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a task',
				description: 'Add a task on an existing Service Request',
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
			show: { resource: ['task'], operation: ['create'] },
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
			show: { resource: ['task'], operation: ['create'] },
		},
		description: 'Task title (visible to the assignee)',
	},
	{
		displayName: 'Sequence',
		name: 'sequence',
		type: 'number',
		default: 10,
		displayOptions: {
			show: { resource: ['task'], operation: ['create'] },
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
			show: { resource: ['task'], operation: ['create'] },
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
			show: { resource: ['task'], operation: ['create'] },
		},
	},
];

export async function executeTask(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject> {
	if (operation === 'create') {
		const requestId = this.getNodeParameter('requestId', i) as number;
		const name = this.getNodeParameter('name', i) as string;
		const sequence = this.getNodeParameter('sequence', i, 10) as number;
		const assigneeId = this.getNodeParameter('assigneeId', i, 0) as number;
		const description = this.getNodeParameter('description', i, '') as string;

		const vals: IDataObject = {
			request_id: requestId,
			name,
			sequence,
		};
		if (assigneeId) vals.assignee_id = assigneeId;
		if (description) vals.description = description;

		const id = await odooExecuteKw<number>(this, 'itsm.request.task', 'create', [vals]);
		return { id, model: 'itsm.request.task', request_id: requestId };
	}

	throw new Error(`Unknown operation for Task: ${operation}`);
}
