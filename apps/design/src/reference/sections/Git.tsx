import { CI_CHECK_STATES } from "@graffiti/shared/git/checks.ts";
import { CiCheckMark } from "@graffiti/ui/git/ui/CiCheckMark";
import { CiCheckSummary } from "@graffiti/ui/git/ui/CiCheckSummary";
import { GitHostMark } from "@graffiti/ui/git/ui/GitHostMark";
import { MergeQueueRow } from "@graffiti/ui/git/ui/MergeQueueRow";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Card, Group, Stack } from "@mantine/core";
import { RobotIcon } from "@phosphor-icons/react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const MINUTE = 60_000;

const CHECKS = [
  { name: "Lint", state: "passed" },
  { name: "Types", state: "passed" },
  { name: "Unit tests", state: "passed" },
  { name: "macOS arm64 tests", state: "running" },
  { name: "Windows x86-64 tests", state: "failed" },
  { name: "Linux musl build", state: "queued" },
] as const;

/** A queue's head, what waits behind it, and a change that failed, on made-up changes. */
function Queue() {
  const now = useNow() ?? 0;
  return (
    <Card padding={0}>
      <RowList>
        <MergeQueueRow
          position={1}
          state="testing"
          mark={<Mark color="violet" icon={RobotIcon} />}
          title="Cache resolved imports across builds"
          from="An agent’s thread"
          note="Tested alone at the head"
          checks={CHECKS.filter((check) => check.state !== "failed")}
          time={<RelativeTime at={now - 6 * MINUTE} />}
        />
        <MergeQueueRow
          position={2}
          state="testing"
          mark={<Mark color="teal" icon={RobotIcon} />}
          title="Drop the legacy config loader"
          from="An agent’s thread"
          note="Tested on top of number 1"
          checks={[
            { name: "Lint", state: "passed" },
            { name: "Unit tests", state: "running" },
          ]}
          time={<RelativeTime at={now - 4 * MINUTE} />}
        />
        <MergeQueueRow
          position={3}
          state="waiting"
          mark={<Mark color="orange" icon={RobotIcon} />}
          title="Retry flaky network fetches once"
          from="A branch pushed by hand"
          time={<RelativeTime at={now - 2 * MINUTE} />}
        />
        <MergeQueueRow
          state="failed"
          mark={<Mark color="violet" icon={RobotIcon} />}
          title="Read paths with backslashes"
          from="An agent’s thread"
          note="Windows x86-64 tests failed; sent back to its thread"
          checks={CHECKS}
          time={<RelativeTime at={now - 20 * MINUTE} />}
        />
      </RowList>
    </Card>
  );
}

/** CI checks, repository hosts, and merge queues, the same from any provider. */
export function GitSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Git and CI"
        description="A check’s state, a change’s checks, where a repository is hosted, and a change in a merge queue, the same from any provider."
        entries={["CiCheckMark", "CiCheckSummary", "GitHostMark", "MergeQueueRow"]}
      />

      <Entry
        name="CiCheckMark"
        from="@graffiti/ui/git/ui/CiCheckMark"
        purpose="A CI check’s state, from any provider: a GitHub check run, a GitLab job, or an app’s own runner. A Mark to lead a check’s row, or the bare icon in its color inside a line."
        props={[
          ["state", "passed, failed, manual, running, queued, canceled, or skipped"],
          ["variant", "mark (default) or icon"],
          ["label", "names the check for the tooltip: “Windows x86-64 tests failed”"],
        ]}
        insteadOf="a status icon picked per provider"
      >
        <Variant label="As a mark">
          <Group gap="sm">
            {CI_CHECK_STATES.map((state) => (
              <CiCheckMark key={state} state={state} />
            ))}
          </Group>
        </Variant>
        <Variant label="As an icon">
          <Group gap="sm">
            {CI_CHECK_STATES.map((state) => (
              <CiCheckMark key={state} state={state} variant="icon" />
            ))}
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="CiCheckSummary"
        from="@graffiti/ui/git/ui/CiCheckSummary"
        purpose="A change’s checks at a glance: how many are in each state, failures first. Hovering a state lists its checks."
        props={[["checks", "each check’s name and state"]]}
      >
        <Variant label="Six checks">
          <CiCheckSummary checks={CHECKS} />
        </Variant>
      </Entry>

      <Entry
        name="GitHostMark"
        from="@graffiti/ui/git/ui/GitHostMark"
        purpose="Where a repository is hosted, leading its row or a project’s facts."
        props={[
          ["host", "github, gitlab, or artifacts"],
          ["size", "as Mark’s"],
        ]}
      >
        <Variant label="Each host">
          <Group gap="sm">
            <GitHostMark host="github" />
            <GitHostMark host="gitlab" />
            <GitHostMark host="artifacts" />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="MergeQueueRow"
        from="@graffiti/ui/git/ui/MergeQueueRow"
        wide
        purpose="One change in a merge queue: its place in line, whose it is, where it came from, its checks, and its state’s icon at the end. A failed change takes the failed row status. Merged and failed changes show no place."
        props={[
          ["position", "its place in line, from 1"],
          ["state", "testing, waiting, merging, merged, or failed"],
          ["mark", "whose it is: a PersonName’s avatar or an agent’s mark"],
          ["from", "who queued it and from where"],
          ["note", "what it’s tested with, or the check that failed"],
          ["checks", "drawn as a CiCheckSummary"],
        ]}
      >
        <Variant label="A queue">
          <Queue />
        </Variant>
      </Entry>
    </Stack>
  );
}
