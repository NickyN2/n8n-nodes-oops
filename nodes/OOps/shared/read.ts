import { NodeOperationError } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from './transport';

export function getFields(resource: string): INodeProperties[] {
	return [
		{
			displayName: 'Record ID',
			name: 'recordId',
			type: 'number',
			required: true,
			default: 0,
			displayOptions: { show: { resource: [resource], operation: ['get'] } },
			description: 'ID of the record to read',
		},
		{
			displayName: 'Fields',
			name: 'fields',
			type: 'string',
			default: '',
			displayOptions: { show: { resource: [resource], operation: ['get'] } },
			description:
				'Comma-separated list of fields to return. Leave empty for all fields.',
			placeholder: 'name,state,requester_id',
		},
	];
}

export function getManyFields(resource: string): INodeProperties[] {
	return [
		{
			displayName: 'Domain (JSON)',
			name: 'domain',
			type: 'string',
			default: '[]',
			displayOptions: {
				show: { resource: [resource], operation: ['getMany'] },
			},
			description:
				'Odoo search domain as JSON. Example: [["state","=","new"]].',
			placeholder: '[["state","=","new"]]',
		},
		{
			displayName: 'Fields',
			name: 'fields',
			type: 'string',
			default: '',
			displayOptions: {
				show: { resource: [resource], operation: ['getMany'] },
			},
			description:
				'Comma-separated list of fields to return. Leave empty for all fields.',
			placeholder: 'name,state',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			default: 50,
			typeOptions: { minValue: 1 },
			displayOptions: {
				show: { resource: [resource], operation: ['getMany'] },
			},
			description: 'Max number of results to return',
		},
		{
			displayName: 'Offset',
			name: 'offset',
			type: 'number',
			default: 0,
			displayOptions: {
				show: { resource: [resource], operation: ['getMany'] },
			},
			description: 'Number of records to skip',
		},
		{
			displayName: 'Order',
			name: 'order',
			type: 'string',
			default: '',
			displayOptions: {
				show: { resource: [resource], operation: ['getMany'] },
			},
			description:
				'Odoo order clause, e.g. "create_date desc". Leave empty for the model default.',
			placeholder: 'create_date desc',
		},
	];
}

export function parseFields(raw: string): string[] {
	return raw
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
}

export function parseDomain(
	context: IExecuteFunctions,
	raw: string,
	itemIndex: number,
): unknown[] {
	if (!raw || raw.trim() === '') return [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (e) {
		throw new NodeOperationError(
			context.getNode(),
			`Invalid domain JSON: ${(e as Error).message}`,
			{ itemIndex },
		);
	}
	if (!Array.isArray(parsed)) {
		throw new NodeOperationError(
			context.getNode(),
			'Domain must be a JSON array of tuples.',
			{ itemIndex },
		);
	}
	return parsed;
}

export async function readOne(
	context: IExecuteFunctions,
	model: string,
	recordId: number,
	fields: string[],
): Promise<IDataObject> {
	const kwargs = fields.length ? { fields } : {};
	const records = await odooExecuteKw<IDataObject[]>(
		context,
		model,
		'read',
		[[recordId]],
		kwargs,
	);
	if (!records || records.length === 0) {
		throw new Error(`${model} record ${recordId} not found.`);
	}
	return records[0];
}

export async function searchRead(
	context: IExecuteFunctions,
	model: string,
	domain: unknown[],
	fields: string[],
	limit: number,
	offset: number,
	order: string,
): Promise<IDataObject[]> {
	const kwargs: Record<string, unknown> = { limit, offset };
	if (fields.length) kwargs.fields = fields;
	if (order) kwargs.order = order;
	return odooExecuteKw<IDataObject[]>(
		context,
		model,
		'search_read',
		[domain],
		kwargs,
	);
}
