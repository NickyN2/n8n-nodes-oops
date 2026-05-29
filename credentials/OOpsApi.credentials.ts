import type {
	ICredentialType,
	Icon,
	INodeProperties,
	ICredentialTestRequest,
} from 'n8n-workflow';

export class OOpsApi implements ICredentialType {
	name = 'oOpsApi';

	displayName = 'OOps API';

	icon: Icon = { light: 'file:../nodes/OOps/oops.svg', dark: 'file:../nodes/OOps/oops.dark.svg' };

	documentationUrl = 'https://github.com/NickyN2/n8n-nodes-oops';

	properties: INodeProperties[] = [
		{
			displayName: 'Odoo URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			placeholder: 'https://your-instance.odoo.com',
			description: 'Base URL of your OOps / Odoo instance (no trailing slash).',
			required: true,
		},
		{
			displayName: 'Database',
			name: 'database',
			type: 'string',
			default: '',
			placeholder: 'e.g. my-database',
			description:
				'Odoo database name. Visible in the URL of the database selector if you have multiple.',
			required: true,
		},
		{
			displayName: 'Username',
			name: 'username',
			type: 'string',
			default: '',
			placeholder: 'n8n-service@example.com',
			description:
				'Login of the OOps service user. We recommend a dedicated user (e.g. n8n-service) with the ITSM Fulfiller group.',
			required: true,
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'API key generated in Odoo: Settings → Users → <user> → Account Security → New API Key.',
			required: true,
		},
	];

	test: ICredentialTestRequest = {
		request: {
			method: 'POST',
			baseURL: '={{ $credentials.baseUrl.replace(/\\/+$/, "") }}',
			url: '/jsonrpc',
			headers: { 'Content-Type': 'application/json' },
			body: {
				jsonrpc: '2.0',
				method: 'call',
				params: {
					service: 'common',
					method: 'authenticate',
					args: [
						'={{ $credentials.database }}',
						'={{ $credentials.username }}',
						'={{ $credentials.apiKey }}',
						{},
					],
				},
			},
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'error',
					value: '',
					message: 'Invalid credentials — check database, username and API key.',
				},
			},
		],
	};
}
