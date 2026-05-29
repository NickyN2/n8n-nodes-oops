import type {
	IDataObject,
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from '../shared/transport';

export const approvalDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['approval'] } },
		options: [
			{
				name: 'Ask',
				value: 'ask',
				action: 'Ask for approval',
				description:
					'Seed an approval record on a Service Request, asking the given user to decide',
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
			show: { resource: ['approval'], operation: ['ask'] },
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
			show: { resource: ['approval'], operation: ['ask'] },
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
			show: { resource: ['approval'], operation: ['ask'] },
		},
		description: 'Optional context displayed to the approver',
	},
];

export async function executeApproval(
	this: IExecuteFunctions,
	operation: string,
	i: number,
): Promise<IDataObject> {
	if (operation === 'ask') {
		const requestId = this.getNodeParameter('requestId', i) as number;
		const approverId = this.getNodeParameter('approverId', i) as number;
		const comment = this.getNodeParameter('comment', i, '') as string;

		const vals: IDataObject = {
			request_id: requestId,
			approver_id: approverId,
		};
		if (comment) vals.comment = comment;

		const id = await odooExecuteKw<number>(this, 'itsm.request.approval', 'create', [vals]);
		return { id, model: 'itsm.request.approval', request_id: requestId, approver_id: approverId };
	}

	throw new Error(`Unknown operation for Approval: ${operation}`);
}
