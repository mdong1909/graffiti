import { AgentRequestButton } from "@graffiti/ui/AgentRequestButton";
import { ApprovalChain } from "@graffiti/ui/ApprovalChain";
import { ApprovalCode } from "@graffiti/ui/ApprovalCode";
import { ApprovalChecks, ApprovalFacts } from "@graffiti/ui/ApprovalFacts";
import type { ApprovalFact } from "@graffiti/ui/ApprovalFacts";
import { ApprovalHeading } from "@graffiti/ui/ApprovalHeading";
import { ApprovalLock } from "@graffiti/ui/ApprovalLock";
import { ApprovalScope } from "@graffiti/ui/ApprovalScope";
import { Badge } from "@graffiti/ui/Badge";
import { EvidenceChip } from "@graffiti/ui/EvidenceChip";
import { EvidenceRequirements } from "@graffiti/ui/EvidenceRequirements";
import type { EvidenceRequirement } from "@graffiti/ui/EvidenceRequirements";
import { Mark } from "@graffiti/ui/Mark";
import { NeedsYouCard } from "@graffiti/ui/NeedsYouCard";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RequestCard } from "@graffiti/ui/RequestCard";
import { RequestChoices } from "@graffiti/ui/RequestChoices";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { StepGroup } from "@graffiti/ui/StepGroup";
import { StepRow } from "@graffiti/ui/StepRow";
import { useNow } from "@graffiti/ui/TimeProvider";
import {
  Avatar,
  Button,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import {
  ArrowRightIcon,
  ChatTextIcon,
  CheckIcon,
  ClockIcon,
  FolderIcon,
  GlobeIcon,
  PackageIcon,
  PencilSimpleIcon,
  PlugsIcon,
  ScalesIcon,
  ShieldCheckIcon,
  RocketLaunchIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
  TreeStructureIcon,
  WifiHighIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { siClaude, siNpm } from "simple-icons";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

import classes from "./Steps.module.css";

const NpmIcon = simpleIcon(siNpm);

const APPROVAL_FACTS: ReadonlyArray<ApprovalFact> = [
  {
    icon: ClockIcon,
    label: "Age",
    tone: "danger",
    value: "2 days",
    detail: "Newer than the project’s 3-day minimum age.",
  },
  {
    icon: PackageIcon,
    label: "Size",
    tone: "warning",
    value: "38 MB",
    detail: "Downloads Chromium on install.",
  },
  {
    icon: ScalesIcon,
    label: "License",
    tone: "positive",
    value: "Apache-2.0",
    detail: "On the company’s allowed list.",
  },
  {
    icon: ShieldCheckIcon,
    label: "Advisories",
    tone: "positive",
    value: "None",
    detail: "Checked against the advisory feeds.",
  },
];

const REQUIREMENTS: ReadonlyArray<EvidenceRequirement> = [
  { label: "Tests pass", state: "met" },
  { label: "Benchmark", state: "stale", reason: "Run before the last change." },
  { label: "Screenshot", state: "missing", reason: "No UI changed." },
];
const ClaudeIcon = simpleIcon(siClaude);
const THREAD = "Retry uploads when R2 returns 503";
const SHELL = "aube run test:integration -- --filter uploads";

/** Who's asking, under the title: Claude and its thread, or a worker in a coordinator's. */
function Asker({ thread, worker = false }: { thread: string; worker?: boolean }) {
  return (
    <>
      {worker ? <TreeStructureIcon size={14} weight="bold" /> : <ClaudeIcon size={13} />}
      <span>
        {worker ? "Worker" : "Claude"} in {thread}
      </span>
    </>
  );
}

/** When a request lapses, from the page's own clock so the server and the browser agree. */
function LapseTime({ minutes }: { minutes: number }) {
  const now = useNow();
  return (
    <RelativeTime at={now === null ? undefined : now + minutes * 60_000} verb="Expires" sentence />
  );
}

/** When it lapses, as `time` takes it. */
function Expires({ minutes }: { minutes: number }) {
  return (
    <span>
      Expires <LapseTime minutes={minutes} />
    </span>
  );
}

/** Whose turn it is and when it lapses, as `waiting` takes them. */
function Waiting({ on, minutes }: { on: string; minutes: number }) {
  return (
    <>
      Waiting on {on}, expires <LapseTime minutes={minutes} />
    </>
  );
}

function ShellRequest() {
  const [note, setNote] = useState("");
  return (
    <RequestCard
      icon={TerminalIcon}
      color="violet"
      title="Run a shell command"
      from={<Asker thread={THREAD} />}
      waiting={<Waiting on="you" minutes={29} />}
      reason="Claude wants to run the integration tests against the local R2 emulator."
      facts={[
        { icon: FolderIcon, value: "In ~/repos/upload-service" },
        { icon: WifiHighIcon, value: "Network: localhost only" },
      ]}
      undo={{ possible: false, how: "Bastion can’t take back what a command did." }}
      warnings={[
        "Always allow aube lets Claude run any aube command in this thread without asking.",
      ]}
      note={
        <Textarea
          size="xs"
          autosize
          minRows={1}
          placeholder="Anything to tell it? (optional)"
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
      }
      actions={
        <>
          <AgentRequestButton variant="primary" keys={["Enter"]}>
            Allow
          </AgentRequestButton>
          <AgentRequestButton description="Commands starting with aube, in this thread">
            Always allow aube
          </AgentRequestButton>
          <AgentRequestButton keys={["Esc"]} description="The turn goes on without it.">
            Deny
          </AgentRequestButton>
        </>
      }
    >
      <pre className={classes.code}>{SHELL}</pre>
    </RequestCard>
  );
}

function QuestionRequest() {
  const [picked, setPicked] = useState<string | null>("week");
  return (
    <RequestCard
      icon={ChatTextIcon}
      color="pink"
      label="Question"
      title="How long should the old cron stay?"
      reason="Claude is asking"
      actions={<AgentRequestButton variant="primary">Answer</AgentRequestButton>}
    >
      <RequestChoices
        label="How long should the old cron stay?"
        value={picked}
        onChange={setPicked}
        choices={[
          { value: "week", label: "A week", hint: "Long enough to see a full billing cycle" },
          { value: "day", label: "A day" },
          { value: "none", label: "Remove it now" },
        ]}
      />
    </RequestCard>
  );
}

function ProposalRequest() {
  return (
    <RequestCard
      author={<Avatar size={28} radius="md" color="initials" name="Priya Shah" />}
      label="A proposed message"
      title="Priya proposes a message"
      reason="Priya can view this thread but can’t steer it."
      time="3m"
      quote="Back off longer in SJC and AMS, where the 503s cluster, and cap retries per upload rather than per part."
      actions={
        <>
          <AgentRequestButton variant="primary">Send</AgentRequestButton>
          <AgentRequestButton>Edit first</AgentRequestButton>
          <AgentRequestButton>Decline</AgentRequestButton>
        </>
      }
    />
  );
}

function SeveralAnswersRequest() {
  const [picked, setPicked] = useState<Array<string>>([]);
  return (
    <RequestCard
      icon={ChatTextIcon}
      color="pink"
      label="Question"
      title="Which colos should back off longer?"
      reason="Pick any. Answer waits for at least one."
      actions={
        <AgentRequestButton variant="primary" disabled={picked.length === 0}>
          Answer
        </AgentRequestButton>
      }
    >
      <RequestChoices
        multiple
        label="Which colos should back off longer?"
        value={picked}
        onChange={setPicked}
        choices={[
          { value: "sjc", label: "SJC", hint: "Most of the 503s" },
          { value: "ams", label: "AMS" },
          { value: "nrt", label: "NRT" },
        ]}
      />
    </RequestCard>
  );
}

export function RequestsSection() {
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Requests"
        description="What an agent or a person can’t go on without you, until it’s answered, then a quiet step with the outcome."
      />

      <Entry
        name="RequestCard"
        from="@graffiti/ui/RequestCard"
        wide
        purpose="An approval, a question, or a form, where it was asked. Each kind has its own mark, and the head is washed by a tone from what’s already sent: orange when it can’t be undone, red when cautious, neutral otherwise. Under the title, who’s asking and whose turn it is; then the reason, the command or diff whole, facts as chips, and whether it can be undone. Each answer that widens what the agent may do gets its own warning. A coordinator may only deny it with a reason; a viewer sees who may answer."
      >
        <Variant label="a command, waiting with a clock, Enter and Esc on the main answers">
          <div style={{ maxWidth: 680 }}>
            <ShellRequest />
          </div>
        </Variant>
        <Variant label="An edit, which can be undone: the head stays neutral">
          <RequestCard
            icon={PencilSimpleIcon}
            color="orange"
            title="Edit wrangler.jsonc"
            from={<Asker thread={THREAD} />}
            waiting={<Waiting on="you" minutes={28} />}
            reason="Adds the R2 binding the tests need."
            undo={{ possible: true, how: "Revert it from the thread’s changes." }}
            warnings={[
              "Allow edits this thread lets Claude edit any file in this thread without asking.",
            ]}
            actions={
              <>
                <AgentRequestButton variant="primary" keys={["Enter"]}>
                  Allow
                </AgentRequestButton>
                <AgentRequestButton>Allow edits this thread</AgentRequestButton>
                <AgentRequestButton keys={["Esc"]}>Deny</AgentRequestButton>
              </>
            }
          >
            <pre className={classes.code}>
              <span className={classes.dim}>{'  "r2_buckets": [\n'}</span>
              <span className={classes.add}>
                {'+   { "binding": "UPLOADS", "bucket_name": "uploads-dev" }\n'}
              </span>
              <span className={classes.dim}>{"  ]"}</span>
            </pre>
          </RequestCard>
        </Variant>
        <Variant label="A network call, which can’t be undone: an orange head">
          <RequestCard
            icon={GlobeIcon}
            color="blue"
            title="Fetch a page"
            from={<Asker thread={THREAD} />}
            waiting={<Waiting on="you" minutes={29} />}
            reason="Bastion’s policy doesn’t know this tool."
            facts={[{ icon: GlobeIcon, value: "developers.cloudflare.com" }]}
            undo={{ possible: false, how: "The request is sent once it’s allowed." }}
            warnings={[
              "Always allow this site lets Claude fetch any page on developers.cloudflare.com in this project without asking.",
            ]}
            actions={
              <>
                <AgentRequestButton variant="primary" keys={["Enter"]}>
                  Allow
                </AgentRequestButton>
                <AgentRequestButton>Always allow this site</AgentRequestButton>
                <AgentRequestButton keys={["Esc"]}>Deny</AgentRequestButton>
              </>
            }
          >
            <pre className={classes.code}>
              GET https://developers.cloudflare.com/r2/api/error-codes/
            </pre>
          </RequestCard>
        </Variant>
        <Variant label="Destructive: cautious, a red head, and no answer picked first">
          <RequestCard
            icon={TerminalIcon}
            color="violet"
            cautious
            title="Run a shell command"
            from={<Asker thread={THREAD} />}
            waiting={<Waiting on="you" minutes={29} />}
            reason="It deletes files or rewrites git history."
            facts={[{ icon: FolderIcon, value: "In ~/repos/upload-service" }]}
            undo={{ possible: false, how: "Bastion can’t take back what a command did." }}
            actions={
              <>
                <AgentRequestButton>Allow</AgentRequestButton>
                <AgentRequestButton>Deny</AgentRequestButton>
              </>
            }
          >
            <pre className={classes.code}>git push --force origin main</pre>
          </RequestCard>
        </Variant>
        <Variant label="A coordinator viewing a worker’s request: deny with a reason">
          <RequestCard
            icon={TerminalIcon}
            color="violet"
            title="Run a shell command"
            from={<Asker worker thread={THREAD} />}
            waiting={<Waiting on="Sam" minutes={29} />}
            reason="It wants to run the integration tests against the local R2 emulator."
            facts={[{ icon: FolderIcon, value: "In ~/repos/upload-service" }]}
            undo={{ possible: false, how: "Bastion can’t take back what a command did." }}
            note={
              <Textarea
                size="xs"
                autosize
                minRows={1}
                placeholder="Why deny it? The worker sees this."
              />
            }
            actions={
              <Group gap="xs" justify="space-between" w="100%">
                <AgentRequestButton keys={["Esc"]}>Deny with a reason</AgentRequestButton>
                <AgentRequestButton variant="quiet">
                  Open worker <ArrowRightIcon size={14} style={{ marginLeft: 4 }} />
                </AgentRequestButton>
              </Group>
            }
            answering={{ role: "coordinator", owner: "Sam Okafor" }}
          >
            <pre className={classes.code}>{SHELL}</pre>
          </RequestCard>
        </Variant>
        <Variant label="A viewer in a shared thread: read-only">
          <RequestCard
            icon={TerminalIcon}
            color="violet"
            title="Run a shell command"
            from={<Asker thread="Edge cache rollout" />}
            waiting={<Waiting on="Alex" minutes={12} />}
            reason="Claude wants to purge the staging zone’s cache."
            facts={[{ icon: FolderIcon, value: "In ~/repos/edge-cache" }]}
            undo={{ possible: false, how: "Bastion can’t take back what a command did." }}
            answering={{ role: "viewer", owner: "Alex Kim" }}
          >
            <pre className={classes.code}>wrangler cache purge --zone staging.example.com</pre>
          </RequestCard>
        </Variant>
        <Variant label="A maintainer of its project: answers in full, for the owner">
          <RequestCard
            icon={TerminalIcon}
            color="violet"
            title="Run a shell command"
            from={<Asker thread="Fix flaky login test" />}
            waiting={<Waiting on="Maya" minutes={21} />}
            reason="Claude wants to rerun the login tests against the staging API."
            facts={[{ icon: FolderIcon, value: "In ~/repos/mobile-api" }]}
            undo={{ possible: true, how: "It only reads from staging." }}
            actions={
              <>
                <AgentRequestButton variant="primary" keys={["Enter"]}>
                  Allow
                </AgentRequestButton>
                <AgentRequestButton keys={["Esc"]}>Deny</AgentRequestButton>
              </>
            }
            answering={{ role: "maintainer", project: "mobile-api" }}
          >
            <pre className={classes.code}>aube run test -- --filter login --env staging</pre>
          </RequestCard>
        </Variant>
        <Variant label="Its own thread’s, where only a maintainer can allow it">
          <RequestCard
            icon={RocketLaunchIcon}
            color="orange"
            title="Deploy with void"
            from={<Asker thread="Ship the login fix" />}
            waiting={<Waiting on="a maintainer" minutes={4} />}
            reason="Claude wants to put the fix on staging."
            facts={[{ icon: FolderIcon, value: "In ~/repos/mobile-api" }]}
            undo={{ possible: true, how: "Deploying the last version again brings it back." }}
            actions={<AgentRequestButton keys={["Esc"]}>Not now</AgentRequestButton>}
            answering={{ role: "member", project: "mobile-api" }}
          >
            <pre className={classes.code}>void deploy --env staging</pre>
          </RequestCard>
        </Variant>
        <Variant label="A two-admin setting: the change, and the chain of approvals">
          <RequestCard
            icon={SlidersHorizontalIcon}
            color="blue"
            title="Add *.substack.com to Link preview domains"
            from={
              <>
                <Avatar size={16} radius="xl" color="initials" name="Rosa Diaz" />
                <span>Rosa Diaz proposes a change to a two-admin setting</span>
              </>
            }
            undo={{ possible: true, how: "Removing it takes another proposal." }}
            chain={
              <ApprovalChain
                avatar={<Avatar size={24} radius="xl" color="initials" name="Rosa Diaz" />}
                proposer={<b>Rosa Diaz</b>}
                proposed={
                  <RelativeTime
                    at={now === null ? undefined : now - 2 * 3_600_000}
                    verb="Proposed"
                  />
                }
                reason="The blog’s Substack mirror shows no preview in News."
                pending={
                  <>
                    <b>One more admin</b>, anyone but Rosa. You can approve it.
                  </>
                }
                lapses="Dec 21"
              />
            }
            actions={
              <>
                <Button size="xs" leftSection={<CheckIcon size={14} weight="bold" />}>
                  Approve and add *.substack.com
                </Button>
                <Button size="xs" variant="default">
                  Reject
                </Button>
              </>
            }
          >
            <Text size="sm">
              Graffiti’s server may read any site under substack.com to preview links.
            </Text>
          </RequestCard>
        </Variant>
        <Variant label="A question with choices: no tone">
          <QuestionRequest />
        </Variant>
        <Variant label="Several answers: multiple, Answer disabled until one is picked">
          <SeveralAnswersRequest />
        </Variant>
        <Variant label="From a person: a proposed message, with author and quote">
          <ProposalRequest />
        </Variant>
        <Variant label="An MCP server’s form">
          <RequestCard
            icon={PlugsIcon}
            color="teal"
            label="Form"
            title="jira asks for details"
            reason="To file the follow-up ticket"
            actions={
              <>
                <AgentRequestButton variant="primary">Send</AgentRequestButton>
                <AgentRequestButton>Decline</AgentRequestButton>
              </>
            }
          >
            <TextInput size="xs" label="Project" defaultValue="UPLOAD" />
            <Select size="xs" label="Priority" data={["P2", "P3", "P4"]} defaultValue="P3" />
          </RequestCard>
        </Variant>
        <Variant label="After: allowed, denied, expired, answered elsewhere">
          <StepGroup>
            <StepRow
              icon={TerminalIcon}
              color="violet"
              name="Run a shell command"
              summary="aube run test"
              status="done"
              note={<Badge tone="positive">Allowed by you</Badge>}
            />
            <StepRow
              icon={PencilSimpleIcon}
              color="orange"
              name="Edit a file"
              summary="wrangler.jsonc"
              status="done"
              note={
                <Badge tone="danger" variant="outline">
                  Denied by you
                </Badge>
              }
            />
            <StepRow
              icon={TerminalIcon}
              color="violet"
              name="Run a shell command"
              summary="git push"
              status="done"
              note={<Badge>Expired after 30m</Badge>}
            />
            <StepRow
              icon={ChatTextIcon}
              color="pink"
              name="Question"
              summary="How long should the old cron stay?"
              status="done"
              note={<Badge tone="positive">A week, from another tab</Badge>}
            />
          </StepGroup>
        </Variant>
      </Entry>

      <Entry
        name="ApprovalChain"
        from="@graffiti/ui/ApprovalChain"
        purpose="Who proposed a change, who still has to approve it, and when it lapses, as a RequestCard’s chain. Only for a change more than one person signs off on, like a two-admin setting."
      />

      <Entry
        name="NeedsYouCard"
        from="@graffiti/ui/NeedsYouCard"
        wide
        purpose="A request waiting on you, listed away from its thread, as on a home page. Quieter than a RequestCard, since a list holds several: the path says whose it is, the ask what you’re answering, and the choices answer it in place, with Open for anything else."
      >
        <Variant label="Needs you on a home page: a command with its clock, and a question">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={12} verticalSpacing={12}>
            <NeedsYouCard
              path={["upload-service", "worker"]}
              icon={TerminalIcon}
              color="violet"
              title="Retry uploads when R2 returns 503"
              ask={
                <>
                  Run <code>aube run test:integration</code>
                </>
              }
              time={<Expires minutes={29} />}
              choices={[
                { label: "Allow", primary: true, onClick: () => {} },
                { label: "Deny", onClick: () => {} },
              ]}
              href="#"
            />
            <NeedsYouCard
              path={["billing-jobs", "coordinator"]}
              icon={ChatTextIcon}
              color="pink"
              title="Keep the old cron as a fallback for a week?"
              ask="Asked after the second job moved"
              time="12m"
              choices={[
                { label: "Yes, keep it", onClick: () => {} },
                { label: "No", onClick: () => {} },
              ]}
              href="#"
            />
          </SimpleGrid>
        </Variant>
        <Variant label="An answer on its way failed: the choices wait, and the error says why">
          <div style={{ maxWidth: 520 }}>
            <NeedsYouCard
              path={["upload-service", "worker"]}
              icon={TerminalIcon}
              color="violet"
              title="Retry uploads when R2 returns 503"
              ask={
                <>
                  Run <code>aube run test:integration</code>
                </>
              }
              time={<Expires minutes={29} />}
              choices={[
                { label: "Allow", primary: true, onClick: () => {} },
                { label: "Deny", onClick: () => {} },
              ]}
              href="#"
              error="mac-mini is offline. Try again once it’s back."
            />
          </div>
        </Variant>
      </Entry>

      <Entry
        name="ApprovalHeading"
        from="@graffiti/ui/ApprovalHeading"
        purpose="What an approval card is about, at its top: the thing’s mark, its name large with the version beside it, and tags for what kind of request it is."
      >
        <Variant label="A new dependency">
          <ApprovalHeading
            mark={<Mark icon={NpmIcon} color="red" size="lg" />}
            name="puppeteer"
            version="24.2.0"
            tags={[{ label: "New dependency" }, { label: "dev", tone: "info" }]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ApprovalFacts"
        from="@graffiti/ui/ApprovalFacts"
        imports={'import { ApprovalChecks, ApprovalFacts } from "@graffiti/ui/ApprovalFacts";'}
        purpose="The facts an approval card checked, in the order they matter: what failed, then what needs a look, then what couldn’t be checked, each with its evidence, and everything that passed folded into one line. ApprovalChecks lists gates the same way under a title."
      >
        <Variant label="Facts: a danger, a warning, and passes on one line">
          <ApprovalFacts facts={APPROVAL_FACTS} />
        </Variant>
        <Variant label="Checks: one failed, the rest passed">
          <ApprovalChecks
            title="Before it ships"
            gates={[
              { gate: "ecosystem-ci", pass: false, why: "Nuxt’s build fails on the new banner." },
              { gate: "Type check", pass: true },
              { gate: "Tests", pass: true },
            ]}
          />
        </Variant>
      </Entry>

      <Entry
        name="ApprovalCode"
        from="@graffiti/ui/ApprovalCode"
        purpose="Lines an approval card quotes, such as a manifest change or the command it would run, without a box: added lines green, removed red, a command after $."
      >
        <Variant label="A manifest change, then a command">
          <Stack gap="sm">
            <ApprovalCode
              caption="package.json"
              lines={[
                { sign: "-", text: '"typescript": "^5.9.3"' },
                { sign: "+", text: '"typescript": "^6.0.0"' },
              ]}
            />
            <ApprovalCode lines={[{ sign: "$", text: "void deploy" }]} />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="ApprovalScope"
        from="@graffiti/ui/ApprovalScope"
        purpose="What an approval covers, as a tag or the control that picks it, with a note on what that means. ApprovalLock follows it with who may answer."
      >
        <Variant label="A fixed scope, then who may answer">
          <Stack gap="sm">
            <ApprovalScope scope="This version" note="A later version asks again." />
            <ApprovalLock>
              Evan or a maintainer can answer. A coordinator can deny, never approve.
            </ApprovalLock>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="EvidenceChip"
        from="@graffiti/ui/EvidenceChip"
        purpose="A piece of evidence on a decision: its kind’s mark and label, green with an eye when the app saw it itself, amber when it’s stale, neutral when the agent only attached it."
      >
        <Variant label="Seen, attached, and stale">
          <Group gap="xs">
            <EvidenceChip evidence={{ kind: "tests", label: "212 passed", seen: true }} />
            <EvidenceChip evidence={{ kind: "table", label: "4 measures" }} />
            <EvidenceChip evidence={{ kind: "code", label: "summary.ts:58" }} />
            <EvidenceChip evidence={{ kind: "benchmark", label: "10 cold starts", stale: true }} />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="EvidenceRequirements"
        from="@graffiti/ui/EvidenceRequirements"
        purpose="The evidence a kind of decision needs and how much is in, each requirement met, stale, or missing with the agent’s reason. compact puts them on one line."
      >
        <Variant label="Full, then compact">
          <Stack gap="sm">
            <EvidenceRequirements items={REQUIREMENTS} />
            <EvidenceRequirements items={REQUIREMENTS} compact />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="AgentRequestButton"
        from="@graffiti/ui/AgentRequestButton"
        purpose="An answer to a request: primary for the one it expects, default for the rest, quiet for a way out. keys shows the key that answers it; the app binds it."
      />

      <Entry
        name="RequestChoices"
        from="@graffiti/ui/RequestChoices"
        purpose="The answers to an agent’s question, one bordered row each, the picked one in the accent with a filled check."
      />
    </Stack>
  );
}
