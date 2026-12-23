import { CloseButton } from "@mantine/core";
import type { CSSProperties } from "react";

import { TourCard } from "./TourCard.tsx";

import classes from "./Hint.module.css";

/** Fits the hint to its control: the ring's corner and inset, and where the line meets it. */
export type HintStyle = CSSProperties & {
  "--hint-radius"?: string | undefined;
  "--hint-ring-inset"?: string | undefined;
  "--hint-line-inset"?: string | undefined;
};

/**
 * Every hint in an app: the control it points at pulses, and a one-line caption hangs from it
 * on a short line, saying what clicking the control does. The control is the action, so the
 * caption has only a ×. Render it inside a positioned box the size of the control, after the
 * control; `captioned: false` keeps the pulse and hides the caption (while a menu over it is
 * open).
 */
export function Hint({
  text,
  label,
  placement = "below",
  onDismiss,
  captioned = true,
  style,
}: {
  text: string;
  /** What the caption is, for screen readers ("Profile tour"). */
  label: string;
  placement?: "below" | "right" | undefined;
  onDismiss: () => void;
  captioned?: boolean | undefined;
  style?: HintStyle | undefined;
}) {
  return (
    <>
      <span className={classes.ring} style={style} aria-hidden="true" />
      {captioned && (
        <span className={classes.hanger} style={style} data-placement={placement}>
          <span className={classes.line} aria-hidden="true" />
          <span className={classes.knot} aria-hidden="true" />
          <TourCard
            className={classes.card}
            role="region"
            aria-label={label}
            text={text}
            actions={<CloseButton size="sm" aria-label="Dismiss hint" onClick={onDismiss} />}
          />
        </span>
      )}
    </>
  );
}
