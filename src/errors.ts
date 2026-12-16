/**
 * Stable error codes (SPEC-0008). This file is the source of truth.
 * Native sources, the ODC nodes and the connector reference may only
 * use codes listed here. test/errors.test.mjs enforces that.
 */

/** Codes raised by this repository's own code. */
export const OWN_ERROR_CODES = [
  'PluginUnavailable',
  'SdkUnavailable',
  'InvalidArgument',
  'InvalidRegion',
  'InvalidChallenge',
  'NotAuthorised',
  'UserNotMapped',
  'ConfigurationError',
  'NotConfigured',
  'NotReady',
  'DoorNotFound',
  'PermissionDenied',
  'PartialFetch',
  'ClearFailed',
  'RateLimited',
  'AuthExpired',
  'NetworkError',
  'UpstreamUnavailable',
  'UpstreamRejected',
  'Unknown',
] as const;

/** Codes passed through under Verkada's own SDK name. */
export const SDK_ERROR_CODES = [
  'MissingCodeVerifier',
  'MissingOrganizationId',
  'MissingUserId',
  'UnlockInProgress',
  'NoScheduledAccess',
  'NoLocationPermission',
  'NoBuildingGeofenceRegion',
  'OutsideGeofenceRegion',
] as const;

export const ERROR_CODES = [...OWN_ERROR_CODES, ...SDK_ERROR_CODES] as const;

export type KnownErrorCode = (typeof ERROR_CODES)[number];

/**
 * A newer native build may add a code this package does not list yet,
 * so the contract accepts any string while keeping completion for the
 * known ones.
 */
export type ErrorCode = KnownErrorCode | (string & Record<never, never>);

export function isKnownErrorCode(value: string): value is KnownErrorCode {
  return (ERROR_CODES as readonly string[]).includes(value);
}

/** Region values (SPEC-0002 and SPEC-0003). */
export const REGIONS = ['US', 'OHIO', 'EU', 'AU', 'GOV'] as const;
export type Region = (typeof REGIONS)[number];

export function isRegion(value: string): value is Region {
  return (REGIONS as readonly string[]).includes(value);
}
