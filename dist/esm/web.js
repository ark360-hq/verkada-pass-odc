import { WebPlugin } from '@capacitor/core';
/**
 * Web stub (SPEC-0003-R26). Verkada Pass runs on iOS and Android only.
 * Every method fails with Capacitor's unavailable error. Nothing is simulated.
 */
export class VerkadaPassWeb extends WebPlugin {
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
