import { WebPlugin } from '@capacitor/core';

import type {
  ActionResult,
  FetchDoorsResult,
  GenerateChallengeResult,
  GetStateResult,
  IsConfiguredResult,
  PermissionStatusResult,
  RemoteUnlockResult,
  VerkadaPassPlugin,
} from './definitions.js';

/**
 * Web stub (SPEC-0003-R26). Verkada Pass runs on iOS and Android only.
 * Every method fails with Capacitor's unavailable error. Nothing is simulated.
 */
export class VerkadaPassWeb extends WebPlugin implements VerkadaPassPlugin {
  async GenerateChallenge(): Promise<GenerateChallengeResult> {
    return this.nativeOnly('GenerateChallenge');
  }

  async Configure(): Promise<ActionResult> {
    return this.nativeOnly('Configure');
  }

  async IsConfigured(): Promise<IsConfiguredResult> {
    return this.nativeOnly('IsConfigured');
  }

  async FetchDoors(): Promise<FetchDoorsResult> {
    return this.nativeOnly('FetchDoors');
  }

  async RequestPermissions(): Promise<PermissionStatusResult> {
    return this.nativeOnly('RequestPermissions');
  }

  async GetPermissionStatus(): Promise<PermissionStatusResult> {
    return this.nativeOnly('GetPermissionStatus');
  }

  async StartBle(): Promise<ActionResult> {
    return this.nativeOnly('StartBle');
  }

  async StopBle(): Promise<ActionResult> {
    return this.nativeOnly('StopBle');
  }

  async RemoteUnlock(): Promise<RemoteUnlockResult> {
    return this.nativeOnly('RemoteUnlock');
  }

  async ClearConfiguration(): Promise<ActionResult> {
    return this.nativeOnly('ClearConfiguration');
  }

  async GetState(): Promise<GetStateResult> {
    return this.nativeOnly('GetState');
  }

  private nativeOnly(method: string): never {
    throw this.unavailable(`Verkada Pass has no web implementation for ${method}.`);
  }
}
