import { registerPlugin } from '@capacitor/core';

import type { VerkadaPassPlugin } from './definitions.js';

/**
 * Plugin id: VerkadaPass. ODC calls window.CapacitorPlugins.VerkadaPass.
 */
export const VerkadaPass = registerPlugin<VerkadaPassPlugin>('VerkadaPass', {
  web: () => import('./web.js').then((web) => new web.VerkadaPassWeb()),
});

export * from './definitions.js';
export * from './errors.js';
