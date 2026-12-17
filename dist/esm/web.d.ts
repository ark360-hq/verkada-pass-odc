import { WebPlugin } from '@capacitor/core';
import type { ActionResult, FetchDoorsResult, GenerateChallengeResult, GetStateResult, IsConfiguredResult, PermissionStatusResult, RemoteUnlockResult, VerkadaPassPlugin } from './definitions.js';
/**
 * Web stub (SPEC-0003-R26). Verkada Pass runs on iOS and Android only.
 * Every method fails with Capacitor's unavailable error. Nothing is simulated.
 */
export declare class VerkadaPassWeb extends WebPlugin implements VerkadaPassPlugin {
    GenerateChallenge(): Promise<GenerateChallengeResult>;
    Configure(): Promise<ActionResult>;
    IsConfigured(): Promise<IsConfiguredResult>;
    FetchDoors(): Promise<FetchDoorsResult>;
    RequestPermissions(): Promise<PermissionStatusResult>;
    GetPermissionStatus(): Promise<PermissionStatusResult>;
    StartBle(): Promise<ActionResult>;
    StopBle(): Promise<ActionResult>;
    RemoteUnlock(): Promise<RemoteUnlockResult>;
    ClearConfiguration(): Promise<ActionResult>;
    GetState(): Promise<GetStateResult>;
    private nativeOnly;
}
