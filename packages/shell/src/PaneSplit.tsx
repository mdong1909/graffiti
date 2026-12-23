import { StatusDot } from "@graffiti/ui/StatusDot";
import { ActionIcon } from "@mantine/core";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PointerEvent, ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

import { PaneHeader } from "./PaneHeader.tsx";
import {
  chipDot,
  draggedHeights,
  draggedWidth,
  drawnPanes,
  frontAfterTap,
  paneInFront,
  paneShare,
  showPane,
  shownPanes,
  viewedAlso,
  withPane,
  withoutPane,
} from "./paneLayout.ts";
import type { PaneLayout } from "./paneLayout.ts";
import { PanelRail } from "./PanelRail.tsx";

import classes from "./Panes.module.css";

/** A pane a page offers beside it. */
export interface SplitPane {
  id: string;
  label: string;
  icon: Icon;
  /** The quiet fact in its header: "4 files, +189 −23". Or the body sets it with `PaneSummary`, not both. */
  summary?: ReactNode | undefined;
  /** Buttons in its header, before Close. */
  actions?: ReactNode | undefined;
  /** Something new while it's closed: a dot on its rail button, or its chip on a phone. */
  dot?: boolean | undefined;
  /** Nothing to show yet: the pane shrinks to its header and one line. A body can say so with `usePaneFit`. */
  fit?: boolean | undefined;
  body: () => ReactNode;
}

/** What a page asks of its `PaneSplit` through `ref`. */
export interface PaneSplitHandle {
  /**
   * Shows `pane`, for a link someone taps: it opens in the layout at full width, as `withPane`
   * does, and on a phone it goes in front of the page, leaving the layout as it was.
   */
  show: (pane: string) => void;
}

/** The width under which the panes take the page's place, as `Panes.module.css` queries it. */
const NARROW_WIDTH = 704;

/**
 * A page with panes beside it and a `PanelRail` at the edge. The open panes stack in one column,
 * 400px wide until dragged, each under a `PaneHeader`; they share the height at the sizes the user
 * dragged them to, and a pane with nothing to show (`fit`) shrinks to its header. The layout is the
 * app's to keep (`readPaneLayout` reads it back), so it's the same on every page that shows them.
 *
 * Under 704px wide (a phone) the rail becomes a row of chips at the top, one per pane, and a tap
 * puts that pane in front of the page, one at a time, until Back (or the chip again) returns to the
 * page. The page shows first on every load, and what a phone shows isn't saved: the layout stays
 * as a wider screen left it.
 *
 * A link that opens a pane calls `show` on the `ref`. A pane that opens by itself goes in `also`,
 * and on a phone its chip gets the dot until the user puts it in front.
 */
export function PaneSplit({
  panes,
  layout,
  onLayoutChange,
  also = [],
  onClose,
  ref,
  children,
}: {
  panes: ReadonlyArray<SplitPane>;
  layout: PaneLayout;
  onLayoutChange: (update: (last: PaneLayout) => PaneLayout) => void;
  /** Panes shown though the user didn't open them, such as a browser that has a tab. */
  also?: ReadonlyArray<string> | undefined;
  onClose?: ((pane: string) => void) | undefined;
  /** `show(pane)`, for a link that opens a pane. */
  ref?: Ref<PaneSplitHandle> | undefined;
  /** The page beside the panes. */
  children: ReactNode;
}) {
  // What each open pane's body says about fitting, over what the page said.
  const [bodyFit, setBodyFit] = useState<Readonly<Record<string, boolean>>>({});
  const onBodyFit = useCallback((pane: string, fit: boolean | null) => {
    setBodyFit((last) => {
      if ((last[pane] ?? null) === fit) {
        return last;
      }
      const { [pane]: _gone, ...rest } = last;
      return fit === null ? rest : { ...rest, [pane]: fit };
    });
  }, []);
  const paneIds = panes.map((pane) => pane.id);
  const shownIds = shownPanes(paneIds, layout, also);
  const isShown = (pane: string) => shownIds.includes(pane);
  // Where it's narrow, the one pane in front of the page. Never saved, so the page shows first.
  const [front, setFront] = useState<string | null>(null);
  const inFront = paneInFront(front, paneIds);
  // The panes `also` shows that the user has put in front since: their chips lose the dot.
  const [viewed, setViewed] = useState<ReadonlyArray<string>>([]);
  const nextViewed = viewedAlso(viewed, also, inFront);
  if (nextViewed !== viewed) {
    setViewed(nextViewed);
  }
  const drawnIds = drawnPanes(paneIds, layout, also, inFront);
  const drawn = panes
    .filter((pane) => drawnIds.includes(pane.id))
    .map((pane) => ({ ...pane, fit: bodyFit[pane.id] ?? pane.fit }));
  const shown = drawn.filter((pane) => isShown(pane.id));
  const close = (pane: string) => {
    onLayoutChange((last) => withoutPane(last, pane));
    onClose?.(pane);
  };

  const split = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  useImperativeHandle(
    ref,
    () => ({
      show: (pane) => {
        const narrow = (split.current?.getBoundingClientRect().width ?? Infinity) <= NARROW_WIDTH;
        setFront((last) => showPane({ layout, front: last }, pane, { narrow }).front);
        if (!narrow) {
          onLayoutChange((last) => showPane({ layout: last, front }, pane, { narrow }).layout);
        }
      },
    }),
    [layout, front, onLayoutChange],
  );
  const sections = useRef(new Map<string, HTMLElement>());
  // The sizes in pixels as the drag started.
  const dragged = useRef<{
    width: number;
    total: number;
    heights: Readonly<Record<string, number>>;
  }>({
    width: 0,
    total: 0,
    heights: {},
  });

  return (
    <div
      className={classes.split}
      data-open={shown.length > 0 || undefined}
      data-front={inFront !== null || undefined}
    >
      {/* With no panes to open, an empty row or rail would be only a line on the page. */}
      {panes.length > 0 && (
        <nav className={classes.chips} aria-label="Panes">
          {panes.map(({ id, label, icon: PaneIcon, dot }) => (
            <button
              type="button"
              key={id}
              className={classes.chip}
              aria-pressed={id === inFront}
              onClick={() => setFront((last) => frontAfterTap(paneInFront(last, paneIds), id))}
            >
              <PaneIcon size={16} />
              {label}
              {chipDot(id, { dot: dot ?? false, also, viewed, front: inFront }) && (
                <StatusDot color="blue" size={7} />
              )}
            </button>
          ))}
        </nav>
      )}
      <div ref={split} className={classes.row}>
        <div className={classes.page}>{children}</div>
        {drawn.length > 0 && (
          <>
            <Splitter
              axis="x"
              label="Resize the panes"
              onStart={() => {
                dragged.current.width = column.current?.getBoundingClientRect().width ?? 0;
                dragged.current.total = split.current?.getBoundingClientRect().width ?? 0;
              }}
              onMove={(moved) => {
                const { width, total } = dragged.current;
                onLayoutChange((last) => ({ ...last, width: draggedWidth(width, moved, total) }));
              }}
            />
            <div
              ref={column}
              className={classes.panes}
              style={layout.width === null ? undefined : { width: layout.width }}
            >
              {drawn.map((pane) => {
                const index = shown.indexOf(pane);
                const next = index === -1 ? undefined : shown[index + 1];
                return (
                  <Fragment key={pane.id}>
                    <SplitPaneSection
                      pane={pane}
                      sectionRef={(element) => {
                        if (element === null) {
                          sections.current.delete(pane.id);
                        } else {
                          sections.current.set(pane.id, element);
                        }
                      }}
                      grow={pane.fit ? null : paneShare(layout, shownIds, pane.id)}
                      shown={index !== -1}
                      front={pane.id === inFront}
                      onClose={() => close(pane.id)}
                      onBack={() => setFront(null)}
                      onBodyFit={onBodyFit}
                    />
                    {next && !pane.fit && !next.fit && (
                      <Splitter
                        axis="y"
                        label={`Resize ${pane.label}`}
                        onStart={() => {
                          dragged.current.heights = Object.fromEntries(
                            shownIds.map((id) => [
                              id,
                              sections.current.get(id)?.getBoundingClientRect().height ?? 0,
                            ]),
                          );
                        }}
                        onMove={(moved) => {
                          const heights = draggedHeights(
                            dragged.current.heights,
                            pane.id,
                            next.id,
                            moved,
                          );
                          onLayoutChange((last) => ({
                            ...last,
                            heights: { ...last.heights, ...heights },
                          }));
                        }}
                      />
                    )}
                  </Fragment>
                );
              })}
            </div>
          </>
        )}
        {panes.length > 0 && (
          <PanelRail
            panes={panes}
            open={shownIds}
            onToggle={(id) =>
              isShown(id) ? close(id) : onLayoutChange((last) => withPane(last, id))
            }
          />
        )}
      </div>
    </div>
  );
}

/** What a pane's body reaches through `PaneSummary` and `usePaneFit`. */
interface PaneBodyBridge {
  /** Where `PaneSummary` draws, in the header's summary. */
  summary: HTMLElement | null;
  setFit: (fit: boolean | null) => void;
}

const PaneBodyContext = createContext<PaneBodyBridge | null>(null);

/**
 * In a pane's body: its header's quiet fact, for what only the body knows and streams while it
 * shows, like a terminal's shell or how many files changed. Leave the pane's own `summary` out.
 */
export function PaneSummary({ children }: { children: ReactNode }) {
  const target = useContext(PaneBodyContext)?.summary ?? null;
  return target === null ? null : createPortal(children, target);
}

/** In a pane's body: shrink the pane to its header while the body has nothing to show. */
export function usePaneFit(fit: boolean): void {
  const setFit = useContext(PaneBodyContext)?.setFit;
  useEffect(() => {
    setFit?.(fit);
  }, [setFit, fit]);
  useEffect(() => () => setFit?.(null), [setFit]);
}

/** One pane: its header, and its body with what it can set on the header. */
function SplitPaneSection({
  pane,
  sectionRef,
  grow,
  shown,
  front,
  onClose,
  onBack,
  onBodyFit,
}: {
  pane: SplitPane;
  sectionRef: Ref<HTMLElement>;
  /** Its share of the height, or null when it fits its content. */
  grow: number | null;
  /** Shown at full width: open, or shown through `also`. */
  shown: boolean;
  /** In front of the page where it's narrow. */
  front: boolean;
  onClose: () => void;
  /** Back to the page, where it's narrow. */
  onBack: () => void;
  onBodyFit: (pane: string, fit: boolean | null) => void;
}) {
  const [summary, setSummary] = useState<HTMLElement | null>(null);
  const setFit = useCallback(
    (fit: boolean | null) => onBodyFit(pane.id, fit),
    [onBodyFit, pane.id],
  );
  const bridge = useMemo(() => ({ summary, setFit }), [summary, setFit]);
  return (
    <section
      ref={sectionRef}
      className={classes.pane}
      data-fit={pane.fit || undefined}
      data-shown={shown || undefined}
      data-front={front || undefined}
      style={grow === null ? undefined : { flexGrow: grow }}
      aria-label={pane.label}
    >
      <PaneHeader
        icon={pane.icon}
        title={pane.label}
        summary={
          <>
            {pane.summary}
            <span ref={setSummary} style={{ display: "contents" }} />
          </>
        }
        actions={pane.actions}
        onClose={onClose}
        back={
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            aria-label="Back to the page"
            onClick={onBack}
          >
            <ArrowLeftIcon size={16} />
          </ActionIcon>
        }
      />
      <div className={classes.body}>
        <PaneBodyContext.Provider value={bridge}>{pane.body()}</PaneBodyContext.Provider>
      </div>
    </section>
  );
}

/**
 * A handle between two parts of the page that the user drags to resize them. It says when a drag
 * starts, so the parts can be measured, then how far the pointer has moved since.
 */
function Splitter({
  axis,
  label,
  onStart,
  onMove,
}: {
  axis: "x" | "y";
  label: string;
  onStart: () => void;
  onMove: (moved: number) => void;
}) {
  const from = useRef<number | null>(null);
  const at = (event: PointerEvent) => (axis === "x" ? event.clientX : event.clientY);
  const end = () => {
    from.current = null;
  };
  return (
    <div
      role="separator"
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      className={axis === "x" ? classes.splitterX : classes.splitterY}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = at(event);
        onStart();
      }}
      onPointerMove={(event) => {
        if (from.current !== null) {
          onMove(at(event) - from.current);
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
}
