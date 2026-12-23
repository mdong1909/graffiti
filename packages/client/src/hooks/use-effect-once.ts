import type { EffectCallback } from "react";
import { useEffect, useEffectEvent } from "react";

/**
 * Dangerously runs an effect "once" by ignoring the depedencies of a given effect.
 *
 * DANGER: The effect will run twice in concurrent react and development environments.
 *
 * The name must start with `use`: React Compiler skips the hook rules for anything else and wraps the
 * call in a memo guard, which fails with "Rendered fewer hooks than expected".
 */
export const useEffectOnce = (callback: EffectCallback) => {
  const run = useEffectEvent(callback);

  useEffect(() => run(), []);
};
