import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from '../shared/transport';

export const serviceRequestDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['serviceRequest'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a service request',
				description: 'Create a new OOps Service Request from a catalog item',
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
			show: { resource: ['serviceRequest'], operation: ['create'] },
		},
		description: 'ID of the itsm.service.catalog item the request is based on',
	},
	{
		displayName: 'Short Description',
		name: 'shortDescription',
		type: 'string',
		default: '',
		displayOptions: {
			show: { resource: ['serviceRequest'], operation: ['create'] },
		},
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: {
			show: { resource: ['serviceRequest'], operation: ['create'] },
		},
	},
	{
		displayName: 'Requester User ID',
		name: 'requesterId',
		type: 'number',
		default: 0,
		displayOptions: {
			show: { resource: ['serviceRequest'], operation: ['create'] },
		},
		description:
			'User (res.users) ID of the requester. Leave 0 to default to the API key owner.',
	},
];

export async function executeServiceRequest(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject> {
	if (operation === 'create') {
		const catalogId = this.getNodeParameter('catalogId', i) as number;
		const shortDescription = this.getNodeParameter('shortDescription', i, '') as string;
		const description = this.getNodeParameter('description', i, '') as string;
		const requesterId = this.getNodeParameter('requesterId', i, 0) as number;

		const vals: IDataObject = { catalog_id: catalogId };
		if (shortDescription) vals.short_description = shortDescription;
		if (description) vals.description = description;
		if (requesterId) vals.requester_id = requesterId;

		const id = await odooExecuteKw<number>(this, 'itsm.request', 'create', [vals]);
		return { id, model: 'itsm.request' };
	}

	throw new Error(`Unknown operation for Service Request: ${operation}`);
}
