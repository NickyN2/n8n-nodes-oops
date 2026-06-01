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

const MODEL = 'itsm.request';
const RESOURCE = 'serviceRequest';

export const serviceRequestDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			{
				name: 'Approve External',
				value: 'approveExternal',
				action: 'Approve a request externally',
				description:
					'Approve a custom-strategy request awaiting approval, on behalf of an external system',
			},
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel a request',
				description: 'Cancel a Service Request unless it is already done or cancelled',
			},
			{
				name: 'Comment in Chatter',
				value: 'comment',
				action: 'Post a message in the chatter',
				description: 'Post a public message in the request chatter',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a service request',
				description: 'Create a new OOps Service Request from a catalog item',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a service request',
				description: 'Read fields from a single Service Request by ID',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many service requests',
				description: 'Search and read several Service Requests',
			},
			{
				name: 'Mark as Done',
				value: 'markDone',
				action: 'Mark a request as done',
				description: 'Move a Service Request to the done state',
			},
			{
				name: 'Reject External',
				value: 'rejectExternal',
				action: 'Reject a request externally',
				description:
					'Reject a custom-strategy request awaiting approval, on behalf of an external system',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a service request',
				description: 'Update editable fields on an existing Service Request',
			},
		],
		default: 'create',
	},

	// ============================ Create =====================================
	{
		displayName: 'Catalog Item ID',
		name: 'catalogId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'ID of the itsm.service.catalog item the request is based on',
	},
	{
		displayName: 'Short Description',
		name: 'shortDescription',
		type: 'string',
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description: 'Short summary shown in the request list and chatter subject',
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
		description: 'Long-form description of the request',
	},
	{
		displayName: 'Requester User ID',
		name: 'requesterId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['create'] },
		},
		description:
			'User (res.users) ID of the requester. Leave 0 to default to the API key owner.',
	},

	// ============================ Update =====================================
	{
		displayName: 'Record ID',
		name: 'recordId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: {
				resource: [RESOURCE],
				operation: [
					'update',
					'comment',
					'cancel',
					'markDone',
					'approveExternal',
					'rejectExternal',
				],
			},
		},
		description: 'ID of the Service Request to act on',
	},
	{
		displayName: 'Short Description',
		name: 'shortDescription',
		type: 'string',
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave empty to keep the current value',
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
		displayName: 'Requester User ID',
		name: 'requesterId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave 0 to keep the current value',
	},
	{
		displayName: 'Fulfiller User ID',
		name: 'fulfillerId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'User (res.users) ID of the fulfiller. Leave 0 to keep the current value.',
	},
	{
		displayName: 'Catalog Item ID',
		name: 'catalogId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['update'] },
		},
		description: 'Leave 0 to keep the current value',
	},

	// ============================ Comment ====================================
	{
		displayName: 'Body',
		name: 'body',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 4 },
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['comment'] },
		},
		description: 'Message body. HTML is supported.',
	},

	// ============================ Approve / Reject external ==================
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		default: '',
		typeOptions: { rows: 3 },
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['approveExternal'] },
		},
		description: 'Optional comment attached to the approval message',
	},
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		required: true,
		default: '',
		typeOptions: { rows: 3 },
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['rejectExternal'] },
		},
		description: 'Reason for rejection. Required by Odoo.',
	},

	// ============================ Get / Get many =============================
	...getFields(RESOURCE),
	...getManyFields(RESOURCE),
];

export async function executeServiceRequest(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'create') {
		const catalogId = this.getNodeParameter('catalogId', i) as number;
		const shortDescription = this.getNodeParameter('shortDescription', i, '') as string;
		const description = this.getNodeParameter('description', i, '') as string;
		const requesterId = this.getNodeParameter('requesterId', i, 0) as number;

		const vals: IDataObject = { catalog_id: catalogId };
		if (shortDescription) vals.short_description = shortDescription;
		if (description) vals.description = description;
		if (requesterId) vals.requester_id = requesterId;

		const id = await odooExecuteKw<number>(this, MODEL, 'create', [vals]);
		return { id, model: MODEL };
	}

	if (operation === 'update') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const shortDescription = this.getNodeParameter('shortDescription', i, '') as string;
		const description = this.getNodeParameter('description', i, '') as string;
		const requesterId = this.getNodeParameter('requesterId', i, 0) as number;
		const fulfillerId = this.getNodeParameter('fulfillerId', i, 0) as number;
		const catalogId = this.getNodeParameter('catalogId', i, 0) as number;

		const vals: IDataObject = {};
		if (shortDescription) vals.short_description = shortDescription;
		if (description) vals.description = description;
		if (requesterId) vals.requester_id = requesterId;
		if (fulfillerId) vals.fulfiller_id = fulfillerId;
		if (catalogId) vals.catalog_id = catalogId;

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

	if (operation === 'comment') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const body = this.getNodeParameter('body', i) as string;
		const messageId = await odooExecuteKw<number>(
			this,
			MODEL,
			'message_post',
			[[recordId]],
			{ body, message_type: 'comment', subtype_xmlid: 'mail.mt_comment' },
		);
		return { id: recordId, model: MODEL, message_id: messageId };
	}

	if (operation === 'cancel') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		await odooExecuteKw(this, MODEL, 'action_cancel', [[recordId]]);
		return { id: recordId, model: MODEL, operation: 'cancel' };
	}

	if (operation === 'markDone') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		await odooExecuteKw(this, MODEL, 'action_done', [[recordId]]);
		return { id: recordId, model: MODEL, operation: 'markDone' };
	}

	if (operation === 'approveExternal') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const comment = this.getNodeParameter('comment', i, '') as string;
		const kwargs: Record<string, unknown> = {};
		if (comment) kwargs.comment = comment;
		await odooExecuteKw(this, MODEL, 'action_approve_external', [[recordId]], kwargs);
		return { id: recordId, model: MODEL, operation: 'approveExternal' };
	}

	if (operation === 'rejectExternal') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const comment = this.getNodeParameter('comment', i) as string;
		await odooExecuteKw(
			this,
			MODEL,
			'action_reject_external',
			[[recordId]],
			{ comment },
		);
		return { id: recordId, model: MODEL, operation: 'rejectExternal' };
	}

	throw new Error(`Unknown operation for Service Request: ${operation}`);
}
