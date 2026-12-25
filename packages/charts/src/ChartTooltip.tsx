import type { Icon } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import type { ReactElement, RefObject } from "react";
import { createPortal } from "react-dom";

import { placeTooltip } from "./internal/tooltip.ts";

import classes from "./ChartTooltip.module.css";

/**
 * One line in a chart's tooltip: its name and value, after a swatch in `color` or an `icon`, with
 * an optional `note` under it in dimmed text (a span's service, a log line's level).
 */
export type ChartTooltipItem = {
  id: string;
  label: string;
  value?: string | undefined;
  color?: string | undefined;
  icon?: Icon | undefined;
  note?: string | undefined;
};

/**
 * The card a chart shows for the point under the pointer or keyboard focus: what the point is
 * ("2:00–2:30 PM") over one line per item. It sits beside `at`, in pixels from the top left of
 * `relativeTo` (the chart's box), and is drawn in the page's body, so no card or scroller that
 * clips the chart clips it; `placeTooltip` keeps it inside the window.
 */
export function ChartTooltip({
  label,
  items,
  at,
  relativeTo,
}: {
  label: string;
  items: ReadonlyArray<ChartTooltipItem>;
  at: { readonly x: number; readonly y: number };
  relativeTo: RefObject<HTMLElement | null>;
}): ReactElement {
  const box = useRef<HTMLDivElement | null>(null);
  // Placed after it renders, once its size is known, and before the browser paints it.
  useLayoutEffect(() => {
    const element = box.current;
    const origin = relativeTo.current?.getBoundingClientRect();
    if (!element || !origin) {
      return;
    }
    const page = document.documentElement;
    const place = placeTooltip(
      origin.left + at.x,
      origin.top + at.y,
      element.offsetWidth,
      element.offsetHeight,
      { left: 0, top: 0, right: page.clientWidth, bottom: page.clientHeight },
    );
    element.style.left = `${place.left}px`;
    element.style.top = `${place.top}px`;
  });
  return createPortal(
    <div ref={box} className={classes.tooltip}>
      <div className={classes.label}>{label}</div>
      {items.length > 0 ? (
        <div className={classes.body}>
          {items.map((item) => {
            const ItemIcon = item.icon;
            return (
              <div key={item.id} className={classes.item}>
                <div className={classes.line}>
                  <div className={classes.name}>
                    {ItemIcon ? (
                      <ItemIcon
                        size={12}
                        weight="bold"
                        color={item.color ?? "currentColor"}
                        className={classes.icon ?? ""}
                      />
                    ) : item.color ? (
                      <span className={classes.swatch} style={{ background: item.color }} />
                    ) : null}
                    {item.label}
                  </div>
                  {item.value !== undefined ? (
                    <div className={classes.value}>{item.value}</div>
                  ) : null}
                </div>
                {item.note ? <div className={classes.note}>{item.note}</div> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
