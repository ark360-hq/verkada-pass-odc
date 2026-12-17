/**
 * Stable error codes (SPEC-0008). This file is the source of truth.
 * Native sources, the ODC nodes and the connector reference may only
 * use codes listed here. test/errors.test.mjs enforces that.
 */
/** Codes raised by this repository's own code. */
export declare const OWN_ERROR_CODES: readonly ["PluginUnavailable", "SdkUnavailable", "InvalidArgument", "InvalidRegion", "InvalidChallenge", "NotAuthorised", "UserNotMapped", "ConfigurationError", "NotConfigured", "NotReady", "DoorNotFound", "PermissionDenied", "PartialFetch", "ClearFailed", "RateLimited", "AuthExpired", "NetworkError", "UpstreamUnavailable", "UpstreamRejected", "Unknown"];
/** Codes passed through under Verkada's own SDK name. */
export declare const SDK_ERROR_CODES: readonly ["MissingCodeVerifier", "MissingOrganizationId", "MissingUserId", "UnlockInProgress", "NoScheduledAccess", "NoLocationPermission", "NoBuildingGeofenceRegion", "OutsideGeofenceRegion"];
export declare const ERROR_CODES: readonly ["PluginUnavailable", "SdkUnavailable", "InvalidArgument", "InvalidRegion", "InvalidChallenge", "NotAuthorised", "UserNotMapped", "ConfigurationError", "NotConfigured", "NotReady", "DoorNotFound", "PermissionDenied", "PartialFetch", "ClearFailed", "RateLimited", "AuthExpired", "NetworkError", "UpstreamUnavailable", "UpstreamRejected", "Unknown", "MissingCodeVerifier", "MissingOrganizationId", "MissingUserId", "UnlockInProgress", "NoScheduledAccess", "NoLocationPermission", "NoBuildingGeofenceRegion", "OutsideGeofenceRegion"];
export type KnownErrorCode = (typeof ERROR_CODES)[number];
/**
 * A newer native build may add a code this package does not list yet,
 * so the contract accepts any string while keeping completion for the
 * known ones.
 */
export type ErrorCode = KnownErrorCode | (string & Record<never, never>);
export declare function isKnownErrorCode(value: string): value is KnownErrorCode;
/** Region values (SPEC-0002 and SPEC-0003). */
export declare const REGIONS: readonly ["US", "OHIO", "EU", "AU", "GOV"];
export type Region = (typeof REGIONS)[number];
export declare function isRegion(value: string): value is Region;
