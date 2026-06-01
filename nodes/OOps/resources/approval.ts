import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from '../shared/transport';
import {
	getManyFields,
	parseDomain,
	parseFields,
	searchRead,
} from '../shared/read';
import { stampResumeUrlAndWait, waitFields } from '../shared/wait';

const MODEL = 'itsm.request.approval';
const RESOURCE = 'approval';

export const approvalDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			{
				name: 'Approve',
				value: 'approve',
				action: 'Approve',
				description: 'Mark a pending approval as approved on behalf of the approver',
			},
			{
				name: 'Ask',
				value: 'ask',
				action: 'Ask for approval',
				description:
					'Seed an approval record on a Service Request, asking the given user to decide',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many approvals',
				description: 'Search and read several approval records',
			},
			{
				name: 'Reject',
				value: 'reject',
				action: 'Reject',
				description: 'Mark a pending approval as rejected. Comment required by Odoo.',
			},
		],
		default: 'ask',
	},

	// ============================ Ask ========================================
	{
		displayName: 'Service Request ID',
		name: 'requestId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['ask'] },
		},
		description: 'ID of the itsm.request awaiting approval',
	},
	{
		displayName: 'Approver User ID',
		name: 'approverId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['ask'] },
		},
		description: 'User (res.users) ID of the approver',
	},
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['ask'] },
		},
		description: 'Optional context displayed to the approver',
	},

	// ============================ Wait for Completion ========================
	...waitFields(RESOURCE, ['ask']),

	// ============================ Approve / Reject ===========================
	{
		displayName: 'Record ID',
		name: 'recordId',
		type: 'number',
		required: true,
		default: 0,
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['approve', 'reject'] },
		},
		description: 'ID of the itsm.request.approval to decide on',
	},
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['approve'] },
		},
		description: 'Optional comment attached to the approval',
	},
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		required: true,
		typeOptions: { rows: 3 },
		default: '',
		displayOptions: {
			show: { resource: [RESOURCE], operation: ['reject'] },
		},
		description: 'Reason for rejection. Required by Odoo.',
	},

	// ============================ Get many ===================================
	...getManyFields(RESOURCE),
];

export async function executeApproval(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'ask') {
		const requestId = this.getNodeParameter('requestId', i) as number;
		const approverId = this.getNodeParameter('approverId', i) as number;
		const comment = this.getNodeParameter('comment', i, '') as string;
		const waitForCompletion = this.getNodeParameter(
			'waitForCompletion',
			i,
			false,
		) as boolean;

		const vals: IDataObject = {
			request_id: requestId,
			approver_id: approverId,
		};
		if (comment) vals.comment = comment;

		const id = await odooExecuteKw<number>(this, MODEL, 'create', [vals]);
		const out: IDataObject = {
			id,
			model: MODEL,
			request_id: requestId,
			approver_id: approverId,
		};
		if (waitForCompletion) {
			const maxWaitHours = this.getNodeParameter('maxWaitHours', i, 720) as number;
			await stampResumeUrlAndWait(this, i, MODEL, id, maxWaitHours);
			out.waiting = true;
		}
		return out;
	}

	if (operation === 'approve') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const comment = this.getNodeParameter('comment', i, '') as string;
		const kwargs: Record<string, unknown> = {};
		if (comment) kwargs.comment = comment;
		await odooExecuteKw(this, MODEL, 'action_approve', [[recordId]], kwargs);
		return { id: recordId, model: MODEL, operation: 'approve' };
	}

	if (operation === 'reject') {
		const recordId = this.getNodeParameter('recordId', i) as number;
		const comment = this.getNodeParameter('comment', i) as string;
		await odooExecuteKw(this, MODEL, 'action_reject', [[recordId]], { comment });
		return { id: recordId, model: MODEL, operation: 'reject' };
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

	throw new Error(`Unknown operation for Approval: ${operation}`);
}
