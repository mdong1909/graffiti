import { usePhone } from "@graffiti/client/phone.ts";
import { ActionIcon, Drawer, Fieldset, Group, Stack, Text, Tooltip } from "@mantine/core";
import { useClickOutside, useHotkeys, useWindowEvent } from "@mantine/hooks";
import {
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { hasFloatingPanelOverDialogs } from "./FloatingPanel.tsx";
import { KeyCaps } from "./KeyCaps.tsx";
import { LoadingButton } from "./LoadingButton.tsx";
import type { LoadingButtonProps } from "./LoadingButton.tsx";
import { useHasKeyboard } from "./shortcuts/index.ts";

import classes from "./SidePanel.module.css";

type SidePanelProps = {
  title: string;
  /** A quiet line under the title. */
  description?: ReactNode;
  /** What the arrows go through, "file". Left out for a panel with nothing before or after it. */
  stepsThrough?: string;
  /** Leave one out at the end of the list. */
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  /** One of its dialogs is open, so a click or Esc there isn't meant for the panel. */
  isBehindDialog?: boolean;
  /** Dims the page and keeps it out of reach, for a form that a click on the page would lose. */
  isModal?: boolean;
  /** Something typed here would be lost, so only its own buttons close it, not a click outside or Esc. */
  isHeld?: boolean;
  /** Esc closes it even when it's held, for a form that keeps what was typed (`createFormDraft`). */
  closesOnEscape?: boolean;
  onClose: () => void;
  /** Fills what's under the header, and scrolls on its own: `SidePanelReader`, or `SidePanelContent`. */
  children: ReactNode;
};

/**
 * What's open from a page of tiles, beside them or over the whole window. A click outside closes it, except on
 * another tile, which changes what's in it.
 */
export const SidePanel = ({
  title,
  description,
  stepsThrough,
  onPrevious,
  onNext,
  isBehindDialog = false,
  isModal = false,
  isHeld = false,
  closesOnEscape = false,
  onClose,
  children,
}: SidePanelProps) => {
  const isPhone = usePhone() === true;
  const [isExpanded, setIsExpanded] = useState(false);
  const fillsWindow = isPhone || isExpanded;
  const canDismiss = !isBehindDialog && !isHeld;

  const panel = useClickOutside<HTMLDivElement>(
    ({ target }) => {
      // Menus, popovers and notices are drawn outside the panel.
      if (hasDialogOver() || (target instanceof Element && target.closest(STAYS_OPEN_FOR))) {
        return;
      }

      // This comes before the browser takes the focus away, and a field that saves when it's left would be gone by then.
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      onClose();
    },
    null,
    undefined,
    canDismiss,
  );

  // Heard before anything else, while whatever else Esc is about to close is still there to be found.
  useWindowEvent(
    "keydown",
    ({ key, isComposing, target }) => {
      if (
        key === "Escape" &&
        !isComposing &&
        !(target instanceof Element && target.closest("[data-handles-escape]")) &&
        (canDismiss || (closesOnEscape && !isBehindDialog)) &&
        !hasDialogOver() &&
        !hasMenuOpen()
      ) {
        onClose();
      }
    },
    { capture: true },
  );

  return (
    <Drawer.Root
      opened
      onClose={onClose}
      closeOnEscape={false}
      position="right"
      size={fillsWindow ? "100%" : "55vw"}
      offset={fillsWindow ? 0 : 12}
      radius={fillsWindow ? 0 : "lg"}
      trapFocus={isModal}
      lockScroll={false}
      closeOnClickOutside={false}
    >
      {isModal && <Drawer.Overlay />}
      <Drawer.Content
        ref={panel}
        aria-label={title}
        className={classes.panel}
        data-takes-page-drops={!isModal || undefined}
        // The page behind stays in use, so its shortcuts keep working.
        data-shortcut-layer={isModal ? undefined : "none"}
        data-fills-window={fillsWindow || undefined}
      >
        <Drawer.Header className={classes.header}>
          <Stack gap={0} miw={0}>
            <Drawer.Title fw={600}>{title}</Drawer.Title>
            {description && (
              <Text size="sm" c="dimmed" truncate>
                {description}
              </Text>
            )}
          </Stack>
          <Group gap={2} wrap="nowrap" ml="auto">
            {stepsThrough !== undefined && (
              <Stepper noun={stepsThrough} onPrevious={onPrevious} onNext={onNext} />
            )}
            {!isPhone && (
              <Tooltip label={isExpanded ? "Back to the side" : "Full screen"}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={isExpanded ? "Back to the side" : "Full screen"}
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  {isExpanded ? (
                    <ArrowsInSimpleIcon size={16} />
                  ) : (
                    <ArrowsOutSimpleIcon size={16} />
                  )}
                </ActionIcon>
              </Tooltip>
            )}
            <Drawer.CloseButton ml={0} aria-label="Close" />
          </Group>
        </Drawer.Header>
        <Drawer.Body className={classes.body}>{children}</Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
};

/** What stays above a panel's content, under its title: tabs, tags. It leaves with the title over a `SidePanelReader`. */
export const SidePanelTop = ({ children }: { children: ReactNode }) => (
  <div className={classes.top}>{children}</div>
);

type SidePanelReaderProps = {
  /** Its controls, over what's read. */
  bar: ReactNode;
  /** The element that scrolls. */
  scrollerRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
};

/**
 * A document or photo that fills a panel, under a bar. On a phone everything above it moves up as it's scrolled down,
 * and comes back as it's scrolled up.
 */
export const SidePanelReader = ({ bar, scrollerRef, children }: SidePanelReaderProps) => {
  const isPhone = usePhone() === true;
  const reader = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const ownScroller = useRef<HTMLDivElement>(null);
  const scroller = scrollerRef ?? ownScroller;

  useLayoutEffect(() => {
    const panel = reader.current?.closest<HTMLElement>("[role='dialog']");

    if (!isPhone || !panel || !reader.current || !barRef.current || !scroller.current) {
      return;
    }

    return moveHeadWithScroll({
      panel,
      reader: reader.current,
      bar: barRef.current,
      scroller: scroller.current,
    });
  }, [isPhone, scroller]);

  return (
    <div ref={reader} className={classes.reader}>
      <div ref={barRef} className={classes.bar}>
        {bar}
      </div>
      <div ref={scroller} className={classes.scroller}>
        {children}
      </div>
    </div>
  );
};

/** A panel's text, facts and rows, in one readable column that scrolls. */
export const SidePanelContent = ({ children }: { children: ReactNode }) => (
  <div className={classes.content}>{children}</div>
);

type SidePanelFormProps = {
  onSubmit: () => void;
  /** It's being saved, so its fields can't change: what's typed now would be lost. */
  isSaving?: boolean;
  /** An `OverlayFooter`, which stays under the fields while they scroll. */
  footer: ReactNode;
  /** `FormSection`s. */
  children: ReactNode;
};

/** A form that fills a panel. */
export const SidePanelForm = ({
  onSubmit,
  isSaving = false,
  footer,
  children,
}: SidePanelFormProps) => (
  <form
    className={classes.form}
    onKeyDown={(event) => {
      if (
        event.key !== "Enter" ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
        !(event.target instanceof Node) ||
        !event.currentTarget.contains(event.target)
      ) {
        return;
      }

      event.preventDefault();
      if (!isSaving && !event.repeat) {
        event.currentTarget.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
      }
    }}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    <div className={classes.fields}>
      <Fieldset variant="unstyled" className={classes.lock} disabled={isSaving}>
        {children}
      </Fieldset>
    </div>
    {footer}
  </form>
);

type SidePanelSubmitProps = Pick<LoadingButtonProps, "children" | "loading" | "disabled"> & {
  loadingLabel?: string;
};

export const SidePanelSubmit = ({ loadingLabel, ...props }: SidePanelSubmitProps) => {
  const hasKeyboard = useHasKeyboard();

  return (
    <Tooltip
      label={<KeyCaps keys={["mod", "Enter"]} />}
      disabled={!hasKeyboard || !!props.loading || !!props.disabled}
      events={{ hover: true, focus: true, touch: false }}
    >
      <LoadingButton
        {...props}
        type="submit"
        loadingLabel={loadingLabel}
        aria-keyshortcuts="Control+Enter Meta+Enter"
      />
    </Tooltip>
  );
};

type PanelParts = {
  panel: HTMLElement;
  reader: HTMLElement;
  bar: HTMLElement;
  scroller: HTMLElement;
};

/**
 * Tells the panel's styles how tall everything above the document is, and how much of that is scrolled out of sight.
 * The document lies under it all, so nothing in the document moves or resizes as it leaves.
 */
const moveHeadWithScroll = ({ panel, reader, bar, scroller }: PanelParts) => {
  let height = 0;
  let hidden = 0;
  let lastTop = scroller.scrollTop;
  let lastLength = scroller.scrollHeight;

  const hide = (wanted: number, top: number) => {
    // Never more than is scrolled, which would leave a gap over the first page.
    hidden = Math.max(0, Math.min(wanted, height, top));
    panel.style.setProperty(HEAD_HIDDEN, `${hidden}px`);
  };

  const measure = () => {
    height = bar.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + hidden;
    panel.style.setProperty(HEAD_HEIGHT, `${height}px`);
    hide(hidden, lastTop);
    // The document starts lower under a taller head.
    lastLength = scroller.scrollHeight;
  };

  const follow = () => {
    // An iPhone scrolls past both ends and springs back, which isn't scrolling up.
    const end = scroller.scrollHeight - scroller.clientHeight;
    const top = Math.max(0, Math.min(scroller.scrollTop, end));

    // Zooming keeps the same words in view by scrolling to them, which nobody did by hand.
    const isResized = scroller.scrollHeight !== lastLength;

    hide(isResized ? hidden : hidden + top - lastTop, top);
    lastTop = top;
    lastLength = scroller.scrollHeight;
  };

  // A keyboard can reach its buttons while they're out of sight.
  const showFocused = ({ target }: FocusEvent) => {
    if (target instanceof Node && !scroller.contains(target)) {
      hide(0, lastTop);
    }
  };

  // The reader gives way to whatever grows above it, such as tags on another line.
  const observer = new ResizeObserver(measure);

  measure();
  observer.observe(reader);
  observer.observe(bar);
  scroller.addEventListener("scroll", follow, { passive: true });
  panel.addEventListener("focusin", showFocused);

  return () => {
    observer.disconnect();
    scroller.removeEventListener("scroll", follow);
    panel.removeEventListener("focusin", showFocused);
    panel.style.removeProperty(HEAD_HEIGHT);
    panel.style.removeProperty(HEAD_HIDDEN);
  };
};

const HEAD_HEIGHT = "--side-panel-head-height";

const HEAD_HIDDEN = "--side-panel-head-hidden";

const MENUS_AND_POPOVERS = "[role='menu'], .mantine-Popover-dropdown";

const STAYS_OPEN_FOR = `[data-opens-file], [data-corner-notice], ${MENUS_AND_POPOVERS}`;

/**
 * Whether a dialog is open over the panel, which is one itself. Some dialogs keep that to themselves, so the page is
 * asked: a click, Esc or an arrow key there isn't meant for the panel.
 */
const hasDialogOver = () =>
  document.querySelectorAll("[role='dialog'][aria-modal='true']").length > 1 ||
  hasFloatingPanelOverDialogs();

/** Whether a menu, popover or field's suggestions are showing, which Esc closes first. Some stay in the page while hidden. */
const hasMenuOpen = () =>
  [...document.querySelectorAll(MENUS_AND_POPOVERS)].some(
    (menu) => menu.getClientRects().length > 0,
  );

type StepperProps = Pick<SidePanelProps, "onPrevious" | "onNext"> & { noun: string };

const Stepper = ({ noun, onPrevious, onNext }: StepperProps) => {
  useHotkeys([
    ["ArrowLeft", () => !hasDialogOver() && onPrevious?.()],
    ["ArrowRight", () => !hasDialogOver() && onNext?.()],
  ]);

  return (
    <>
      <Tooltip label="Previous (←)">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Previous ${noun}`}
          disabled={!onPrevious}
          onClick={onPrevious}
        >
          <CaretLeftIcon size={16} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Next (→)">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={`Next ${noun}`}
          disabled={!onNext}
          onClick={onNext}
        >
          <CaretRightIcon size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  );
};
