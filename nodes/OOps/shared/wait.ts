import { NodeOperationError } from 'n8n-workflow';
import type {
	IExecuteFunctions,
	INodeProperties,
} from 'n8n-workflow';
import { odooExecuteKw } from './transport';

const HOURS_TO_MS = 3_600_000;

/**
 * Boolean "Wait for Completion" + numeric "Max Wait (Hours)" fields, shown
 * only on the given resource/operation combos. The max-wait field hides
 * itself until the boolean is on.
 */
export function waitFields(
	resource: string,
	operations: string[],
): INodeProperties[] {
	return [
		{
			displayName: 'Wait for Completion',
			name: 'waitForCompletion',
			type: 'boolean',
			default: false,
			displayOptions: {
				show: { resource: [resource], operation: operations },
			},
			description:
				'Whether to pause the workflow until the record reaches its terminal state (approval decided, task done). Requires the Odoo module itsm_n8n_callbacks.',
		},
		{
			displayName: 'Max Wait (Hours)',
			name: 'maxWaitHours',
			type: 'number',
			default: 720,
			typeOptions: { minValue: 1 },
			displayOptions: {
				show: {
					resource: [resource],
					operation: operations,
					waitForCompletion: [true],
				},
			},
			description:
				'How long to wait before resuming with a timeout. Default 720 hours (30 days).',
		},
	];
}

/**
 * Stamp the workflow's resume URL on the freshly created Odoo record, then
 * put the n8n execution to sleep until either the Odoo callback fires
 * (record transitioned) or the max-wait deadline is reached.
 *
 * Throws NodeOperationError if the resume URL is unavailable, or if the
 * Odoo write fails (most likely cause: itsm_n8n_callbacks is not installed,
 * so the n8n_resume_url field does not exist on the model).
 */
export async function stampResumeUrlAndWait(
	context: IExecuteFunctions,
	itemIndex: number,
	model: string,
	recordId: number,
	maxWaitHours: number,
): Promise<void> {
	const resumeUrl = context.evaluateExpression(
		'={{ $execution?.resumeUrl }}',
		itemIndex,
	) as string | undefined;
	if (!resumeUrl) {
		throw new NodeOperationError(
			context.getNode(),
			'Could not retrieve $execution.resumeUrl. Wait for Completion requires a workflow execution context that supports pausing.',
			{ itemIndex },
		);
	}
	try {
		await odooExecuteKw(context, model, 'write', [
			[recordId],
			{ n8n_resume_url: resumeUrl },
		]);
	} catch (e) {
		throw new NodeOperationError(
			context.getNode(),
			'Could not stamp the resume URL on the Odoo record. The Odoo module itsm_n8n_callbacks must be installed for Wait for Completion to work. Original error: ' +
				(e as Error).message,
			{ itemIndex },
		);
	}
	const waitTill = new Date(Date.now() + maxWaitHours * HOURS_TO_MS);
	await context.putExecutionToWait(waitTill);
}
