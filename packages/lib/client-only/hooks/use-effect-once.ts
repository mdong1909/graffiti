import type { EffectCallback } from 'react';
import { useEffect } from 'react';

/**
 * Dangerously runs an effect "once" by ignoring the depedencies of a given effect.
 *
 * DANGER: The effect will run twice in concurrent react and development environments.
 */
export const unsafe_useEffectOnce = (callback: EffectCallback) => {
  // oxlint-disable-next-line react/rules-of-hooks -- this is a hook; the unsafe_ prefix hides its use prefix from the rule.
  return useEffect(callback, []);
};
