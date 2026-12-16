import Foundation

/// SPEC-0008. `src/errors.ts` is the source of truth; a test compares the two lists.
public enum PassErrorCode: String, CaseIterable {
    case sdkUnavailable = "SdkUnavailable"
    case invalidArgument = "InvalidArgument"
    case invalidRegion = "InvalidRegion"
    case notConfigured = "NotConfigured"
    case notReady = "NotReady"
    case doorNotFound = "DoorNotFound"
    case permissionDenied = "PermissionDenied"
    case rateLimited = "RateLimited"
    case authExpired = "AuthExpired"
    case networkError = "NetworkError"
    case upstreamUnavailable = "UpstreamUnavailable"
    case upstreamRejected = "UpstreamRejected"
    case unknown = "Unknown"
    case missingCodeVerifier = "MissingCodeVerifier"
    case unlockInProgress = "UnlockInProgress"
    case noScheduledAccess = "NoScheduledAccess"
    case noLocationPermission = "NoLocationPermission"
    case noBuildingGeofenceRegion = "NoBuildingGeofenceRegion"
    case outsideGeofenceRegion = "OutsideGeofenceRegion"
}

/// The only error type that crosses the SDK interface.
public struct PassError: Error, Equatable {
    public let code: PassErrorCode
    public let message: String
    public let httpStatus: Int?

    public init(_ code: PassErrorCode, _ message: String, httpStatus: Int? = nil) {
        self.code = code
        self.message = message
        self.httpStatus = httpStatus
    }
}

/// Pure mapping rules (SPEC-0008). The real adapter unpacks SDK types and calls these.
public enum ErrorMapping {
    public static func http(status: Int) -> PassError {
        let code: PassErrorCode
        switch status {
        case 401: code = .authExpired
        case 429: code = .rateLimited
        case 500...599: code = .upstreamUnavailable
        default: code = .upstreamRejected
        }
        return PassError(code, "Verkada returned HTTP \(status).", httpStatus: status)
    }

    public static func api(isTokenExpired: Bool, isMissingVerifier: Bool, message: String) -> PassError {
        if isTokenExpired { return PassError(.authExpired, message) }
        if isMissingVerifier { return PassError(.missingCodeVerifier, message) }
        return PassError(.upstreamRejected, message)
    }

    /// Errors that are not Verkada types.
    public static func other(_ error: Error) -> PassError {
        if let passError = error as? PassError { return passError }
        if let urlError = error as? URLError { return PassError(.networkError, urlError.localizedDescription) }
        return PassError(.unknown, String(describing: type(of: error)))
    }
}
