import { useEffect, useState } from "react";
import type { FocusEvent, RefObject } from "react";

import { useKeyboardOpen } from "./keyboard.ts";

/**
 * Whether someone is writing in a form with an on-screen keyboard, so it can take more room. A tap on the page around
 * it stops, which an iPhone doesn't do by itself, and a drag still scrolls. Spread `focusProps` on the form.
 */
export const useWritingAboveKeyboard = (form: RefObject<HTMLElement | null>) => {
  const isKeyboardOpen = useKeyboardOpen();
  const [hasFocus, setHasFocus] = useState(false);
  const isWriting = isKeyboardOpen && hasFocus;

  useEffect(() => {
    if (!isWriting) {
      return;
    }

    const isAround = ({ target }: PointerEvent) =>
      target instanceof Element &&
      !form.current?.contains(target) &&
      !target.closest(KEEPS_WRITING);

    // The tap that opened the keyboard can end somewhere else, once the page has moved under it.
    let hasStarted = false;

    const onPointerDown = (event: PointerEvent) => {
      hasStarted = isAround(event);
    };

    // A drag that scrolls ends in `pointercancel` instead.
    const onPointerUp = (event: PointerEvent) => {
      if (hasStarted && isAround(event)) {
        stopWriting();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
    };
  }, [form, isWriting]);

  return {
    isWriting,
    stopWriting,
    focusProps: {
      onFocus: () => setHasFocus(true),
      onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) =>
        setHasFocus(currentTarget.contains(relatedTarget)),
    },
  };
};

const stopWriting = () => {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
};

/** Controls, which do what they say first, and menus drawn outside the page, such as the people `@` offers. */
const KEEPS_WRITING = "a, button, input, textarea, [data-portal]";
