/**
 * Reference for the ODC server connector (SPEC-0002-R15).
 *
 * This is a worked example and a test artefact. The production connector
 * is built in ODC Studio from odc/server-connector.md. This file is not
 * part of the published package and is never run on a device.
 */
import type { KnownErrorCode, Region } from '../src/errors.js';
import { isRegion } from '../src/errors.js';

/** Verkada API host per region (SPEC-0002, region to host). */
export const REGION_HOSTS: Readonly<Record<Region, string>> = {
  US: 'https://api.verkada.com',
  OHIO: 'https://api.oh.verkada.com',
  EU: 'https://api.eu.verkada.com',
  AU: 'https://api.au.verkada.com',
  GOV: 'https://api.verkadagov.com',
};

/**
 * The connector side of the HTTP rule (SPEC-0008). `status` is undefined when
 * no response was received. A 401 has already had its one retry, so it is a refusal.
 */
export function codeForHttpStatus(status: number | undefined): KnownErrorCode {
  if (status === undefined || status === 0) return 'NetworkError';
  if (status === 429) return 'RateLimited';
  if (status >= 500 && status <= 599) return 'UpstreamUnavailable';
  return 'UpstreamRejected';
}

export interface HttpRequest {
  method: 'GET' | 'POST' | 'PUT';
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  body: string;
}

/** Rejects when no response was received. */
export type HttpClient = (request: HttpRequest) => Promise<HttpResponse>;

export interface ConnectorSettings {
  /** From an ODC secret setting. Never returned, never logged. */
  apiKey: string;
  region: string;
  clientId: string;
}

/** The signed-in ODC user, or undefined when there is no session. */
export interface Session {
  userId: string;
  isAdmin: boolean;
}

export interface ConnectorDeps {
  http: HttpClient;
  /** Milliseconds since the epoch. */
  now: () => number;
  settings: () => ConnectorSettings;
  /**
   * What Verkada holds in this person's external ID field, read on the server.
   * An ID from another system or the person's email, for example (R17).
   */
  lookupExternalId: (odcUserId: string) => Promise<string | undefined>;
  /** Receives event names and codes only. */
  log?: (line: string) => void;
}

export interface ConnectorResult {
  Success: boolean;
  ErrorCode?: KnownErrorCode;
  ErrorMessage?: string;
  HttpStatus?: number;
}

export interface CreatePassSessionResult extends ConnectorResult {
  SdkToken?: string;
}

export interface SetBleUnlockResult extends ConnectorResult {
  BleUnlock?: boolean;
}

export interface GetPassConfigResult extends ConnectorResult {
  Region?: string;
  ClientId?: string;
}

/** SPEC-0002-R04. Verkada's API token lasts 30 minutes. */
export const API_TOKEN_MAX_AGE_MS = 25 * 60 * 1000;

const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;

export function isValidCodeChallenge(value: unknown): value is string {
  return typeof value === 'string' && CHALLENGE_PATTERN.test(value);
}

interface Failure {
  code: KnownErrorCode;
  message: string;
  status?: number;
}

type Outcome<T> = { ok: true; value: T } | { ok: false; failure: Failure };

function parseObject(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Verkada error bodies carry id, error_code and message. None is a secret. */
function upstreamMessage(status: number, body: string): string {
  const parsed = parseObject(body);
  const code = typeof parsed.error_code === 'string' ? parsed.error_code : '';
  const message = typeof parsed.message === 'string' ? parsed.message : '';
  const detail = [code, message].filter((part) => part !== '').join(': ');
  return detail === '' ? `Verkada returned HTTP ${status}.` : `Verkada returned HTTP ${status}. ${detail}`;
}

export interface Connector {
  CreatePassSession(session: Session | undefined, input: { CodeChallenge: string }): Promise<CreatePassSessionResult>;
  SetBleUnlock(session: Session | undefined, input: { VerkadaUserId: string; Active: boolean }): Promise<SetBleUnlockResult>;
  GetPassConfig(session: Session | undefined): Promise<GetPassConfigResult>;
}

export function createConnector(deps: ConnectorDeps): Connector {
  let cached: { token: string; fetchedAt: number } | undefined;
  const log = (line: string): void => deps.log?.(line);

  const toResult = <T extends ConnectorResult>(action: string, failure: Failure): T => {
    log(`${action} ${failure.code}`);
    return {
      Success: false,
      ErrorCode: failure.code,
      ErrorMessage: failure.message,
      ...(failure.status === undefined ? {} : { HttpStatus: failure.status }),
    } as T;
  };

  const host = (): Outcome<{ host: string; settings: ConnectorSettings }> => {
    const settings = deps.settings();
    if (!settings.apiKey || !settings.region) {
      return { ok: false, failure: { code: 'ConfigurationError', message: 'The Verkada API key or region setting is missing.' } };
    }
    if (!isRegion(settings.region)) {
      return { ok: false, failure: { code: 'InvalidRegion', message: 'Region must be US, OHIO, EU, AU or GOV.' } };
    }
    return { ok: true, value: { host: REGION_HOSTS[settings.region], settings } };
  };

  const send = async (request: HttpRequest): Promise<Outcome<HttpResponse>> => {
    try {
      return { ok: true, value: await deps.http(request) };
    } catch {
      return { ok: false, failure: { code: codeForHttpStatus(undefined), message: 'No response from Verkada.' } };
    }
  };

  const apiToken = async (base: string, apiKey: string): Promise<Outcome<string>> => {
    if (cached && deps.now() - cached.fetchedAt < API_TOKEN_MAX_AGE_MS) {
      return { ok: true, value: cached.token };
    }
    cached = undefined;
    const sent = await send({ method: 'POST', url: `${base}/token`, headers: { 'x-api-key': apiKey, accept: 'application/json' } });
    if (!sent.ok) return sent;
    const response = sent.value;
    if (response.status < 200 || response.status > 299) {
      return {
        ok: false,
        failure: { code: codeForHttpStatus(response.status), message: upstreamMessage(response.status, response.body), status: response.status },
      };
    }
    const token = parseObject(response.body).token;
    if (typeof token !== 'string' || token === '') {
      return { ok: false, failure: { code: 'UpstreamRejected', message: 'Verkada returned no API token.', status: response.status } };
    }
    cached = { token, fetchedAt: deps.now() };
    log('ApiTokenFetched');
    return { ok: true, value: token };
  };

  /** One authorised call. On 401 the cached API token is dropped and the call is retried once (R04). */
  const authorised = async (
    base: string,
    apiKey: string,
    build: (token: string) => HttpRequest,
  ): Promise<Outcome<HttpResponse>> => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const token = await apiToken(base, apiKey);
      if (!token.ok) return token;
      const sent = await send(build(token.value));
      if (!sent.ok) return sent;
      const response = sent.value;
      if (response.status >= 200 && response.status <= 299) return sent;
      if (response.status === 401 && attempt === 0) {
        cached = undefined;
        continue;
      }
      return {
        ok: false,
        failure: { code: codeForHttpStatus(response.status), message: upstreamMessage(response.status, response.body), status: response.status },
      };
    }
    return { ok: false, failure: { code: 'Unknown', message: 'Retry loop ended without a result.' } };
  };

  const jsonHeaders = (token: string): Record<string, string> => ({
    'x-verkada-auth': token,
    'content-type': 'application/json',
    accept: 'application/json',
  });

  return {
    async CreatePassSession(session, input) {
      const action = 'CreatePassSession';
      if (!session) return toResult(action, { code: 'NotAuthorised', message: 'No signed-in user.' });
      if (!isValidCodeChallenge(input?.CodeChallenge)) {
        return toResult(action, { code: 'InvalidChallenge', message: 'CodeChallenge must be 43 to 128 base64url characters.' });
      }
      const target = host();
      if (!target.ok) return toResult(action, target.failure);
      const externalId = await deps.lookupExternalId(session.userId);
      if (!externalId) return toResult(action, { code: 'UserNotMapped', message: 'The signed-in user has no external id.' });

      const found = await authorised(target.value.host, target.value.settings.apiKey, (token) => ({
        method: 'GET',
        url: `${target.value.host}/v2/core/users?external_id=${encodeURIComponent(externalId)}`,
        headers: jsonHeaders(token),
      }));
      if (!found.ok) {
        const unknown = found.failure.status === 404;
        return toResult(action, unknown ? { code: 'UserNotMapped', message: 'Verkada has no user with this external id.', status: 404 } : found.failure);
      }
      const verkadaUserId = parseObject(found.value.body).user_id;
      if (typeof verkadaUserId !== 'string' || verkadaUserId === '') {
        return toResult(action, { code: 'UpstreamRejected', message: 'Verkada returned no user id.', status: found.value.status });
      }

      const response = await authorised(target.value.host, target.value.settings.apiKey, (token) => ({
        method: 'POST',
        url: `${target.value.host}/v2/access/user/pass/sdk_token`,
        headers: jsonHeaders(token),
        body: JSON.stringify({ user_id: verkadaUserId, code_challenge: input.CodeChallenge }),
      }));
      if (!response.ok) return toResult(action, response.failure);
      const sdkToken = parseObject(response.value.body).sdk_token;
      if (typeof sdkToken !== 'string' || sdkToken === '') {
        return toResult(action, { code: 'UpstreamRejected', message: 'Verkada returned no SDK token.', status: response.value.status });
      }
      log(`${action} Success`);
      return { Success: true, SdkToken: sdkToken };
    },

    async SetBleUnlock(session, input) {
      const action = 'SetBleUnlock';
      if (!session || !session.isAdmin) return toResult(action, { code: 'NotAuthorised', message: 'An administrator session is required.' });
      if (!input || typeof input.VerkadaUserId !== 'string' || input.VerkadaUserId === '' || typeof input.Active !== 'boolean') {
        return toResult(action, { code: 'InvalidArgument', message: 'VerkadaUserId and Active are required.' });
      }
      const target = host();
      if (!target.ok) return toResult(action, target.failure);

      const response = await authorised(target.value.host, target.value.settings.apiKey, (token) => ({
        method: 'PUT',
        url: `${target.value.host}/v2/access/users/${encodeURIComponent(input.VerkadaUserId)}/ble`,
        headers: jsonHeaders(token),
        body: JSON.stringify({ active: input.Active }),
      }));
      if (!response.ok) return toResult(action, response.failure);
      const bleUnlock = parseObject(response.value.body).ble_unlock;
      if (typeof bleUnlock !== 'boolean') {
        return toResult(action, { code: 'UpstreamRejected', message: 'Verkada returned no ble_unlock value.', status: response.value.status });
      }
      log(`${action} Success`);
      return { Success: true, BleUnlock: bleUnlock };
    },

    async GetPassConfig(session) {
      const action = 'GetPassConfig';
      if (!session) return toResult(action, { code: 'NotAuthorised', message: 'No signed-in user.' });
      const settings = deps.settings();
      if (!settings.region || !settings.clientId) {
        return toResult(action, { code: 'ConfigurationError', message: 'The region or client id setting is missing.' });
      }
      if (!isRegion(settings.region)) {
        return toResult(action, { code: 'InvalidRegion', message: 'Region must be US, OHIO, EU, AU or GOV.' });
      }
      return { Success: true, Region: settings.region, ClientId: settings.clientId };
    },
  };
}
