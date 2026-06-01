import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';

import { serviceRequestDescription, executeServiceRequest } from './resources/serviceRequest';
import { taskDescription, executeTask } from './resources/task';
import { approvalDescription, executeApproval } from './resources/approval';

export class OOps implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OOps',
		name: 'oOps',
		icon: { light: 'file:oops.svg', dark: 'file:oops.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
		description: 'Interact with OOps — the N2 ITSM suite on Odoo',
		defaults: { name: 'OOps' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'oOpsApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Approval', value: 'approval' },
					{ name: 'Service Request', value: 'serviceRequest' },
					{ name: 'Task', value: 'task' },
				],
				default: 'serviceRequest',
			},
			...serviceRequestDescription,
			...taskDescription,
			...approvalDescription,
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
			try {
				let result: IDataObject | IDataObject[];
				if (resource === 'serviceRequest') {
					result = await executeServiceRequest.call(this, operation, i);
				} else if (resource === 'task') {
					result = await executeTask.call(this, operation, i);
				} else if (resource === 'approval') {
					result = await executeApproval.call(this, operation, i);
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`Unknown resource: ${resource}`,
						{ itemIndex: i },
					);
				}
				if (Array.isArray(result)) {
					for (const row of result) {
						returnData.push({ json: row, pairedItem: { item: i } });
					}
				} else {
					returnData.push({ json: result, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
