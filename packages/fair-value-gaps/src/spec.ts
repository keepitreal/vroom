// A plain-JSON description of the indicator, for state that has to serialize —
// a saved layout, or an AI agent's chart state — and fromSpec to turn it back
// into a plugin.

import type { VroomIndicator } from '@vroomchart/types';

import type { FairValueGapsConfig } from './config';
import { fairValueGaps } from './fairValueGaps';

/** The indicator as JSON: its config plus a `type` tag. */
export type FairValueGapsSpec = { type: 'fairValueGaps' } & FairValueGapsConfig;

/**
 * The plugin a spec describes, or null when `type` isn't `'fairValueGaps'` — so
 * a list mixing specs from several packages can try each package's fromSpec in
 * turn.
 */
export function fromSpec(spec: { type: string }): VroomIndicator<unknown> | null {
  if (spec.type !== 'fairValueGaps') return null;
  const { type: _type, ...config } = spec as FairValueGapsSpec;
  return fairValueGaps(config);
}
