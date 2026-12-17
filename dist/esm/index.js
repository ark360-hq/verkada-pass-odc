import { registerPlugin } from '@capacitor/core';
/**
 * Plugin id: VerkadaPass. ODC calls window.CapacitorPlugins.VerkadaPass.
 */
export const VerkadaPass = registerPlugin('VerkadaPass', {
    web: () => import('./web.js').then((web) => new web.VerkadaPassWeb()),
});
export * from './definitions.js';
export * from './errors.js';
