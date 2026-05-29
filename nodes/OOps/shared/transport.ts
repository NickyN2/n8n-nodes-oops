import type {
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

interface OOpsCredentials {
	baseUrl: string;
	database: string;
	username: string;
	apiKey: string;
}

interface JsonRpcResponse<T = unknown> {
	jsonrpc: string;
	id?: number | null;
	result?: T;
	error?: { code: number; message: string; data?: unknown };
}

type AnyContext = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

// Module-level uid cache: avoids re-authenticating on every call.
// Keyed by (baseUrl, database, username). Lives for the worker's lifetime.
const uidCache: Map<string, number> = new Map();

function cacheKey(creds: OOpsCredentials): string {
	return `${creds.baseUrl}|${creds.database}|${creds.username}`;
}

async function jsonRpcCall<T = unknown>(
	context: AnyContext,
	baseUrl: string,
	service: string,
	method: string,
	args: unknown[],
): Promise<T> {
	const url = `${baseUrl.replace(/\/+$/, '')}/jsonrpc`;
	const options: IHttpRequestOptions = {
		method: 'POST',
		url,
		headers: { 'Content-Type': 'application/json' },
		body: {
			jsonrpc: '2.0',
			method: 'call',
			params: { service, method, args },
		},
		json: true,
	};
	const res = (await context.helpers.httpRequest(options)) as JsonRpcResponse<T>;
	if (res.error) {
		const data = res.error.data as { message?: string; debug?: string } | undefined;
		const detail = data?.message ?? res.error.message;
		throw new Error(`Odoo error (${res.error.code}): ${detail}`);
	}
	return res.result as T;
}

async function authenticate(context: AnyContext, creds: OOpsCredentials): Promise<number> {
	const key = cacheKey(creds);
	const cached = uidCache.get(key);
	if (cached) return cached;
	const uid = await jsonRpcCall<number>(context, creds.baseUrl, 'common', 'authenticate', [
		creds.database,
		creds.username,
		creds.apiKey,
		{},
	]);
	if (!uid || typeof uid !== 'number') {
		throw new Error(
			'OOps authentication failed — check database, username and API key on the OOps API credential.',
		);
	}
	uidCache.set(key, uid);
	return uid;
}

/**
 * Call an Odoo model method via JSON-RPC `object.execute_kw`.
 *
 * Example: odooExecuteKw(ctx, 'itsm.request', 'write', [[95], { state: 'done' }])
 */
export async function odooExecuteKw<T = unknown>(
	context: AnyContext,
	model: string,
	method: string,
	args: unknown[] = [],
	kwargs: Record<string, unknown> = {},
): Promise<T> {
	const creds = (await context.getCredentials('oOpsApi')) as unknown as OOpsCredentials;
	const uid = await authenticate(context, creds);
	return jsonRpcCall<T>(context, creds.baseUrl, 'object', 'execute_kw', [
		creds.database,
		uid,
		creds.apiKey,
		model,
		method,
		args,
		kwargs,
	]);
}
