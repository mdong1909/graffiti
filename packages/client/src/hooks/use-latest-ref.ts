import { useInsertionEffect, useRef } from "react";

/**
 * The ref holds the value from the latest commit, so read it in effects and event handlers,
 * never during render.
 */
export const useLatestRef = <T>(value: T) => {
  const ref = useRef(value);

  // An insertion effect runs before every layout effect in the tree, so a child's layout
  // effect that calls into a parent's ref already sees this commit's value.
  useInsertionEffect(() => {
    ref.current = value;
  });

  return ref;
};
