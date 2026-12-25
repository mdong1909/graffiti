import type { AgentLook } from "@graffiti/shared/agentLook.ts";
import { DrawClosedSteps } from "@graffiti/ui/closedSteps";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { DiffSize } from "@graffiti/ui/DiffSize";
import { Elapsed } from "@graffiti/ui/Elapsed";
import { AgentLine } from "@graffiti/ui/people/AgentLine";
import { usePermalink } from "@graffiti/ui/permalink";
import { ScreenshotTile } from "@graffiti/ui/ScreenshotTile";
import type { ScreenshotDevice, ScreenshotScheme } from "@graffiti/ui/ScreenshotTile";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { StepGroup } from "@graffiti/ui/StepGroup";
import { StepMark } from "@graffiti/ui/StepMark";
import { StepRow } from "@graffiti/ui/StepRow";
import { ActionIcon, Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  BrainIcon,
  ClipboardTextIcon,
  FileTextIcon,
  GitCommitIcon,
  GlobeIcon,
  HammerIcon,
  MagnifyingGlassIcon,
  NoteIcon,
  PencilSimpleIcon,
  PlugsIcon,
  ScrollIcon,
  StopIcon,
  TerminalIcon,
  TreeStructureIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { ComponentProps } from "react";
import { useState } from "react";
import { siClaude } from "simple-icons";

import { serviceLook } from "../../app/client/services/serviceLook.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Steps.module.css";

const GitHubIcon = serviceLook("github").icon;

const CLAUDE: AgentLook = { icon: simpleIcon(siClaude), color: "orange", label: "Claude" };

/** A step with a permalink: right-click for Copy link; opening its link opens it, scrolls to it and lights it. */
function LinkedStep({ id, ...step }: ComponentProps<typeof StepRow> & { id: string }) {
  return <StepRow {...step} permalink={usePermalink(id)} menuLabel="Step" />;
}

/** Each kind of step's color, so a run reads down the column by kind. */
const KIND = {
  shell: "violet",
  read: "blue",
  search: "cyan",
  edit: "orange",
  web: "teal",
  think: "pink",
  agent: "indigo",
  setup: "gray",
} as const;

/** Words a person pasted, and notes a harness wrote, for rows of words. */
const PASTED = [
  "The upload stops at 4 MB on the office network.",
  "It finishes from a phone, so the proxy may be cutting it off.",
];
const NOTES = [
  "The file src/upload.ts changed since it was read. Read it again before editing it.",
  "The task list hasn’t been updated recently. Ignore this if it isn’t relevant to the work.",
];

/** A drawn page standing in for a screenshot: a header, a heading, and two cards. */
function drawnPage(device: ScreenshotDevice, scheme: ScreenshotScheme): string {
  const [w, h] = device === "phone" ? [390, 844] : [1440, 900];
  const [page, ink, card] =
    scheme === "dark" ? ["#16181d", "#e6e8ec", "#23262d"] : ["#ffffff", "#1d2026", "#f1f3f5"];
  const pad = device === "phone" ? 20 : 64;
  const cardWidth = device === "phone" ? w - 2 * pad : (w - 3 * pad) / 2;
  const second = device === "phone" ? `x="${pad}" y="420"` : `x="${2 * pad + cardWidth}" y="220"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${page}"/><rect width="${w}" height="56" fill="${card}"/><rect x="${pad}" y="120" width="${w / 3}" height="28" rx="6" fill="${ink}"/><rect x="${pad}" y="220" width="${cardWidth}" height="180" rx="14" fill="${card}"/><rect ${second} width="${cardWidth}" height="180" rx="14" fill="${card}"/></svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const SHOTS = [
  { device: "desktop", scheme: "light", width: 1440 },
  { device: "desktop", scheme: "dark", width: 1440 },
  { device: "phone", scheme: "light", width: 390 },
  { device: "phone", scheme: "dark", width: 390 },
] as const;

export function Steps() {
  const [startedAt] = useState(() => Date.now());

  return (
    <Stack gap={48}>
      <SectionHeader
        title="Steps"
        description="What an agent did between messages: one line per step, framed in a group that folds a finished turn to one row."
      />

      <Entry
        name="StepRow"
        from="@graffiti/ui/StepRow"
        purpose="One step on one line: its kind’s mark, its name, a monospace summary, and one status at the end, so problems are found down one edge. It opens in place to what it did, never in a modal."
      >
        <Variant label="Linked">
          <StepGroup>
            <LinkedStep
              id="step-demo"
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run test"
              status="done"
              took="3.8s"
            >
              <Text size="sm" ff="monospace">
                182 passed
              </Text>
            </LinkedStep>
          </StepGroup>
        </Variant>
        <Variant label="words, whose preview gives way to them once it’s open: with a name, and in a group that names them all">
          <Stack gap="xs">
            <StepGroup>
              <StepRow
                icon={ClipboardTextIcon}
                color="lime"
                name="Pasted text"
                preview={PASTED[0]}
                status="done"
                note="2 lines"
              >
                <Text size="sm">{PASTED.join(" ")}</Text>
              </StepRow>
            </StepGroup>
            <StepGroup title="Added by the harness">
              {NOTES.map((words) => (
                <StepRow key={words} icon={NoteIcon} color="gray" preview={words} status="done">
                  <Text size="sm">{words}</Text>
                </StepRow>
              ))}
            </StepGroup>
          </Stack>
        </Variant>
        <Variant label="another agent’s work: by, an AgentLine">
          <StepGroup>
            <StepRow
              icon={HammerIcon}
              color="indigo"
              name="Worker"
              by={<AgentLine name="Opus 5.5" look={CLAUDE} />}
              summary="Retry failed uploads"
              status="done"
              took="9m"
            />
          </StepGroup>
        </Variant>
        <Variant label="every status, an MCP tool, and a diff">
          <StepGroup>
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run build"
              status="running"
              took={<Elapsed since={startedAt} />}
            />
            <StepRow
              icon={FileTextIcon}
              color={KIND.read}
              name="Read"
              summary="src/upload.ts"
              status="done"
              took="0.1s"
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run test"
              status="failed"
              took="4.1s"
              note={<span className={classes.bad}>exit 1</span>}
            />
            <StepRow
              icon={PencilSimpleIcon}
              color={KIND.edit}
              name="Edit"
              summary="wrangler.jsonc"
              status="waiting"
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="rm -rf node_modules"
              status="denied"
            />
            <StepRow
              icon={GlobeIcon}
              color={KIND.web}
              name="Fetch"
              summary="https://developers.cloudflare.com/r2/"
              status="timedOut"
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run dev"
              status="background"
              took="6m"
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run test --watch"
              status="unfinished"
            />
            <StepRow
              icon={TreeStructureIcon}
              color={KIND.agent}
              name="Agent"
              summary="Read every caller of the retry helper"
              status="stopped"
            />
            <StepRow
              icon={GitHubIcon}
              color={KIND.web}
              name="Create pull request"
              from="github"
              summary="Retry uploads when R2 returns 503"
              status="done"
              took="1.2s"
            />
            <StepRow
              icon={PencilSimpleIcon}
              color={KIND.edit}
              name="Edit"
              summary="src/retry.ts"
              status="done"
              note={<DiffSize added={61} removed={3} files={1} />}
            />
          </StepGroup>
        </Variant>
      </Entry>

      <Entry
        name="StepGroup"
        from="@graffiti/ui/StepGroup"
        purpose="A frame around a run of steps between messages: how long the turn worked, folding to that one line, with what has come of it. Setup (instructions, commands, rules, tools, MCP servers) is one folded group at the top of a thread. Without a title it’s just the frame, for one row on its own."
      >
        <Variant label="a run where every step can be linked to">
          <StepGroup>
            <LinkedStep
              id="step-demo-read"
              icon={FileTextIcon}
              color={KIND.read}
              name="Read"
              summary="src/upload.ts"
              status="done"
              took="0.1s"
            />
            <LinkedStep
              id="step-demo-edit"
              icon={PencilSimpleIcon}
              color={KIND.edit}
              name="Edit"
              summary="src/retry.ts"
              status="done"
              note={<DiffSize added={61} removed={3} files={1} />}
            />
            <LinkedStep
              id="step-demo-build"
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run build"
              status="done"
              took="3m 31s"
            >
              <pre className={classes.code}>{"$ aube run build\n  ✓ built in 3m 31s"}</pre>
            </LinkedStep>
            <LinkedStep
              id="step-demo-search"
              icon={MagnifyingGlassIcon}
              color={KIND.search}
              name="Search"
              summary={'"putPart" in src/'}
              status="done"
              took="0.2s"
            />
          </StepGroup>
        </Variant>
        <Variant label="on a page of hundreds, drawing what it holds only once it opens">
          <DrawClosedSteps value={false}>
            <StepGroup open={false} icon={SHARED_CONCEPTS.duration.icon} title="Worked for 3m 40s">
              <StepRow
                icon={TerminalIcon}
                color={KIND.shell}
                name="Shell"
                summary="aube run build"
                status="done"
                took="3m 31s"
              >
                <pre className={classes.code}>{"$ aube run build\n  ✓ built in 3m 31s"}</pre>
              </StepRow>
            </StepGroup>
          </DrawClosedSteps>
        </Variant>
        <Variant label="setup, folded at the top of a thread">
          <StepGroup
            open={false}
            title="Set up with AGENTS.md, 14 commands, 12 rules, and 31 tools"
            tally={[{ icon: PlugsIcon, count: 2, label: "2 MCP servers ready" }]}
          >
            <StepRow
              icon={ScrollIcon}
              color={KIND.setup}
              name="Instructions"
              summary="AGENTS.md"
              status="done"
            />
            <StepRow
              icon={PlugsIcon}
              color={KIND.setup}
              name="MCP servers"
              summary="bastion, bastion_browser"
              status="done"
            />
          </StepGroup>
        </Variant>
        <Variant label="turns that are over: one that changed files and committed them, and one that failed">
          <Stack gap="xs">
            <StepGroup
              open={false}
              icon={SHARED_CONCEPTS.duration.icon}
              title="Worked for 14m 12s"
              facts={[
                {
                  key: "files",
                  icon: PencilSimpleIcon,
                  color: KIND.edit,
                  words: (
                    <>
                      3 files <DiffSize added={1204} removed={87} />
                    </>
                  ),
                },
                { key: "commits", icon: GitCommitIcon, words: "2 commits" },
              ]}
            >
              <StepRow
                icon={TerminalIcon}
                color={KIND.shell}
                name="Shell"
                summary="git commit"
                status="done"
                took="0.2s"
              />
            </StepGroup>
            <StepGroup open={false} icon={XCircleIcon} title="Failed after 8m 3s" failed>
              <StepRow
                icon={TerminalIcon}
                color={KIND.shell}
                name="Shell"
                summary="aube run lint"
                status="done"
                took="9s"
              />
            </StepGroup>
          </Stack>
        </Variant>
        <Variant label="a turn at work, with a failure opened to its output">
          <StepGroup
            icon={SHARED_CONCEPTS.duration.icon}
            title="Working for 1m 12s"
            facts={[
              {
                key: "files",
                icon: PencilSimpleIcon,
                color: KIND.edit,
                words: (
                  <>
                    1 file <DiffSize added={62} removed={1} />
                  </>
                ),
              },
            ]}
          >
            <StepRow
              icon={MagnifyingGlassIcon}
              color={KIND.search}
              name="Search"
              summary={'"putPart" in src/'}
              status="done"
              took="0.2s"
            />
            <StepRow
              icon={FileTextIcon}
              color={KIND.read}
              name="Read"
              summary="src/upload.ts, src/r2/client.ts, src/r2/errors.ts"
              status="done"
              took="0.1s"
            />
            <StepRow
              icon={PencilSimpleIcon}
              color={KIND.edit}
              name="Edit"
              summary="src/retry.ts"
              status="done"
              note={<span className={classes.add}>+61</span>}
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run test -- retry"
              status="failed"
              took="4.1s"
              note={<span className={classes.bad}>exit 1</span>}
              open
            >
              <pre className={classes.code}>
                <span className={classes.dim}>$ aube run test -- retry{"\n"}</span>
                {" ✓ retries a part after a 503\n"}
                <span className={classes.bad}>
                  {" ✗ gives up after five tries\n   Expected 5 attempts, got 6\n"}
                </span>
              </pre>
            </StepRow>
            <StepRow
              icon={PencilSimpleIcon}
              color={KIND.edit}
              name="Edit"
              summary="src/retry.ts"
              status="done"
              note={
                <>
                  <span className={classes.add}>+1</span> <span className={classes.del}>−1</span>
                </>
              }
            />
          </StepGroup>
        </Variant>
        <Variant label="a coordinator’s turn: a worker it started, linking to its thread">
          <StepGroup icon={SHARED_CONCEPTS.duration.icon} title="Working for 24s">
            <StepRow icon={BrainIcon} color={KIND.think} name="Thought" status="done" took="4s">
              <Text size="sm" c="dimmed">
                Every caller goes through uploadParts, so one check there covers them.
              </Text>
            </StepRow>
            <StepRow
              icon={TreeStructureIcon}
              color={KIND.agent}
              name="Worker"
              summary="Check every caller of putPart handles RetryExhausted"
              status="running"
              took="18s"
              note={
                <Tooltip label="Open the worker’s thread">
                  <ActionIcon
                    size="xs"
                    variant="subtle"
                    color="gray"
                    aria-label="Open the worker’s thread"
                  >
                    <ArrowSquareOutIcon size={12} />
                  </ActionIcon>
                </Tooltip>
              }
              action={
                <Button
                  size="compact-xs"
                  variant="default"
                  leftSection={<StopIcon size={10} weight="fill" />}
                >
                  Stop
                </Button>
              }
            />
            <StepRow
              icon={TerminalIcon}
              color={KIND.shell}
              name="Shell"
              summary="aube run test:integration -- --filter uploads"
              status="running"
              took="24s"
              action={
                <Button size="compact-xs" variant="default">
                  Background
                </Button>
              }
            >
              <pre className={classes.code}>
                {"$ aube run test:integration -- --filter uploads\n  ✓ retries a part after a 503"}
              </pre>
            </StepRow>
          </StepGroup>
        </Variant>
      </Entry>

      <Entry
        name="ScreenshotTile"
        from="@graffiti/ui/ScreenshotTile"
        purpose="A screenshot an agent took, cropped from the top, with its device, width, and scheme as marks. Lay a set out in a Group aligned to the end; sm sits under a step, lg on a page of its own. With href it opens the full picture in a new tab; add onOpen to show it on the page."
      >
        <Variant label="a set, small">
          <Group gap={8} align="flex-end">
            {SHOTS.map((shot) => (
              <ScreenshotTile
                key={`${shot.device}-${shot.scheme}`}
                src={drawnPage(shot.device, shot.scheme)}
                {...shot}
              />
            ))}
          </Group>
        </Variant>
        <Variant label="large">
          <Group gap="md" align="flex-end">
            {SHOTS.flatMap((shot) =>
              shot.scheme === "dark"
                ? [
                    <ScreenshotTile
                      key={shot.device}
                      src={drawnPage(shot.device, shot.scheme)}
                      size="lg"
                      {...shot}
                    />,
                  ]
                : [],
            )}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="StepMark"
        from="@graffiti/ui/StepMark"
        purpose="A step’s kind as a small tinted squircle, which StepRow leads with. Give each kind its own color, the same one its RequestCard uses."
      >
        <div style={{ display: "flex", gap: 8 }}>
          <StepMark icon={TerminalIcon} color={KIND.shell} />
          <StepMark icon={FileTextIcon} color={KIND.read} />
          <StepMark icon={MagnifyingGlassIcon} color={KIND.search} />
          <StepMark icon={PencilSimpleIcon} color={KIND.edit} />
          <StepMark icon={GlobeIcon} color={KIND.web} />
          <StepMark icon={TreeStructureIcon} color={KIND.agent} />
          <StepMark icon={ScrollIcon} color={KIND.setup} />
        </div>
      </Entry>
    </Stack>
  );
}
