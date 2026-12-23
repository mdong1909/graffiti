import { useLineSelection } from "@graffiti/client/markdown/useLineSelection.ts";
import { extraSelectionCss, pierreRange } from "@graffiti/shared/markdown/lineSelection.ts";
import { Button, Tooltip } from "@mantine/core";
import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  DownloadSimpleIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { CodeView, File } from "@pierre/diffs/react";
import type { CodeViewHandle } from "@pierre/diffs/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { CopyButton } from "../CopyButton.tsx";
import { drawRedactedSecrets } from "../redactedSecret.ts";
import { scrollBehavior } from "../theme/reducedMotion.ts";
import { CodeBar } from "./CodeBar.tsx";
import { CodeButton } from "./CodeButton.tsx";
import { ALL_LINES, MAX_LINES, SCROLL_LINES, codeChrome, codeHeight } from "./codeChrome.ts";
import { CodeCorner } from "./CodeCorner.tsx";
import { CodeFindPanel } from "./CodeFindPanel.tsx";
import { CodeFrame } from "./CodeFrame.tsx";
import { CodeHeader } from "./CodeHeader.tsx";
import { scrollToEdge, scrollToThird, whenLineDrawn } from "./codeScroll.ts";
import { FILL, firstLineWidth, gutterCss, lineNumberCss, usePierreCodeOptions } from "./pierre.ts";
import { PlainCode } from "./PlainCode.tsx";

import classes from "./pierre.module.css";

export type CodeBlockProps = {
  contents: string;
  /**
   * The file's name: shown in monospace with its icon, and offered for Download unless the code
   * is an excerpt. Its extension picks the language when there's no `lang`.
   */
  name?: string | undefined;
  /** The language, which wins over the file name's extension. */
  lang?: string | undefined;
  /** A label, like "Before": shown beside the file name, or alone. Never picks the language. */
  title?: string | undefined;
  /**
   * The block's name in the address when lines are selected (`#name:L3-5`). Defaults to its file
   * name or title; "" claims the bare `#L12`, for a page that is this one file.
   */
  block?: string | undefined;
  /**
   * The first line's number, for an excerpt of a file: lines are numbered from it, and line
   * selections in the address use those numbers. Numbers show however short the excerpt.
   */
  startLine?: number | undefined;
  /** Show every line, for a page that is the file. */
  fill?: boolean | undefined;
  /**
   * Wrap long lines, for data with long strings (JSON payloads, tool input). Code, commands, and
   * anything over `MAX_LINES` scroll sideways instead, keeping columns and indentation.
   */
  wrap?: boolean | undefined;
  /** Called once Pierre has drawn the code, so a placeholder under it can go. */
  onDrawn?: (() => void) | undefined;
  /** Buttons of the caller's own, before Copy, like a diagram's Show diagram. */
  actions?: ReactNode | undefined;
};

type Display = "clipped" | "all" | "scroll";

const NO_LAYOUT_PADDING = { paddingTop: 0, paddingBottom: 0, gap: 0 };

/** A marker for `useBlockEdges`: 1px tall, since an empty one never counts as on screen. */
const EDGE_MARKER: CSSProperties = { height: 1, marginBottom: -1 };

/**
 * Whether the top of a block has scrolled above the screen and whether its end is still below
 * it, from two markers at its edges. The Show less bar fades while the end is below, and each
 * jump button works only while its edge is out of sight.
 */
function useBlockEdges(enabled: boolean) {
  const top = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ topAbove: false, endBelow: false });
  useEffect(() => {
    if (!enabled || !top.current || !end.current) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      setEdges((current) => {
        const next = { ...current };
        for (const entry of entries) {
          const middle = (entry.rootBounds?.top ?? 0) + (entry.rootBounds?.height ?? 0) / 2;
          const out = !entry.isIntersecting;
          if (entry.target === top.current) {
            next.topAbove = out && entry.boundingClientRect.top < middle;
          } else {
            next.endBelow = out && entry.boundingClientRect.top > middle;
          }
        }
        return next.topAbove === current.topAbove && next.endBelow === current.endBelow
          ? current
          : next;
      });
    });
    observer.observe(top.current);
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [enabled]);
  return { top, end, ...edges };
}

function JumpButton({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} withArrow disabled={disabled}>
      <Button
        size="compact-xs"
        variant="default"
        px={6}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </Button>
    </Tooltip>
  );
}

/**
 * Code on @pierre/diffs, the same for a file, a snippet, a Markdown fence, or a payload: a header
 * when there's a file name or the code is long, otherwise the language and Copy in the corner;
 * line numbers from `NUMBERS_FROM` lines, which select lines into the address; and long code
 * clipped under Show all, with Find. What it shows comes from `codeChrome`.
 */
export function CodeBlock(props: CodeBlockProps) {
  const { contents, fill, wrap, onDrawn, actions } = props;
  const chrome = codeChrome(props);
  const { lines, long } = chrome;
  const options = usePierreCodeOptions();
  const view = useRef<CodeViewHandle<undefined, undefined>>(null);
  const frame = useRef<HTMLDivElement>(null);
  const selection = useLineSelection(chrome.block, chrome.startLine, lines);
  const firstRange = selection.ranges[0];
  // Clipped under a fade; every line, scrolling with the page; or a scroller Find can jump in.
  // Until someone picks, a selection below the fold opens the block.
  const [picked, setDisplay] = useState<Display | null>(fill || !long ? "all" : null);
  const display: Display =
    picked ??
    (firstRange && firstRange.end > MAX_LINES - 2
      ? lines > ALL_LINES
        ? "scroll"
        : "all"
      : "clipped");
  const findOnScroll = useRef(false);
  const scrolledToSelection = useRef(false);
  const drawn = useRef(false);
  // Plain text until Pierre has drawn the code, on the server too, so it never shows empty.
  const [colored, setColored] = useState(false);
  const file = { name: chrome.file, contents: contents.replace(/\n$/, "") };
  const plainRows = file.contents
    .split("\n")
    .map((text, index) => ({ text, number: chrome.startLine + index }));
  // Long code never wraps, so its height is known and Find has a virtualized view to search.
  const overflow = wrap && !long ? ("wrap" as const) : ("scroll" as const);
  const fileOptions = {
    ...options,
    unsafeCSS: [
      options.unsafeCSS,
      gutterCss(chrome.startLine + lines - 1),
      lineNumberCss(chrome.startLine, lines),
      extraSelectionCss(selection.ranges),
    ].join("\n"),
    disableLineNumbers: !chrome.numbers,
    enableLineSelection: chrome.numbers,
    onLineSelected: selection.onSelected,
    overflow,
    onPostRender: (container: HTMLElement) => {
      drawRedactedSecrets(container);
      if (!drawn.current) {
        drawn.current = true;
        setColored(true);
        onDrawn?.();
      }
    },
  };
  const pierreSelection = pierreRange(selection.ranges);

  useEffect(() => {
    if (findOnScroll.current && display === "scroll") {
      findOnScroll.current = false;
      // The scroller has only just been given its height; Pierre opens Find once it has laid out.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => view.current?.openSearch({ mode: "find" })),
      );
    }
  }, [display]);

  // The lines a link opened the page at are scrolled into view.
  const { linked } = selection;
  useEffect(() => {
    const element = frame.current;
    if (!linked || scrolledToSelection.current || !element) {
      return;
    }
    scrolledToSelection.current = true;
    if (display === "scroll") {
      scrollToThird(element, element);
      requestAnimationFrame(() =>
        view.current?.scrollTo({
          type: "line",
          id: file.name,
          lineNumber: linked.start,
          align: "center",
        }),
      );
    } else {
      // Scroll the page, not the element: scrollIntoView would also scroll the code sideways.
      whenLineDrawn(element, linked, (line) => scrollToThird(line, element));
    }
  }, [linked, display, file.name]);

  const open = long && display !== "clipped" && !fill;
  const edges = useBlockEdges(open && display === "all");
  const showLess = () => {
    setDisplay("clipped");
    if ((frame.current?.getBoundingClientRect().top ?? 0) < 0) {
      frame.current?.scrollIntoView({ block: "start" });
    }
  };
  // Open on the page, the arrows scroll the page to the block's ends; as a scroller (a huge file),
  // they scroll the scroller.
  const jump = (edge: "top" | "bottom") => {
    if (display === "scroll") {
      view.current?.scrollTo({
        type: "line",
        id: file.name,
        lineNumber: edge === "top" ? 1 : lines,
        align: edge === "top" ? "start" : "end",
        behavior: scrollBehavior() === "smooth" ? "smooth" : "instant",
      });
    } else if (frame.current) {
      scrollToEdge(frame.current, edge);
    }
  };

  const buttons = (
    <>
      {chrome.find && (
        <CodeButton
          label="Find (⌘F)"
          onClick={() => {
            if (display === "scroll") {
              view.current?.openSearch({ mode: "find" });
            } else {
              findOnScroll.current = true;
              setDisplay("scroll");
            }
          }}
        >
          <MagnifyingGlassIcon size={14} />
        </CodeButton>
      )}
      {actions}
      <CopyButton value={contents} label="Copy" size="sm" />
      {chrome.download && (
        <CodeButton
          label={`Download ${chrome.download}`}
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(contents)}`}
          download={chrome.download}
        >
          <DownloadSimpleIcon size={14} />
        </CodeButton>
      )}
    </>
  );
  const icon = chrome.icon ? chrome.file : undefined;
  const lastLine = chrome.numbers ? chrome.startLine + lines - 1 : undefined;
  const viewHeight = codeHeight(
    display === "all" ? lines : display === "scroll" ? SCROLL_LINES : MAX_LINES,
  );

  return (
    <CodeFrame ref={frame} onPointerDownCapture={selection.onPointerDown}>
      <div ref={edges.top} style={EDGE_MARKER} />
      {chrome.header ? (
        <CodeHeader
          file={icon}
          label={chrome.label}
          mono={chrome.mono}
          extra={chrome.caption && <span className={classes.caption}>{chrome.caption}</span>}
        >
          {buttons}
        </CodeHeader>
      ) : (
        <CodeCorner
          file={icon}
          label={chrome.label}
          firstLine={firstLineWidth(contents, chrome.numbers, chrome.startLine + chrome.lines - 1)}
        >
          {buttons}
        </CodeCorner>
      )}
      {long ? (
        <>
          <div className={classes.drawing}>
            <CodeView
              ref={view}
              items={[{ id: file.name, type: "file", file }]}
              options={{ ...fileOptions, layout: NO_LAYOUT_PADDING }}
              renderSearchPanel={(search, inputRef) => (
                <CodeFindPanel search={search} inputRef={inputRef} />
              )}
              selectedLines={pierreSelection && { id: file.name, range: pierreSelection }}
              style={{
                ...FILL,
                height: viewHeight,
                overflowY: display === "scroll" ? "auto" : "hidden",
              }}
            />
            {!colored && <PlainCode rows={plainRows} lastLine={lastLine} height={viewHeight} />}
            {display === "clipped" && (
              <CodeBar faded overlay>
                <Button
                  size="compact-xs"
                  variant="default"
                  onClick={() => setDisplay(lines > ALL_LINES ? "scroll" : "all")}
                >
                  Show all
                </Button>
              </CodeBar>
            )}
          </div>
          {open && (
            <CodeBar faded={edges.endBelow}>
              <Button.Group>
                <JumpButton
                  label="Jump to top"
                  disabled={display === "all" && !edges.topAbove}
                  onClick={() => jump("top")}
                >
                  <ArrowLineUpIcon size={12} />
                </JumpButton>
                <Button size="compact-xs" variant="default" onClick={showLess}>
                  Show less
                </Button>
                <JumpButton
                  label="Jump to bottom"
                  disabled={display === "all" && !edges.endBelow}
                  onClick={() => jump("bottom")}
                >
                  <ArrowLineDownIcon size={12} />
                </JumpButton>
              </Button.Group>
            </CodeBar>
          )}
        </>
      ) : (
        <div className={classes.drawing}>
          <File
            file={file}
            options={fileOptions}
            selectedLines={pierreSelection}
            // The server sends an empty container and Pierre draws into it once the page
            // hydrates: holding the lines' height (wrapped lines only add to it) keeps the page
            // from moving.
            style={{ ...FILL, minHeight: codeHeight(lines) }}
          />
          {!colored && (
            <PlainCode rows={plainRows} lastLine={lastLine} wrap={overflow === "wrap"} />
          )}
        </div>
      )}
      <div ref={edges.end} style={EDGE_MARKER} />
    </CodeFrame>
  );
}
