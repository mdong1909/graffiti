import { useFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { GraffitiMark } from "@graffiti/ui/GraffitiMark";
import { ListRow } from "@graffiti/ui/ListRow";
import { FateLoading } from "@graffiti/ui/loading/FateLoading";
import { Pending } from "@graffiti/ui/loading/Pending";
import { Placeholder, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { PromptSuspense } from "@graffiti/ui/loading/PromptSuspense";
import {
  SkeletonAvatar,
  SkeletonBlock,
  SkeletonLine,
  SkeletonLines,
  SkeletonListRows,
  SkeletonRows,
} from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import {
  Avatar,
  Button,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Text,
} from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  FileTextIcon,
  NewspaperIcon,
  PaperPlaneTiltIcon,
  PauseIcon,
  PlayIcon,
} from "@phosphor-icons/react";
import { use, useRef, useState } from "react";
import type { ReactNode } from "react";

import { app } from "../../app/client/app.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** A promise that never settles, so a boundary waiting on it stays on its fallback. */
const never = new Promise<never>(() => {});

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

type Phase = "loaded" | "loading" | "held";

/**
 * A pretend load a demo can replay or hold. `promise` is what a child suspends on while it's
 * loading; `run` changes each time, as the key that starts a boundary over.
 */
function useStage() {
  const [stage, setStage] = useState<{
    phase: Phase;
    run: number;
    promise: Promise<void> | null;
  }>({ phase: "loaded", run: 0, promise: null });
  const replay = (ms: number) => {
    const run = stage.run + 1;
    const promise = pause(ms);
    setStage({ phase: "loading", run, promise });
    void promise.then(() =>
      setStage((current) => (current.run === run ? { ...current, phase: "loaded" } : current)),
    );
  };
  const toggleHold = () =>
    setStage((current) =>
      current.phase === "held"
        ? { phase: "loaded", run: current.run + 1, promise: null }
        : { phase: "held", run: current.run + 1, promise: never },
    );
  return { ...stage, replay, toggleHold };
}

type Stage = ReturnType<typeof useStage>;

/** Shows `children` once the stage's load is over, suspending until then. */
function Arrive({ stage, children }: { stage: Stage; children: ReactNode }) {
  if (stage.promise && stage.phase !== "loaded") {
    use(stage.promise);
  }
  return children;
}

/** One state of a demo, as a labeled cell: Replay and Hold, and the demo under them. */
function Replayable({
  label,
  stage,
  replays,
  children,
}: {
  label: string;
  stage: Stage;
  /** How long each replay button's load takes, by its label. */
  replays: ReadonlyArray<{ label: string; ms: number }>;
  children: ReactNode;
}) {
  const held = stage.phase === "held";
  return (
    <Variant label={label}>
      <Group gap={6}>
        {replays.map((replay) => (
          <Button
            key={replay.label}
            size="compact-sm"
            variant="default"
            leftSection={<ArrowCounterClockwiseIcon size={12} />}
            onClick={() => stage.replay(replay.ms)}
          >
            {replay.label}
          </Button>
        ))}
        <Button
          size="compact-sm"
          variant={held ? "light" : "default"}
          leftSection={held ? <PlayIcon size={12} /> : <PauseIcon size={12} />}
          onClick={stage.toggleHold}
          aria-pressed={held}
        >
          {held ? "Release" : "Hold"}
        </Button>
      </Group>
      {children}
    </Variant>
  );
}

function PersonRow({ children }: { children: ReactNode }) {
  return (
    <Group gap="sm" wrap="nowrap" maw={360}>
      <Avatar name="Namey McFakerson" color="initials" />
      <Stack gap={4} flex={1}>
        <Text size="sm" fw={500}>
          Namey McFakerson
        </Text>
        {children}
      </Stack>
    </Group>
  );
}

/** What the example profile's body knows: everything once loaded, only the name before. */
type ExampleProfile = {
  name: string;
  title?: string;
  relationship?: string | null;
  members?: number;
  pages?: ReadonlyArray<{ title: string; space: string; at: number }>;
};

const NOW = Date.UTC(2026, 11, 14, 12);

const EXAMPLE_PROFILE: Required<ExampleProfile> = {
  name: "Namey McFakerson",
  title: "Staff Engineer",
  relationship: "On your team",
  members: 9,
  pages: [
    { title: "Example rollout runbook", space: "Example space", at: NOW - 2 * 3_600_000 },
    { title: "Snapshot format v3", space: "Example space", at: NOW - 26 * 3_600_000 },
  ],
};

/**
 * A page body as every page writes one: it takes its data with each field `undefined` until
 * it's known, and draws the same whether it's loaded or a placeholder. Its list passes the
 * count it usually shows, so the placeholder is as tall as the page.
 */
function ExampleProfileBody({ profile }: { profile: ExampleProfile }) {
  return (
    <Stack gap="lg" maw={420}>
      <Group gap="sm" wrap="nowrap">
        <Avatar name={profile.name} color="initials" size={40} />
        <Stack gap={2} miw={0} flex={1}>
          <Text fw={600}>{profile.name}</Text>
          <Group gap={6}>
            <Text size="sm" c="dimmed">
              <PlaceholderText width={110}>{profile.title}</PlaceholderText>
            </Text>
            {profile.relationship !== null && <Badge size="xs">{profile.relationship}</Badge>}
          </Group>
        </Stack>
      </Group>
      <Group gap="xs">
        <Button size="xs" variant="light">
          Message
        </Button>
      </Group>
      <Section title="Team" count={profile.members}>
        <Text size="sm" c="dimmed">
          <PlaceholderText width={140}>
            {profile.members === undefined ? undefined : `${profile.members} people`}
          </PlaceholderText>
        </Text>
      </Section>
      <Section title="Wiki">
        <RowList bordered placeholder={{ rows: 2, time: true }}>
          {profile.pages?.map((page) => (
            <ListRow
              key={page.title}
              mark={<Mark color="cyan" icon={FileTextIcon} />}
              title={page.title}
              summary={page.space}
              time={<RelativeTime at={page.at} />}
            />
          ))}
        </RowList>
      </Section>
    </Stack>
  );
}

function PlaceholderDemo() {
  const [shown, setShown] = useState<"loading" | "loaded">("loading");
  const body =
    shown === "loaded" ? (
      <ExampleProfileBody profile={EXAMPLE_PROFILE} />
    ) : (
      // The name came from the list it was opened from, so it draws for real.
      <Placeholder page>
        <ExampleProfileBody profile={{ name: EXAMPLE_PROFILE.name }} />
      </Placeholder>
    );
  return (
    <Variant label="The same body, loading and loaded">
      <SegmentedControl
        size="xs"
        w="fit-content"
        value={shown}
        onChange={(value) => setShown(value === "loaded" ? "loaded" : "loading")}
        data={[
          { value: "loading", label: "Loading" },
          { value: "loaded", label: "Loaded" },
        ]}
      />
      {body}
    </Variant>
  );
}

function PageProgressDemo() {
  const stage = useStage();
  const busy = stage.phase !== "loaded";
  return (
    <Replayable
      label="The header while a page loads"
      stage={stage}
      replays={[{ label: "Navigate", ms: 2400 }]}
    >
      {/* The real header, isolated so its stacking stays inside the demo. */}
      <div
        style={{
          isolation: "isolate",
          overflow: "hidden",
          border: "1px solid var(--mantine-color-default-border)",
          borderRadius: "var(--mantine-radius-md)",
        }}
      >
        <AppHeader loading={busy} app={app} brand={<GraffitiMark />} />
        <Stack gap={6} p="md" aria-busy={busy || undefined}>
          <Text size="sm" fw={500}>
            Example wiki page
          </Text>
          <Text size="sm" c="dimmed">
            The page being left stays in place while the next one loads.
          </Text>
        </Stack>
      </div>
    </Replayable>
  );
}

function PendingDemo() {
  const stage = useStage();
  return (
    <Replayable
      label="A preview, then a note on a long wait"
      stage={stage}
      replays={[
        { label: "Quick load", ms: 600 },
        { label: "Slow load", ms: 4000 },
      ]}
    >
      <Pending
        key={stage.run}
        // Client only, so a server render never waits on a demo's promise.
        clientOnly
        label="the example profile"
        fallback={
          <PersonRow>
            <SkeletonLine width="60%" />
          </PersonRow>
        }
      >
        <Arrive stage={stage}>
          <PersonRow>
            <Text size="xs" c="dimmed">
              Staff engineer
            </Text>
          </PersonRow>
        </Arrive>
      </Pending>
    </Replayable>
  );
}

const DEMO_PEOPLE = ["Namey McFakerson", "Example Person", "Testy Placeholder"];

function PromptSuspenseDemo() {
  const [visit, setVisit] = useState(() => ({ id: 0, arrival: pause(400) }));

  return (
    <Stack gap="sm" align="flex-start">
      <PromptSuspense key={visit.id} fallback={<SkeletonLines lines={1} />}>
        <Arrived arrival={visit.arrival} />
      </PromptSuspense>
      <Button
        variant="default"
        size="xs"
        onClick={() => setVisit(({ id }) => ({ id: id + 1, arrival: pause(100) }))}
      >
        Load again in 100 ms
      </Button>
    </Stack>
  );
}

function Arrived({ arrival }: { arrival: Promise<unknown> }) {
  use(arrival);
  return <Text size="sm">The history, as soon as it’s here</Text>;
}

function RowsDemo() {
  const stage = useStage();
  return (
    <Replayable
      label="Rows of people and a list"
      stage={stage}
      replays={[{ label: "Slow load", ms: 2000 }]}
    >
      <Pending
        key={stage.run}
        clientOnly
        detail="none"
        fallback={
          <Stack gap="lg">
            <SkeletonRows count={3} />
            <Paper withBorder radius="md">
              <SkeletonListRows count={2}>
                <ListRow summary="View all" />
              </SkeletonListRows>
            </Paper>
          </Stack>
        }
      >
        <Arrive stage={stage}>
          <Stack gap="lg">
            <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="md" verticalSpacing="md">
              {DEMO_PEOPLE.map((name) => (
                <Group key={name} gap="sm" wrap="nowrap">
                  <Avatar name={name} color="initials" size={36} />
                  <div>
                    <Text size="sm" fw={500}>
                      {name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      Example title
                    </Text>
                  </div>
                </Group>
              ))}
            </SimpleGrid>
            <Paper withBorder radius="md">
              <RowList>
                {["Example story", "Another example story"].map((title) => (
                  <ListRow
                    key={title}
                    mark={
                      <Mark color="orange">
                        <NewspaperIcon size={16} />
                      </Mark>
                    }
                    title={title}
                    summary="Example source"
                  />
                ))}
                <ListRow summary="View all" />
              </RowList>
            </Paper>
          </Stack>
        </Arrive>
      </Pending>
    </Replayable>
  );
}

function SkeletonsDemo() {
  const stage = useStage();
  return (
    <Replayable
      label="Lines, an avatar, and a card"
      stage={stage}
      replays={[
        { label: "Instant load", ms: 100 },
        { label: "Slow load", ms: 2000 },
      ]}
    >
      <Pending
        key={stage.run}
        clientOnly
        detail="none"
        fallback={
          <Group align="flex-start" grow>
            <Stack gap="md">
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <SkeletonAvatar size={32} />
                <Stack gap={10} flex={1} pt={4}>
                  <SkeletonLine width={120} />
                  <SkeletonLine width="80%" />
                </Stack>
              </Group>
              <SkeletonLines lines={3} />
            </Stack>
            <SkeletonBlock height={96}>
              <SkeletonLines lines={2} />
            </SkeletonBlock>
          </Group>
        }
      >
        <Arrive stage={stage}>
          <Group align="flex-start" grow>
            <Stack gap="md">
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <Avatar name="Namey McFakerson" color="initials" size={32} />
                <div>
                  <Text size="sm" fw={600}>
                    Namey McFakerson
                  </Text>
                  <Text size="sm">Wrote a short post.</Text>
                </div>
              </Group>
              <Text size="sm">
                An example paragraph that took a moment to load. Its lines sit where the skeleton’s
                did, so nothing moves when it arrives.
              </Text>
            </Stack>
            <SkeletonBlock height={96}>
              <Text size="sm" fw={500}>
                Example card
              </Text>
              <Text size="sm" c="dimmed">
                Same footprint as its placeholder.
              </Text>
            </SkeletonBlock>
          </Group>
        </Arrive>
      </Pending>
    </Replayable>
  );
}

function FateLoadingDemo() {
  const stage = useStage();
  return (
    <Replayable label="Nothing to draw yet" stage={stage} replays={[{ label: "Load", ms: 5000 }]}>
      <Pending
        key={stage.run}
        clientOnly
        detail="none"
        fallback={<FateLoading label="Loading example messages" />}
      >
        <Arrive stage={stage}>
          <Stack gap={6} p="md" mih={120} justify="center">
            <Text size="sm">
              <b>Namey McFakerson</b> Example message
            </Text>
            <Text size="sm">
              <b>Fakey McNamerson</b> Another example message
            </Text>
          </Stack>
        </Arrive>
      </Pending>
    </Replayable>
  );
}

function LoadingButtonDemo() {
  const send = usePendingAction(async () => {
    await pause(2000);
  });
  return (
    <Variant label="Press it">
      <LoadingButton
        size="xs"
        leftSection={<PaperPlaneTiltIcon size={14} />}
        loading={send.pending}
        loadingLabel="Sending…"
        onClick={() => send.run()}
      >
        Send invites
      </LoadingButton>
    </Variant>
  );
}

function ActionDemo() {
  const [hold, setHold] = useState(false);
  const release = useRef<(() => void) | null>(null);
  // In an app the action is fate's own, such as `fate.actions.news.addLink.with(NewsRowView)`.
  const save = useFateAction(
    async (_previous: null, { fail }: { fail: boolean }) => {
      await (hold
        ? new Promise<void>((resolve) => {
            release.current = resolve;
          })
        : pause(1200));
      return fail ? { error: new Error("") } : { result: null };
    },
    { failure: "Couldn’t save. Try again." },
  );
  const toggleHold = (next: boolean) => {
    setHold(next);
    if (!next) {
      release.current?.();
      release.current = null;
    }
  };

  return (
    <Variant label="Saving, and saving that fails">
      <Switch
        size="xs"
        label="Hold while pending"
        checked={hold}
        onChange={(event) => toggleHold(event.currentTarget.checked)}
      />
      <Group gap="xs">
        <LoadingButton
          size="xs"
          loading={save.pending}
          loadingLabel="Saving…"
          onClick={() => save.run({ fail: false })}
        >
          Save
        </LoadingButton>
        <Button
          size="xs"
          variant="default"
          disabled={save.pending}
          onClick={() => save.run({ fail: true })}
        >
          Save and fail
        </Button>
      </Group>
      <ControlNote>{save.error}</ControlNote>
    </Variant>
  );
}

export function Loading() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Loading"
        description="What’s cached comes first, and placeholders only for what isn’t. Never a blank page. Replay each one, or hold it to look closer."
        entries={[
          "Placeholder",
          "Pending",
          "Skeletons",
          "FateLoading",
          "useFateAction",
          "usePageBusy",
          "Loader",
        ]}
      />

      <Entry
        name="Placeholder"
        from="@graffiti/ui/loading/Placeholder"
        imports={`import { Placeholder, PlaceholderText, usePlaceholder } from "@graffiti/ui/loading/Placeholder"`}
        purpose="A page’s loading state is the page itself, drawn inside Placeholder. Give its body undefined for anything not known yet: each data component draws its own placeholder at its real size, while headings, buttons (disabled), and what fate has cached draw for real, so nothing moves when the data arrives."
        props={[
          [
            "page",
            "a whole page’s placeholder, FatePage’s preview: disables its buttons and inputs",
          ],
          ["PlaceholderText width", "text that’s data: a bar at its line height until it’s known"],
          ["RowList placeholder", "the rows it usually shows, drawn while it has none"],
          ["Section count", "count={data?.count}: a short bar until it’s known"],
          ["Badge, Mark, RelativeTime", "undefined data draws a gray shape or bar of their size"],
          ["usePlaceholder()", "for a component of your own that draws a placeholder form"],
        ]}
        insteadOf="a hand-drawn preview or skeleton of the page"
        wide
      >
        <PlaceholderDemo />
      </Entry>

      <Entry
        name="Pending"
        from="@graffiti/ui/loading/Pending"
        purpose="The Suspense boundary. Its fallback is a Placeholder: the section itself with what’s cached, and placeholders for the rest. A long wait shows one note at the bottom of the window, out of the page’s flow, saying what the page’s own requests are fetching and for how long."
        props={[
          ["fallback", "a preview from cached views, then skeletons"],
          ["clientOnly", "keeps a slow section out of the server render"],
          ["label", "what’s loading, for the long-wait note"],
          ["detail", "none, to keep a small part of the page out of the note"],
        ]}
        insteadOf="a bare Suspense, or a useMounted check"
      >
        <PendingDemo />
      </Entry>

      <Entry
        name="PromptSuspense"
        from="@graffiti/ui/loading/PromptSuspense"
        purpose="A Suspense that shows its content the moment it’s ready. React keeps a plain one’s fallback up for at least 300ms, which most of our requests don’t need."
        props={[
          ["fallback", "what to show meanwhile"],
          ["patience", "a promise: until it settles, a navigation keeps the page before on screen"],
        ]}
        insteadOf="a bare Suspense around something fetched on a click"
      >
        <PromptSuspenseDemo />
      </Entry>

      <Entry
        name="Skeletons"
        from="packages/ui/src/loading/Skeletons.tsx"
        imports={`import { SkeletonLine, SkeletonLines, SkeletonAvatar, SkeletonBlock, SkeletonRows, SkeletonListRows, SkeletonChart } from "@graffiti/ui/loading/Skeletons"`}
        purpose="The primitives shared components draw their placeholders from. Pages and tools don’t import them: they render their components with undefined inside a Placeholder, and a repo check fails on an import outside packages/. They share a corner and wait 150ms before showing, so a quick load never flashes. SkeletonChart is a chart’s empty grid, which TimeChart draws while it loads."
        props={[
          ["SkeletonLines lines", "how many lines of text"],
          ["SkeletonRows count, columns", "people or teams, in PersonGrid’s columns"],
          ["SkeletonListRows count", "ListRows in a RowList; known rows go in its children"],
        ]}
        insteadOf="Mantine’s Skeleton, or a spinner where content goes"
        wide
      >
        <SkeletonsDemo />
        <RowsDemo />
      </Entry>

      <Entry
        name="FateLoading"
        from="@graffiti/ui/loading/FateLoading"
        purpose="A whole area with no shape to draw yet, like a chat’s messages: what’s loading, a bar that fills over the usual wait, and how long it’s been."
        props={[["label", "what’s loading"]]}
      >
        <FateLoadingDemo />
      </Entry>

      <Entry
        name="useFateAction"
        from="@graffiti/client/fate/useFateAction.ts"
        purpose="A write through fate. Pass pending as the LoadingButton’s loading, and the error to a ControlNote under the button’s row. run is ignored while it’s already running. For anything else that waits, usePendingAction gives the same."
        props={[
          ["run", "sends the write, with its input and what shows at once"],
          ["pending", "the LoadingButton’s loading"],
          ["running", "what the write in progress was given, for one row of many"],
          ["error", "for a ControlNote"],
        ]}
        insteadOf="a useState busy flag"
      >
        <ActionDemo />
      </Entry>

      <Entry
        name="LoadingButton"
        from="@graffiti/ui/LoadingButton"
        purpose="A button for an action that takes a moment. Once it’s run for 300ms, the tree takes its icon’s place and loadingLabel its words, so a quick action never flashes either."
        props={[
          ["loading", "it’s running, so it takes no clicks"],
          ["loadingLabel", "the label’s verb with an ellipsis: Sending…"],
        ]}
        insteadOf="a Button with loading"
      >
        <LoadingButtonDemo />
      </Entry>

      <Entry
        name="usePageBusy"
        from="@graffiti/client/loading/usePageBusy.ts"
        purpose="One signal for page progress: a navigation on its way, or a page drawn from the cache still fetching the latest. The header’s sweep, the busy logo, and main’s aria-busy follow it, and the sweep waits 250ms so a quick page never flickers."
        insteadOf="a progress bar of the page’s own"
        wide
      >
        <PageProgressDemo />
      </Entry>

      <Entry
        name="Loader"
        from="@mantine/core"
        purpose="Graffiti’s mark with its tree swaying, for a single row waiting on something outside the page. Below 24px it’s a bolder drawing, all in the color it’s given. Anything that loads content uses Pending instead, and a button uses its own loading."
        props={[
          ["size", "14, 16, or sm"],
          ["aria-label", "what it’s waiting on"],
        ]}
        insteadOf="a spinner of its own"
      >
        <Variant label="At every size">
          <Group gap="md">
            {[12, 14, 16, 22, 36].map((size) => (
              <Loader key={size} size={size} aria-hidden="true" />
            ))}
          </Group>
        </Variant>
        <Variant label="In a row">
          <Group gap="xs">
            <Loader size={14} color="orange" aria-label="Connecting Example service" />
            <Text size="sm">Connecting Example service</Text>
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
