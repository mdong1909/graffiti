import { isTipOpen, TIP_CLOSED, TIP_DELAYS, tipOpenReducer } from "@graffiti/shared/tipOpen.ts";
import type { TipOpenEvent } from "@graffiti/shared/tipOpen.ts";
import { Popover } from "@mantine/core";
import type { FocusEvent, MouseEvent, PointerEvent, ReactElement, ReactNode } from "react";
import { useEffect, useReducer, useRef } from "react";

function isNode(target: EventTarget | null): target is Node {
  return target !== null && "nodeType" in target;
}

function contains(node: HTMLElement | null, target: EventTarget | null): boolean {
  return Boolean(node && isNode(target) && node.contains(target));
}

/**
 * What an info icon explains, opened the way people expect one to open: on hover, with a short
 * delay and a longer one before closing so the pointer can move onto it to click a link; on
 * keyboard focus; on tap. A click or tap pins it open until another click on the icon, a click
 * outside, or Esc. Every explained `Badge` and `HelpTip` opens through it, so they all behave
 * the same; wrap any other icon that explains something in it rather than a `Tooltip`.
 *
 * `children` is the icon, a single element that takes a ref and focus (a button). A click on it
 * only opens the tip, so it can sit inside a link or a label without following it. `variant`
 * `tip` looks like a tooltip, for a sentence or two; `card` is a popover for more, like a list.
 */
export function TipPopover({
  content,
  variant = "tip",
  children,
}: {
  content: ReactNode;
  variant?: "tip" | "card" | undefined;
  children: ReactElement;
}) {
  const [state, dispatch] = useReducer(tipOpenReducer, TIP_CLOSED);
  const opened = isTipOpen(state);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const target = useRef<HTMLElement>(null);
  const dropdown = useRef<HTMLDivElement>(null);

  const send = (event: TipOpenEvent, afterMs = 0) => {
    clearTimeout(timer.current);
    if (afterMs === 0) {
      dispatch(event);
    } else {
      timer.current = setTimeout(() => dispatch(event), afterMs);
    }
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // Esc closes it wherever focus is, and only it: caught before a dialog it sits in sees the key.
  useEffect(() => {
    if (!opened) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        dispatch("dismiss");
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [opened]);

  // A touch has no hover: a tap is a click, which pins it.
  const hoverProps = {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        return;
      }
      if (state.hovered) {
        clearTimeout(timer.current);
      } else {
        send("hover", TIP_DELAYS.openMs);
      }
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        return;
      }
      if (state.hovered) {
        send("unhover", TIP_DELAYS.closeMs);
      } else {
        clearTimeout(timer.current);
      }
    },
  };
  const onBlur = (event: FocusEvent) => {
    if (
      !contains(target.current, event.relatedTarget) &&
      !contains(dropdown.current, event.relatedTarget)
    ) {
      dispatch("blur");
    }
  };

  const targetProps = {
    ...hoverProps,
    // A mouse click focuses the icon too; only keyboard focus opens it, so the click pins.
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.matches(":focus-visible")) {
        dispatch("focus");
      }
    },
    onBlur,
    onClick: (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      send("click");
    },
  };

  return (
    <Popover
      opened={opened}
      onChange={(next) => !next && send("dismiss")}
      position={variant === "tip" ? "top" : "bottom-start"}
      {...(variant === "card" && { width: 280, shadow: "md" })}
      variant={variant}
    >
      {/* Mantine passes these on to the icon. */}
      <Popover.Target ref={target} {...targetProps}>
        {children}
      </Popover.Target>
      {/* Portaled, but React still bubbles its clicks to a link the icon sits in. */}
      <Popover.Dropdown
        ref={dropdown}
        {...hoverProps}
        onFocus={() => dispatch("focus")}
        onBlur={onBlur}
        onClick={(event) => event.stopPropagation()}
      >
        {content}
      </Popover.Dropdown>
    </Popover>
  );
}
