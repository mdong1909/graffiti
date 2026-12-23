import { PaneHeader } from "@graffiti/shell/PaneHeader.tsx";
import { NO_PANE_LAYOUT } from "@graffiti/shell/paneLayout.ts";
import type { PaneLayout } from "@graffiti/shell/paneLayout.ts";
import { PaneSplit, PaneSummary, usePaneFit } from "@graffiti/shell/PaneSplit.tsx";
import type { PaneSplitHandle, SplitPane } from "@graffiti/shell/PaneSplit.tsx";
import { DiffSize } from "@graffiti/ui/DiffSize";
import { LivePreview } from "@graffiti/ui/LivePreview";
import type { LivePreviewWidth } from "@graffiti/ui/LivePreview";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { OpenInButton } from "@graffiti/ui/OpenInButton";
import { PaneScroll } from "@graffiti/ui/PaneScroll";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { ActionIcon, Anchor, Stack, Text, Tooltip } from "@mantine/core";
import {
  ChatTextIcon,
  FileTextIcon,
  FolderSimpleIcon,
  GitDiffIcon,
  GlobeIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { serviceLook } from "../../app/client/services/serviceLook.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Panes.module.css";

const GitHubIcon = serviceLook("github").icon;

const CHANGED = [
  { dir: "src/", name: "upload.ts", add: 38, del: 9 },
  { dir: "src/", name: "retry.ts", add: 61, del: 0 },
  { dir: "src/", name: "retry.test.ts", add: 84, del: 0 },
  { dir: "src/r2/", name: "client.ts", add: 6, del: 14 },
];

/** Five blocks, green for the share added. */
function Churn({ add, del }: { add: number; del: number }) {
  const added = Math.round((add / (add + del)) * 5);
  return (
    <span className={classes.churn} aria-hidden>
      {[0, 1, 2, 3, 4].map((index) => (
        <span key={index} data-added={index < added || undefined} />
      ))}
    </span>
  );
}

function ChangedFiles() {
  return (
    <>
      {CHANGED.map((file, index) => (
        <div key={file.name} className={classes.fileRow} data-active={index === 0 || undefined}>
          <FileTextIcon size={14} />
          <span className={classes.filePath}>
            <span className={classes.fileDir}>{file.dir}</span>
            {file.name}
          </span>
          <span className={classes.add}>+{file.add}</span>
          <span className={classes.del}>−{file.del}</span>
          <Churn add={file.add} del={file.del} />
        </div>
      ))}
    </>
  );
}

function Terminal() {
  return (
    <pre className={classes.term}>
      <PaneSummary>{TERMINAL_SUMMARY}</PaneSummary>
      <span className={classes.termDim}>~/repos/upload-service on sitamet/r2-retry</span>
      {"\n$ aube run test -- retry\n"}
      <span className={classes.termOk}> ✓ </span>
      {"retries a part after a 503 (4 ms)\n"}
      <span className={classes.termOk}> ✓ </span>
      {"gives up after five tries (2 ms)\n"}
      <span className={classes.termOk}> ✓ </span>
      {"keeps the parts already sent (3 ms)\n\n"}
      <span className={classes.termDim}> Tests 3 passed (3)</span>
      {"\n$ "}
    </pre>
  );
}

const CHANGES_SUMMARY = (
  <>
    <span>4 files</span>
    <DiffSize added={189} removed={23} files={4} />
  </>
);

const TERMINAL_SUMMARY = (
  <>
    <StatusDot color="teal" size={7} /> zsh in upload-service
  </>
);

/** Nothing in the folder yet, so the pane asks to shrink to its header. */
function EmptyFiles() {
  usePaneFit(true);
  return (
    <Text c="dimmed" size="sm" p="md">
      No files yet.
    </Text>
  );
}

const GITHUB_ACTION = (
  <OpenInButton
    iconOnly
    name="GitHub"
    href="https://github.com/example/upload-service/compare"
    mark={<GitHubIcon size={14} />}
  />
);

const PANES: ReadonlyArray<SplitPane> = [
  {
    id: "changes",
    label: "Changes",
    icon: GitDiffIcon,
    summary: CHANGES_SUMMARY,
    actions: GITHUB_ACTION,
    body: () => <ChangedFiles />,
  },
  {
    id: "files",
    label: "Files",
    icon: FolderSimpleIcon,
    body: () => <EmptyFiles />,
  },
  {
    id: "browser",
    label: "Browser",
    icon: GlobeIcon,
    dot: true,
    body: () => (
      <Text c="dimmed" size="sm" p="md">
        Browser would show here.
      </Text>
    ),
  },
  {
    id: "terminal",
    label: "Terminal",
    icon: TerminalWindowIcon,
    body: () => <Terminal />,
  },
];

function SplitDemo() {
  const [layout, setLayout] = useState<PaneLayout>({
    ...NO_PANE_LAYOUT,
    open: ["changes", "terminal"],
  });
  return (
    <div className={classes.frame}>
      <PaneSplit panes={PANES} layout={layout} onLayoutChange={setLayout}>
        <div className={classes.pageBody}>The thread’s transcript and composer sit here.</div>
      </PaneSplit>
    </div>
  );
}

// A browser that has a tab shows through `also`, until it's closed, and a file link in the page
// shows Files through the split's `ref`.
function AlsoDemo() {
  const [layout, setLayout] = useState<PaneLayout>(NO_PANE_LAYOUT);
  const [also, setAlso] = useState<ReadonlyArray<string>>(["browser"]);
  const panes = useRef<PaneSplitHandle>(null);
  return (
    <div className={classes.frame}>
      <PaneSplit
        ref={panes}
        panes={PANES}
        layout={layout}
        onLayoutChange={setLayout}
        also={also}
        onClose={(pane) => setAlso((last) => last.filter((each) => each !== pane))}
      >
        <Stack className={classes.pageBody} gap="xs">
          <span>The thread’s transcript and composer sit here.</span>
          <span>
            Retries live in{" "}
            <Anchor
              component="button"
              ff="monospace"
              fz="sm"
              onClick={() => panes.current?.show("files")}
            >
              src/retry.ts
            </Anchor>
            .
          </span>
        </Stack>
      </PaneSplit>
    </div>
  );
}

const THREADS: ReadonlyArray<{ project: string; titles: ReadonlyArray<string> }> = [
  {
    project: "upload-service",
    titles: ["Retry failed parts", "Keep parts already sent", "Resume after a reload"],
  },
  {
    project: "example-router",
    titles: ["Count failovers per pool", "Show the matched rule", "Sticky sessions drop"],
  },
  {
    project: "status-page",
    titles: ["Group incidents by component", "Subscribe to one region", "History past 90 days"],
  },
];

/** A sidebar's list of threads, longer than the column, scrolling in a PaneScroll. */
function ScrollingList() {
  return (
    <div className={classes.scrollColumn}>
      <PaneScroll className={classes.scrollList}>
        {THREADS.map((group) => (
          <div key={group.project}>
            <div className={classes.scrollGroup}>
              <FolderSimpleIcon size={12} />
              {group.project}
            </div>
            {group.titles.map((title) => (
              <div key={title} className={classes.scrollRow} tabIndex={0}>
                <ChatTextIcon size={16} />
                <span className={classes.filePath}>{title}</span>
              </div>
            ))}
          </div>
        ))}
      </PaneScroll>
    </div>
  );
}

function PreviewDemo({ stopped = false }: { stopped?: boolean }) {
  const [width, setWidth] = useState<LivePreviewWidth>("desktop");
  const [reloads, setReloads] = useState(0);

  return (
    <div style={{ height: 320, display: "flex" }}>
      <LivePreview
        src={null}
        title="Preview"
        address="0f5c2b1e-41000.preview.localhost"
        live={!stopped}
        width={width}
        onWidth={setWidth}
        reloads={reloads}
        onReload={() => setReloads(reloads + 1)}
        openHref={null}
        over={
          stopped ? (
            <Text size="xs">Exited with code 1</Text>
          ) : (
            <Text size="xs" c="dimmed">
              The app’s page
            </Text>
          )
        }
        foot={
          <Text size="xs" c="dimmed">
            Port 41000
          </Text>
        }
      />
    </div>
  );
}

export function Panes() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Panes"
        description="Panes beside a page, each under the same header, opened and closed from a rail at the edge."
      />

      <Entry
        name="PaneSplit"
        from="@graffiti/shell/PaneSplit.tsx"
        wide
        purpose="A page with panes beside it and a rail at the edge. Open panes stack in one column at sizes the user drags and keeps; a pane with nothing to show collapses to its header. A body that knows its own header fact or emptiness reports it with PaneSummary and usePaneFit, like the terminal’s shell and an empty Files. The app keeps the layout (readPaneLayout, withPane, and withoutPane are in @graffiti/shell/paneLayout.ts)."
      >
        <Variant label="Changes and Terminal open; the rail’s buttons open and close panes, and Browser has something new. On a phone, chips across the top put one pane in front of the page">
          <SplitDemo />
        </Variant>
        <Variant label="Browser shown through also, as when it has a tab, and a file link that shows Files. On a phone the page shows first, Browser’s chip has the dot until it’s in front, and the link puts Files in front">
          <AlsoDemo />
        </Variant>
      </Entry>

      <Entry
        name="PaneHeader"
        from="@graffiti/shell/PaneHeader.tsx"
        purpose="The bar over every pane: its icon and name in the text color, a quiet fact, its actions, and Close, so panes read as one family. back shows only on phones, where a pane takes its list’s place."
      >
        <Variant label="Changes, when there are none: one line, and the pane resizes to fit">
          <div className={classes.card}>
            <PaneHeader icon={GitDiffIcon} title="Changes" summary="None yet" onClose={() => {}} />
            <Text size="sm" c="dimmed" p="md">
              Files this thread changes show here.
            </Text>
          </div>
        </Variant>
        <Variant label="A file: its size in the header, comments as an action">
          <div className={classes.card}>
            <PaneHeader
              icon={FileTextIcon}
              title="greet.ts"
              summary={"9 lines"}
              actions={
                <Tooltip label="Comment on lines">
                  <ActionIcon size="sm" variant="subtle" color="gray" aria-label="Comment on lines">
                    <ChatTextIcon size={14} />
                  </ActionIcon>
                </Tooltip>
              }
              onClose={() => {}}
            />
            <pre className={classes.code}>
              {
                "export function greet(name: string): string {\n  return `Hello there, ${name}.`;\n}"
              }
            </pre>
          </div>
        </Variant>
        <Variant label="Terminal: the shell’s name in the summary, no input box">
          <div className={classes.card}>
            <PaneHeader
              icon={TerminalWindowIcon}
              title="Terminal"
              summary={TERMINAL_SUMMARY}
              onClose={() => {}}
            />
            <Terminal />
          </div>
        </Variant>
        <Variant label="Loading: a name not known yet is a bar, inside a Placeholder">
          <div className={classes.card}>
            <Placeholder>
              <PaneHeader icon={ChatTextIcon} title={undefined} />
            </Placeholder>
          </div>
        </Variant>
        <Variant label="Panes share the height by what they hold">
          <Text size="sm" c="dimmed" maw={760} lh={1.55}>
            An empty pane takes its header and one line; a terminal or file takes the rest. Dragging
            a handle sets a size that’s remembered per pane.
          </Text>
        </Variant>
      </Entry>

      <Entry
        name="PaneScroll"
        from="@graffiti/ui/PaneScroll"
        purpose="A fixed pane’s list that scrolls, like a sidebar’s or a split view’s: a thin bar while it scrolls that fades out after, and edges that fade while there’s more that way, so a mouse on macOS doesn’t keep a bar beside it. Scrolling stays the browser’s. It fills the height its parent gives it; the page’s own scroller, and content that fills a height of its own (a terminal, an iframe), stay plain."
        insteadOf="Mantine’s ScrollArea, which lint allows only here, or overflow: auto on a sidebar’s list"
      >
        <Variant label="A sidebar’s threads, longer than the column: scroll it to see the bar and the edges fade">
          <ScrollingList />
        </Variant>
      </Entry>

      <Entry
        name="LivePreview"
        from="@graffiti/ui/LivePreview"
        purpose="A web app shown live in a pane: reload, its host and whether it’s live, desktop or phone width, and Open in new tab, then the page in a sandboxed frame and a foot for where it runs. A stopped server draws over the frame."
      >
        <Variant label="Live, with the page’s width switchable (Graffiti’s pages frame nothing, so a stand-in draws the page)">
          <PreviewDemo />
        </Variant>
        <Variant label="Its server stopped">
          <PreviewDemo stopped />
        </Variant>
      </Entry>

      <Entry
        name="PanelRail"
        from="@graffiti/shell/PanelRail.tsx"
        purpose="A button per pane down the page’s edge: tinted when its pane is open, with a dot when a closed pane has something new. PaneSplit draws one."
      />
    </Stack>
  );
}
