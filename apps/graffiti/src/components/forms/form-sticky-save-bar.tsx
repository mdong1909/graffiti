import { Button } from "@graffiti/ui/primitives/button";
import { WarningIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import classes from "./form-sticky-save-bar.module.css";

const getScrollParent = (node: HTMLElement): HTMLElement | null => {
  let current = node.parentElement;

  while (current) {
    const { overflowY } = getComputedStyle(current);

    if (overflowY === "auto" || overflowY === "scroll") {
      return current;
    }

    current = current.parentElement;
  }

  return null;
};

export type FormStickySaveBarProps = {
  isDirty: boolean;
  isSubmitting: boolean;
  onReset: () => void;
  /**
   * Slot for a "reset to defaults" action, rendered before the Undo button. Hidden while
   * the bar is floating so it never appears in the unsaved-changes island.
   */
  resetToDefaults?: ReactNode;
};

/**
 * A single `position: sticky` bar rendered at the bottom of the form.
 *
 * - When the form's end is on screen it settles into place as a plain footer (just the
 *   Reset / Save buttons).
 * - When the form's end is scrolled off, it sticks to the bottom of the viewport and
 *   shows the "unsaved changes" pill chrome.
 *
 * Because it's the same element in the form's flow, it auto-aligns to the form and the
 * float <-> dock hand-off is a native, scroll-linked transition (no measurement, no
 * shared-layout morph). A 1px sentinel below it detects the stuck state so we can toggle
 * the pill chrome.
 */
export const FormStickySaveBar = ({
  isDirty,
  isSubmitting,
  onReset,
  resetToDefaults,
}: FormStickySaveBarProps) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel) {
      return;
    }

    // The sentinel sits at the bar's resting position (the end of the form). While the
    // bar is stuck to the bottom of the scroll container the sentinel is scrolled past
    // (out of view); once you reach the form's end it comes into view and the bar settles.
    //
    // Observe relative to the actual scroll container (not always the viewport) so a
    // banner shifting the page can't desync the detection from the sticky bar — both
    // then share the same reference box.
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      {
        root: getScrollParent(sentinel),
        rootMargin: "0px 0px -24px 0px",
        threshold: 0,
      },
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, []);

  // Show the floating pill chrome only when there are unsaved changes AND the form's
  // end is off screen.
  const isFloating = isDirty && isStuck;

  return (
    <>
      <div
        data-testid="form-sticky-save-bar"
        data-dirty={isDirty}
        data-floating={isFloating}
        className={classes.bar}
      >
        <AnimatePresence initial={false}>
          {isFloating && (
            <motion.div
              key="notice"
              role="region"
              aria-label="Unsaved changes"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className={classes.notice}
            >
              <WarningIcon size={20} className={classes.noticeIcon} />
              <span className={classes.noticeText}>You have unsaved changes</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={classes.actions}>
          {!isFloating && resetToDefaults}

          {isDirty && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onReset}
              disabled={isSubmitting}
            >
              Undo
            </Button>
          )}

          <Button type="submit" size="sm" loading={isSubmitting} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      </div>

      {/* Sentinel: detects when the sticky bar is floating (stuck) vs settled (docked). */}
      <div ref={sentinelRef} aria-hidden className={classes.sentinel} />
    </>
  );
};
