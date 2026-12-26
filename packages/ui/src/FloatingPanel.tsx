import { isElement, isFocusable } from "@graffiti/shared/dom.ts";
import { OVERLAY_SIZES } from "@graffiti/shared/form.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { CloseButton } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, Ref, RefObject } from "react";
import { createPortal } from "react-dom";

import { OverlayFooter } from "./OverlayFooter.tsx";
import { OverlayHeader } from "./OverlayHeader.tsx";
import { PaneScroll } from "./PaneScroll.tsx";
import { useShortcut } from "./shortcuts/react.tsx";
import { ShortcutTooltip } from "./ShortcutTooltip.tsx";

import classes from "./FloatingPanel.module.css";

/** The page, for the binding that closes a panel wherever focus is. */
const PAGE: RefObject<Element | null> = {
  get current() {
    return typeof document === "undefined" ? null : document.body;
  },
};

/**
 * A panel that floats over the page without dimming it, opened from a button in the header and
 * docked at the bottom right, so the page stays in view and usable behind it: sending feedback,
 * a tool's own panel. It fills the screen on a phone.
 *
 * It opens on the header every overlay has (`OverlayHeader`: its icon, bare, the title, an
 * optional `description`, icon `actions`, and close), then the body, which scrolls in `PaneScroll`
 * (a thin bar only while scrolling, and edges that fade while there's more that way), on the
 * overlay's inset, and closes on the footer dialogs have: a `note` or `error`, and the `footer`'s
 * buttons. It closes on its `exit` shortcut (Esc, declared by the app) wherever
 * focus is, text fields included, unless a dialog or menu is open over the page, which owns Esc;
 * with two panels open, Esc closes the one focus is in, or else the newer. A click anywhere
 * outside it closes it too, but not on `anchor`, the button that opens it, which toggles it
 * instead, nor in menus or dialogs opened from it; a panel someone reads while using the page,
 * like Help, sets `closeOnClickAway={false}`. Focus moves in as it opens (to an element marked
 * `data-autofocus`, or the panel) and back to `anchor`, or to what had it before, as it closes.
 * `hidden` keeps it mounted, with everything typed in it, while something else takes the screen
 * for a moment.
 *
 * It grows out of `anchor` with `--graffiti-motion-pop-in` and shrinks back with
 * `--graffiti-motion-pop-out`, so every panel opens and closes the same way, and floats on a layered
 * shadow, with a faint light edge in dark mode.
 *
 * It's `sm` (480px, as a dialog is) and as tall as its content by default; a panel of short
 * settings, like Appearance, is `xs` (400px), one with more to read, like Help, is `md` (560px),
 * and one whose content changes under it sets `fill` to take the screen's height, so it doesn't
 * jump as its content loads or changes.
 * Pointing at part of the page for feedback skips it (`data-floating-panel`); its scrolling
 * body is marked `data-floating-panel-body`, for a panel that scrolls back to the top as its
 * content changes.
 */
export function FloatingPanel({
  opened,
  onClose,
  exit,
  anchor,
  title,
  icon,
  description,
  leading,
  actions,
  closeLabel = "Close",
  note,
  error,
  footer,
  size = "sm",
  width,
  hidden = false,
  closeOnClickAway = true,
  fill = false,
  isOverDialogs = false,
  ref,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  /** The app's Esc shortcut for this panel, so Help lists it and the close button shows it. */
  exit: Shortcut;
  /** The button that opens it: clicking it isn't a click away, and focus returns to it. */
  anchor?: RefObject<HTMLElement | null> | undefined;
  title: ReactNode;
  /** What it's about, drawn bare in the header. */
  icon?: Icon | undefined;
  /** @deprecated The header's icon is drawn in the text's color; this does nothing. */
  color?: string | undefined;
  /** A line under the title, when the title doesn't say what it's for. */
  description?: ReactNode | undefined;
  /** In place of the icon, such as a back button. */
  leading?: ReactNode | undefined;
  /** Icon buttons before the close button. */
  actions?: ReactNode | undefined;
  /** The close button's tip, such as "Close and keep the draft". */
  closeLabel?: string | undefined;
  /** A line at the footer's start. An `error` replaces it. */
  note?: ReactNode | undefined;
  error?: ReactNode | undefined;
  /** The footer's buttons, the main one last. */
  footer?: ReactNode | undefined;
  size?: "xs" | "sm" | "md" | undefined;
  /** @deprecated Use `size`. */
  width?: number | undefined;
  hidden?: boolean | undefined;
  /** Whether a click outside it closes it; off for one read while using the page. */
  closeOnClickAway?: boolean | undefined;
  /** Takes the screen's height whatever its content, for content that loads or changes. */
  fill?: boolean | undefined;
  /** Opens above a dialog or drawer and handles Escape before it. */
  isOverDialogs?: boolean | undefined;
  ref?: Ref<HTMLDivElement> | undefined;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const shown = opened && !hidden;

  // Closing plays its exit before it unmounts. A hidden panel has nothing to play.
  const [rendered, setRendered] = useState(opened);
  if (opened && !rendered) {
    setRendered(true);
  } else if (!opened && rendered && hidden) {
    setRendered(false);
  }
  const leaving = rendered && !opened;

  // Focus inside it, this panel's; anywhere else, the newest panel's.
  useShortcut(exit, onClose, { when: shown, scope: panel, inText: true });
  useShortcut(exit, onClose, {
    when: shown,
    ...(isOverDialogs ? { layer: panel } : { scope: PAGE }),
    inText: true,
  });

  // A click away closes it. Menus, tips, and dialogs opened from inside are portaled elsewhere,
  // so a click in any other portal doesn't count; nor does one on the button that toggles it.
  useEffect(() => {
    if (!shown || !closeOnClickAway) {
      return;
    }
    const away = (event: PointerEvent) => {
      const target = event.target;
      if (!isElement(target) || panel.current?.contains(target)) {
        return;
      }
      if (anchor?.current?.contains(target) || target.closest("[data-portal]")) {
        return;
      }
      onClose();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [shown, anchor, onClose, closeOnClickAway]);

  // It grows out of the button that opened it: its origin is the point of the panel nearest the
  // button's middle, from layout sizes, which its scale doesn't change.
  useLayoutEffect(() => {
    const element = panel.current;
    const opener = anchor?.current;
    if (!shown || !element) {
      return;
    }
    if (!opener) {
      element.style.removeProperty("--floating-panel-origin");
      return;
    }
    const button = opener.getBoundingClientRect();
    const x = clamp(button.left + button.width / 2 - element.offsetLeft, element.offsetWidth);
    const y = clamp(button.top + button.height / 2 - element.offsetTop, element.offsetHeight);
    element.style.setProperty("--floating-panel-origin", `${x}px ${y}px`);
  }, [shown, anchor]);

  // Focus moves in as it opens and goes back to the button when it closes from inside.
  useEffect(() => {
    if (!shown) {
      return;
    }
    const element = panel.current;
    const before = document.activeElement;
    const target = element?.querySelector<HTMLElement>("[data-autofocus]") ?? element;
    target?.focus({ preventScroll: true });
    const previous = isFocusable(before) ? before : null;
    const returnTo =
      isOverDialogs && previous?.closest('[role="dialog"]')
        ? previous
        : (anchor?.current ?? previous);
    return () => {
      if (element?.contains(document.activeElement) || document.activeElement === document.body) {
        returnTo?.focus({ preventScroll: true });
      }
    };
  }, [shown, anchor, isOverDialogs]);

  if (!rendered) {
    return null;
  }
  const style: CSSProperties & Record<"--floating-panel-width", string> = {
    "--floating-panel-width": `${width ?? OVERLAY_SIZES[size]}px`,
  };
  // Straight into the body rather than Mantine's `Portal`, which mounts a render later, so the
  // panel is there for focus to move into as it opens.
  return createPortal(
    <div
      ref={(element) => {
        panel.current = element;
        if (typeof ref === "function") {
          ref(element);
        } else if (ref) {
          ref.current = element;
        }
      }}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={classes.panel}
      style={style}
      hidden={hidden}
      inert={leaving}
      data-leaving={leaving || undefined}
      data-fill={fill || undefined}
      onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget) {
          setRendered(false);
        }
      }}
      data-floating-panel
      onKeyDown={(event) => {
        // ProseMirror prevents Escape even when the editor has nothing to dismiss.
        if (
          isOverDialogs &&
          event.key === "Escape" &&
          event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          event.target instanceof HTMLElement &&
          event.target.isContentEditable &&
          event.currentTarget.contains(event.target)
        ) {
          onClose();
        }
      }}
      data-over-dialogs={isOverDialogs || undefined}
      data-shortcut-layer={isOverDialogs ? undefined : "none"}
    >
      <OverlayHeader
        icon={icon}
        leading={leading}
        title={title}
        titleId={titleId}
        description={description}
        actions={actions}
        close={
          <ShortcutTooltip shortcut={exit} label={closeLabel} openDelay={400}>
            <CloseButton size="sm" aria-label={closeLabel} onClick={onClose} />
          </ShortcutTooltip>
        }
      />
      <div className={classes.body}>
        <PaneScroll viewportRef={markBody}>
          <div className={classes.content}>{children}</div>
        </PaneScroll>
      </div>
      <OverlayFooter note={note} error={error}>
        {footer}
      </OverlayFooter>
    </div>,
    document.body,
  );
}

/**
 * Marks the element that scrolls, for a panel that scrolls back to the top, and marks the panel
 * while it's scrolled, so its header draws a line under it.
 */
function markBody(viewport: HTMLDivElement | null) {
  if (!viewport) {
    return;
  }
  viewport.setAttribute("data-floating-panel-body", "");
  const panel = viewport.closest("[data-floating-panel]");
  const follow = () => panel?.toggleAttribute("data-scrolled", viewport.scrollTop > 0);
  viewport.addEventListener("scroll", follow, { passive: true });
  return () => viewport.removeEventListener("scroll", follow);
}

/** `value` kept between 0 and `max`. */
function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

export const hasFloatingPanelOverDialogs = () =>
  document.querySelector("[data-floating-panel][data-over-dialogs]:not([hidden], [inert])") !==
  null;
