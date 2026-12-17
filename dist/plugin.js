var capacitorVerkadaPass = (function (exports, core) {
    'use strict';

    /**
     * Stable error codes (SPEC-0008). This file is the source of truth.
     * Native sources, the ODC nodes and the connector reference may only
     * use codes listed here. test/errors.test.mjs enforces that.
     */
    /** Codes raised by this repository's own code. */
    const OWN_ERROR_CODES = [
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
    const SDK_ERROR_CODES = [
        'MissingCodeVerifier',
        'MissingOrganizationId',
        'MissingUserId',
        'UnlockInProgress',
        'NoScheduledAccess',
        'NoLocationPermission',
        'NoBuildingGeofenceRegion',
        'OutsideGeofenceRegion',
    ];
    const ERROR_CODES = [...OWN_ERROR_CODES, ...SDK_ERROR_CODES];
    function isKnownErrorCode(value) {
        return ERROR_CODES.includes(value);
    }
    /** Region values (SPEC-0002 and SPEC-0003). */
    const REGIONS = ['US', 'OHIO', 'EU', 'AU', 'GOV'];
    function isRegion(value) {
        return REGIONS.includes(value);
    }

    /**
     * Plugin id: VerkadaPass. ODC calls window.CapacitorPlugins.VerkadaPass.
     */
    const VerkadaPass = core.registerPlugin('VerkadaPass', {
        web: () => Promise.resolve().then(function () { return web; }).then((web) => new web.VerkadaPassWeb()),
    });

    /**
     * Web stub (SPEC-0003-R26). Verkada Pass runs on iOS and Android only.
     * Every method fails with Capacitor's unavailable error. Nothing is simulated.
     */
    class VerkadaPassWeb extends core.WebPlugin {
        async GenerateChallenge() {
            return this.nativeOnly('GenerateChallenge');
        }
        async Configure() {
            return this.nativeOnly('Configure');
        }
        async IsConfigured() {
            return this.nativeOnly('IsConfigured');
        }
        async FetchDoors() {
            return this.nativeOnly('FetchDoors');
        }
        async RequestPermissions() {
            return this.nativeOnly('RequestPermissions');
        }
        async GetPermissionStatus() {
            return this.nativeOnly('GetPermissionStatus');
        }
        async StartBle() {
            return this.nativeOnly('StartBle');
        }
        async StopBle() {
            return this.nativeOnly('StopBle');
        }
        async RemoteUnlock() {
            return this.nativeOnly('RemoteUnlock');
        }
        async ClearConfiguration() {
            return this.nativeOnly('ClearConfiguration');
        }
        async GetState() {
            return this.nativeOnly('GetState');
        }
        nativeOnly(method) {
            throw this.unavailable(`Verkada Pass has no web implementation for ${method}.`);
        }
    }

    var web = /*#__PURE__*/Object.freeze({
        __proto__: null,
        VerkadaPassWeb: VerkadaPassWeb
    });

    exports.ERROR_CODES = ERROR_CODES;
    exports.OWN_ERROR_CODES = OWN_ERROR_CODES;
    exports.REGIONS = REGIONS;
    exports.SDK_ERROR_CODES = SDK_ERROR_CODES;
    exports.VerkadaPass = VerkadaPass;
    exports.isKnownErrorCode = isKnownErrorCode;
    exports.isRegion = isRegion;

    return exports;

})({}, capacitorExports);
