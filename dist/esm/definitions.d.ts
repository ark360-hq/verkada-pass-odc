import type { PluginListenerHandle } from '@capacitor/core';
import type { ErrorCode } from './errors.js';
/**
 * Capacitor API for Verkada Pass in an ODC mobile app (SPEC-0003).
 *
 * Method names are this plugin's own. They are not Verkada SDK method
 * names. No Verkada binary is in this package (ADR-0001).
 */
/** SPEC-0003-R12. */
export type PermissionStatus = 'granted' | 'denied' | 'prompt' | 'restricted' | 'notApplicable';
/** SPEC-0003-R20. */
export type BleState = 'stopped' | 'starting' | 'running' | 'unauthorised';
/** SPEC-0003-R20. */
export type LockState = 'locked' | 'unlocking' | 'unlocked';
export type DoorType = 'door' | 'elevator';
/** Every method resolves with this shape (SPEC-0008). */
export interface ActionResult {
    Success: boolean;
    ErrorCode?: ErrorCode;
    ErrorMessage?: string;
    /** Set when the failure came from an HTTP response. */
    HttpStatus?: number;
}
export interface GenerateChallengeResult extends ActionResult {
    CodeChallenge?: string;
}
export interface ConfigureOptions {
    /** Single-use SDK token from the server. Never stored or logged. */
    SdkToken: string;
    /** Identifies the app to Verkada for traffic attribution. Not a secret. */
    ClientId: string;
    /** One of US, OHIO, EU, AU, GOV. */
    Region: string;
    /** iOS only: forward SDK log lines to the device log. Leave false in production. */
    VerboseLogging?: boolean;
}
export interface IsConfiguredResult extends ActionResult {
    IsConfigured: boolean;
}
export interface Door {
    Id: string;
    Name: string;
    Type: DoorType;
    /** Display name of the SDK section the row came in. */
    SectionName: string;
    BuildingId?: string;
    /** For an Android elevator this carries the SDK's floorIds value. */
    FloorId?: string;
    ImageUrl?: string;
}
export interface FetchDoorsResult extends ActionResult {
    Doors: Door[];
    /** True when the doors are the last known list after a failed refresh. */
    Stale: boolean;
}
export interface PermissionRequest {
    Bluetooth?: boolean;
    Location?: boolean;
    Notifications?: boolean;
}
export interface PermissionStatusResult extends ActionResult {
    BluetoothStatus: PermissionStatus;
    LocationStatus: PermissionStatus;
    NotificationStatus: PermissionStatus;
}
export interface StartBleOptions {
    /** Android foreground-service notification. iOS ignores these. */
    NotificationTitle?: string;
    NotificationText?: string;
}
export interface RemoteUnlockOptions {
    DoorId: string;
}
export interface RemoteUnlockResult extends ActionResult {
    DurationSeconds?: number;
}
export interface GetStateResult extends ActionResult {
    BleState: BleState;
    IsConfigured: boolean;
    /** False when the stand-in adapter is compiled in (SPEC-0007). */
    SdkLinked: boolean;
    LastErrorCode?: ErrorCode;
    LastErrorMessage?: string;
}
export interface BleStateChangedEvent {
    State: BleState;
}
export interface LockStateChangedEvent {
    DoorId: string;
    State: LockState;
    DurationSeconds?: number;
}
export type AuthExpiredEvent = Record<string, never>;
export interface PluginErrorEvent {
    Code: ErrorCode;
    Message: string;
}
export interface VerkadaPassPlugin {
    GenerateChallenge(): Promise<GenerateChallengeResult>;
    Configure(options: ConfigureOptions): Promise<ActionResult>;
    IsConfigured(): Promise<IsConfiguredResult>;
    FetchDoors(): Promise<FetchDoorsResult>;
    RequestPermissions(options: PermissionRequest): Promise<PermissionStatusResult>;
    GetPermissionStatus(): Promise<PermissionStatusResult>;
    StartBle(options: StartBleOptions): Promise<ActionResult>;
    StopBle(): Promise<ActionResult>;
    RemoteUnlock(options: RemoteUnlockOptions): Promise<RemoteUnlockResult>;
    ClearConfiguration(): Promise<ActionResult>;
    GetState(): Promise<GetStateResult>;
    addListener(eventName: 'BleStateChanged', listenerFunc: (event: BleStateChangedEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: 'LockStateChanged', listenerFunc: (event: LockStateChangedEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: 'AuthExpired', listenerFunc: (event: AuthExpiredEvent) => void): Promise<PluginListenerHandle>;
    addListener(eventName: 'Error', listenerFunc: (event: PluginErrorEvent) => void): Promise<PluginListenerHandle>;
    removeAllListeners(): Promise<void>;
}
