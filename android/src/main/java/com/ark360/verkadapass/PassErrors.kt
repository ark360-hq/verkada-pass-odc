package com.ark360.verkadapass

import java.io.IOException

/** SPEC-0008. `src/errors.ts` is the source of truth; a test compares the two lists. */
enum class PassErrorCode(val value: String) {
    SDK_UNAVAILABLE("SdkUnavailable"),
    INVALID_ARGUMENT("InvalidArgument"),
    INVALID_REGION("InvalidRegion"),
    NOT_CONFIGURED("NotConfigured"),
    DOOR_NOT_FOUND("DoorNotFound"),
    PERMISSION_DENIED("PermissionDenied"),
    PARTIAL_FETCH("PartialFetch"),
    CLEAR_FAILED("ClearFailed"),
    RATE_LIMITED("RateLimited"),
    AUTH_EXPIRED("AuthExpired"),
    NETWORK_ERROR("NetworkError"),
    UPSTREAM_UNAVAILABLE("UpstreamUnavailable"),
    UPSTREAM_REJECTED("UpstreamRejected"),
    UNKNOWN("Unknown"),
    MISSING_CODE_VERIFIER("MissingCodeVerifier"),
    MISSING_ORGANIZATION_ID("MissingOrganizationId"),
    MISSING_USER_ID("MissingUserId"),
    UNLOCK_IN_PROGRESS("UnlockInProgress"),
    NO_SCHEDULED_ACCESS("NoScheduledAccess"),
    NO_LOCATION_PERMISSION("NoLocationPermission"),
    NO_BUILDING_GEOFENCE_REGION("NoBuildingGeofenceRegion"),
    OUTSIDE_GEOFENCE_REGION("OutsideGeofenceRegion"),
}

/** The only failure type that crosses the SDK interface. */
class PassException(
    val code: PassErrorCode,
    override val message: String,
    val httpStatus: Int? = null,
) : Exception(message)

/** Pure mapping rules (SPEC-0008). The real adapter unpacks SDK types and calls these. */
object ErrorMapping {
    fun network(statusCode: Int?, message: String?): PassException {
        val status = statusCode?.takeIf { it > 0 }
        val code = when {
            status == null -> PassErrorCode.NETWORK_ERROR
            status == 401 -> PassErrorCode.AUTH_EXPIRED
            status == 429 -> PassErrorCode.RATE_LIMITED
            status in 500..599 -> PassErrorCode.UPSTREAM_UNAVAILABLE
            else -> PassErrorCode.UPSTREAM_REJECTED
        }
        val fallback = if (status == null) "No response from Verkada." else "Verkada returned HTTP $status."
        return PassException(code, message?.takeIf { it.isNotEmpty() } ?: fallback, status)
    }

    /** MissingUserId or MissingOrganizationId from any call except configure. */
    fun notConfigured() = PassException(PassErrorCode.NOT_CONFIGURED, "Configure has not been called.")

    fun clearFailed(message: String?) =
        PassException(PassErrorCode.CLEAR_FAILED, message ?: "The SDK could not clear its stored credentials.")

    fun other(error: Throwable): PassException = when (error) {
        is PassException -> error
        is IOException -> PassException(PassErrorCode.NETWORK_ERROR, error.message ?: "Network failure.")
        else -> PassException(PassErrorCode.UNKNOWN, error.javaClass.simpleName)
    }
}
