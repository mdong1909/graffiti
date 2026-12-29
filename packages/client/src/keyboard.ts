import { createContext, use, useLayoutEffect, useSyncExternalStore } from "react";
import type { RefObject } from "react";

/** Says a keyboard is open or not in place of the browser, for a page that draws one of its own. */
export const KeyboardContext = createContext<boolean | null>(null);

/** Whether an on-screen keyboard covers the bottom of the page. A phone's Back can close it and leave the field focused. */
export const useKeyboardOpen = (): boolean => {
  const drawn = use(KeyboardContext);
  const isOpen = useSyncExternalStore(subscribe, readKeyboardOpen, () => false);

  return drawn ?? isOpen;
};

/**
 * While the keyboard is open, sets `--visible-top` and `--visible-height` on an element to the part of the page left
 * over it. Neither iPhones nor Android make the page or `dvh` shorter for a keyboard: they slide the whole page up.
 */
export const useVisibleArea = (ref: RefObject<HTMLElement | null>, isOpen: boolean) => {
  useLayoutEffect(() => {
    const element = ref.current;
    const viewport = window.visualViewport;

    if (!isOpen || !element || !viewport) {
      return;
    }

    const measure = () => {
      element.style.setProperty("--visible-top", `${viewport.offsetTop}px`);
      element.style.setProperty("--visible-height", `${viewport.height}px`);
    };

    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);

    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
      element.style.removeProperty("--visible-top");
      element.style.removeProperty("--visible-height");
    };
  }, [ref, isOpen]);
};

type Heights = {
  page: number;
  visible: number;
  /** How far someone has pinched in, which leaves less of the page visible too. */
  zoom: number;
};

export const isKeyboardOver = ({ page, visible, zoom }: Heights) =>
  page - visible * zoom > MIN_KEYBOARD_HEIGHT;

/** More than a browser's address bar takes as it comes and goes, and less than any keyboard. */
const MIN_KEYBOARD_HEIGHT = 150;

const readKeyboardOpen = () => {
  const viewport = window.visualViewport;

  return (
    viewport !== null &&
    isKeyboardOver({
      page: document.documentElement.clientHeight,
      visible: viewport.height,
      zoom: viewport.scale,
    })
  );
};

const subscribe = (onChange: () => void) => {
  window.visualViewport?.addEventListener("resize", onChange);

  return () => window.visualViewport?.removeEventListener("resize", onChange);
};
