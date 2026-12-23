import type { MouseEvent, PointerEvent, ReactNode, Ref } from "react";

import classes from "./pierre.module.css";

/**
 * The bordered, rounded frame around a code view or diff, carrying the variables Pierre reads
 * (`pierre.module.css`).
 */
export function CodeFrame({
  ref,
  onPointerDownCapture,
  onClickCapture,
  children,
}: {
  ref?: Ref<HTMLDivElement> | undefined;
  onPointerDownCapture?: ((event: PointerEvent) => void) | undefined;
  onClickCapture?: ((event: MouseEvent) => void) | undefined;
  children: ReactNode;
}) {
  return (
    <div
      ref={ref}
      className={`${classes.pierre} ${classes.frame}`}
      onPointerDownCapture={onPointerDownCapture}
      onClickCapture={onClickCapture}
    >
      {children}
    </div>
  );
}
