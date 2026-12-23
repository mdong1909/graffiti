import { useLineSelection } from "@graffiti/client/markdown/useLineSelection.ts";
import { extraSelectionCss, pierreRange } from "@graffiti/shared/markdown/lineSelection.ts";
import { Button, Text } from "@mantine/core";
import { ArrowsInLineVerticalIcon, ArrowsOutLineVerticalIcon } from "@phosphor-icons/react";
import { i18n } from "@pierre/diffs";
import { PatchDiff } from "@pierre/diffs/react";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";

import { CopyButton } from "../CopyButton.tsx";
import { drawRedactedSecrets } from "../redactedSecret.ts";
import { patchPlainRows, patchSummary } from "./codeChrome.ts";
import { CodeFrame } from "./CodeFrame.tsx";
import { CodeHeader } from "./CodeHeader.tsx";
import { scrollToThird, whenLineDrawn } from "./codeScroll.ts";
import { FILL, gutterCss, usePierreCodeOptions } from "./pierre.ts";
import { PlainCode } from "./PlainCode.tsx";

import classes from "./pierre.module.css";

// Pierre's words for folded lines, in Graffiti's: "unchanged", as the diff's own + and − say.
i18n.set({
  messages: {
    unmodifiedLines: "{count, plural, one {# unchanged line} other {# unchanged lines}}",
    unknownUnmodifiedLines: "Unchanged lines",
    loadingUnchangedLines: "Loading unchanged lines…",
    failedToLoadUnchangedLines: "Couldn’t load unchanged lines",
    expandAll: "Show all",
  },
});

function isElement(target: EventTarget): target is Element {
  return "hasAttribute" in target;
}

/**
 * A unified diff of one file's patch on @pierre/diffs, in the same frame and header as
 * `<CodeBlock>`: the path, lines added and removed, and Copy patch. Lines select into the address
 * like a code view's, `+` for the new side and `-` for the old. Folds say how many unchanged lines
 * they hold; with `loadFiles` they open, and Expand all and Collapse all open and close them all.
 */
export function DiffBlock({
  patch,
  loadFiles,
  block,
}: {
  patch: string;
  /** The diff's name in the address; defaults to its path. */
  block?: string | undefined;
  /**
   * Fetches both sides of the file, so folded lines can open. Pierre calls it the first time
   * someone expands a fold; without it, folds only say how many lines they hold.
   */
  loadFiles?: (() => Promise<{ oldFile: string; newFile: string }>) | undefined;
}) {
  const options = usePierreCodeOptions();
  const { path, added, removed, lastLine } = patchSummary(patch);
  const selection = useLineSelection(block ?? path);
  // Pierre opens folds but has no way to close one, so closing remounts the diff with every fold
  // shut. `expandUnchanged` is Pierre's own switch for opening them all.
  const [folds, setFolds] = useState({ key: 0, opened: false, all: false });
  // The React compiler keeps this the same function between renders.
  const loadDiffFiles =
    loadFiles &&
    (async () => {
      const { oldFile, newFile } = await loadFiles();
      return {
        oldFile: { name: path, contents: oldFile },
        newFile: { name: path, contents: newFile },
      };
    });
  const noticeFold = (event: MouseEvent) => {
    const opened = event.nativeEvent
      .composedPath()
      .some((target) => isElement(target) && target.hasAttribute("data-expand-button"));
    if (opened && !folds.opened) {
      setFolds({ ...folds, opened: true });
    }
  };
  const anyOpen = folds.opened || folds.all;
  // Plain text until Pierre has drawn the diff, on the server too, so it never shows empty.
  const [colored, setColored] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  const { linked } = selection;
  useEffect(() => {
    const element = frame.current;
    if (linked && !scrolled.current && element) {
      scrolled.current = true;
      // The diff first, since a line in a closed fold is never drawn.
      scrollToThird(element, element);
      whenLineDrawn(element, linked, (line) => scrollToThird(line, element));
    }
  }, [linked]);
  return (
    <CodeFrame
      ref={frame}
      onPointerDownCapture={selection.onPointerDown}
      onClickCapture={noticeFold}
    >
      <CodeHeader
        file={path}
        label={path}
        mono
        extra={
          <Text component="span" size="xs" lh={1} ff="monospace" style={{ whiteSpace: "nowrap" }}>
            <Text span inherit c="green">
              +{added}
            </Text>{" "}
            <Text span inherit c="red">
              −{removed}
            </Text>
          </Text>
        }
      >
        {loadDiffFiles && (
          // Words, not only an icon: once lines are open, this is the one way to fold them again.
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            leftSection={
              anyOpen ? (
                <ArrowsInLineVerticalIcon size={12} />
              ) : (
                <ArrowsOutLineVerticalIcon size={12} />
              )
            }
            onClick={() =>
              setFolds(
                anyOpen
                  ? { key: folds.key + 1, opened: false, all: false }
                  : { ...folds, all: true },
              )
            }
          >
            {anyOpen ? "Collapse all" : "Expand all"}
          </Button>
        )}
        <CopyButton value={patch} label="Copy patch" size="sm" />
      </CodeHeader>
      <div className={classes.drawing}>
        <PatchDiff
          key={folds.key}
          patch={patch}
          selectedLines={pierreRange(selection.ranges)}
          options={{
            ...options,
            unsafeCSS: `${options.unsafeCSS}\n${gutterCss(lastLine)}\n${extraSelectionCss(selection.ranges)}`,
            diffStyle: "unified",
            diffIndicators: "bars",
            hunkSeparators: loadDiffFiles ? "line-info" : "line-info-basic",
            expansionLineCount: 20,
            expandUnchanged: folds.all,
            ...(loadDiffFiles !== undefined && { loadDiffFiles }),
            lineDiffType: "word",
            enableLineSelection: true,
            onLineSelected: selection.onSelected,
            onPostRender: (container) => {
              drawRedactedSecrets(container);
              setColored(true);
            },
          }}
          style={FILL}
        />
        {!colored && (
          <PlainCode
            rows={patchPlainRows(patch, loadDiffFiles !== undefined)}
            lastLine={lastLine}
          />
        )}
      </div>
    </CodeFrame>
  );
}
