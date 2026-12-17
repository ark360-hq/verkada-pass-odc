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
];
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
];
export const ERROR_CODES = [...OWN_ERROR_CODES, ...SDK_ERROR_CODES];
export function isKnownErrorCode(value) {
    return ERROR_CODES.includes(value);
}
/** Region values (SPEC-0002 and SPEC-0003). */
export const REGIONS = ['US', 'OHIO', 'EU', 'AU', 'GOV'];
export function isRegion(value) {
    return REGIONS.includes(value);
}
