import { useMergedRef } from "@mantine/hooks";
import * as React from "react";

type AriaValue = string | boolean | undefined;

/**
 * Mantine's inputs overwrite `aria-describedby` and `aria-invalid` with their own wrapper's state, which is
 * empty here because descriptions and errors come from `FormDescription` and `FormMessage`. This puts the
 * caller's values back on the element after each render, so a field still announces its message.
 */
export const useCallerAria = <T extends HTMLElement>(
  forwardedRef: React.ForwardedRef<T>,
  aria: { "aria-describedby"?: string; "aria-invalid"?: AriaValue },
) => {
  const ownRef = React.useRef<T | null>(null);

  React.useLayoutEffect(() => {
    const node = ownRef.current;

    if (!node) {
      return;
    }

    for (const [name, value] of Object.entries(aria)) {
      if (value === undefined || value === "") {
        node.removeAttribute(name);
      } else {
        node.setAttribute(name, String(value));
      }
    }
  });

  return useMergedRef(forwardedRef, ownRef);
};
