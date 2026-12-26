import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import type {
  JobListItem,
  JobOutcome,
  JobRun,
  JobStatus,
} from "@graffiti/shared/schedules/jobs.ts";
import { Button, Card, Group, Textarea } from "@mantine/core";
import { AlarmIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import type { Action } from "../actions.ts";
import { ControlNote } from "../ControlNote.tsx";
import { Dialog } from "../Dialog.tsx";
import { ListRow } from "../ListRow.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Mark } from "../Mark.tsx";
import { QuotedNote } from "../QuotedNote.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { RowList } from "../RowList.tsx";
import { StatusDots } from "../StatusDots.tsx";
import type { StatusDotsItem } from "../StatusDots.tsx";

export type { JobListItem } from "@graffiti/shared/schedules/jobs.ts";

const OUTCOME_LOOKS: Readonly<
  Record<JobOutcome, Omit<StatusDotsItem, "label"> & { word: string }>
> = {
  done: { color: "teal", word: "Done" },
  failed: { color: "red", word: "Failed" },
  skipped: { color: "gray", word: "Skipped" },
  running: { color: "blue", word: "Running", pulse: true },
};

function runDot(run: JobRun): StatusDotsItem {
  const { word, ...look } = OUTCOME_LOOKS[run.outcome];
  return { ...look, label: run.note === null ? word : `${word}: ${run.note}` };
}

/**
 * A job's menu: Hold, which asks for a reason first, or Resume while it's held. A label never ends
 * in "…" itself: the menu adds it to an action that `asks` (`actionLabel`).
 */
export function jobActions(
  job: Pick<JobStatus, "hold">,
  { hold, resume }: { hold: () => void; resume: () => void },
): ReadonlyArray<Action> {
  return job.hold
    ? [{ label: "Resume", icon: PlayIcon, group: "primary", onSelect: resume }]
    : [{ label: "Hold", icon: PauseIcon, group: "primary", asks: true, onSelect: hold }];
}

/**
 * Each of an app's jobs with its latest runs as dots, oldest first, and its hold: who held it,
 * why and when. Admins hold a job with a reason, which skips its runs, and resume it. The app
 * draws people (`person`, from an email) and saves holds (`onHold`, `onRelease`).
 */
export function JobList<Job extends string>({
  jobs,
  person,
  canChange,
  onHold,
  onRelease,
}: {
  jobs: ReadonlyArray<JobListItem<Job>>;
  person: (email: string) => ReactNode;
  canChange: boolean;
  onHold: (job: Job, reason: string) => Promise<PendingActionOutcome>;
  onRelease: (job: Job) => Promise<PendingActionOutcome>;
}) {
  const [holding, setHolding] = useState<JobListItem<Job> | null>(null);
  // One serves every row, so a second job is resumed while the first is on its way.
  const release = usePendingAction(onRelease, { repeat: "overlap" });
  return (
    <>
      <Card padding={0}>
        <RowList>
          {jobs.map((job) => {
            const last = job.runs[0];
            const actions = () =>
              canChange
                ? jobActions(job, {
                    hold: () => setHolding(job),
                    resume: () => release.run(job.job),
                  })
                : [];
            return (
              <ListRow
                key={job.job}
                mark={
                  <Mark
                    color={job.hold ? "orange" : "gray"}
                    icon={job.hold ? PauseIcon : AlarmIcon}
                    size="sm"
                  />
                }
                title={job.label}
                summary={
                  job.hold ? (
                    <Group gap={4} wrap="wrap" component="span">
                      Held by {person(job.hold.byEmail)}
                      <span>
                        <RelativeTime at={job.hold.at} sentence />.{" "}
                        <QuotedNote inline>{job.hold.reason}</QuotedNote>
                      </span>
                    </Group>
                  ) : (
                    job.description
                  )
                }
                extra={<StatusDots items={job.runs.toReversed().map(runDot)} />}
                time={last ? <RelativeTime at={last.startedAt} /> : undefined}
                status={job.hold ? "stopped" : last?.outcome === "failed" ? "failed" : undefined}
                actions={actions}
              />
            );
          })}
        </RowList>
      </Card>
      <ControlNote size="xs">{release.error}</ControlNote>
      <HoldForm job={holding} onClose={() => setHolding(null)} onHold={onHold} />
    </>
  );
}

function HoldForm<Job extends string>({
  job,
  onClose,
  onHold,
}: {
  job: JobListItem<Job> | null;
  onClose: () => void;
  onHold: (job: Job, reason: string) => Promise<PendingActionOutcome>;
}) {
  const [reason, setReason] = useState("");
  const hold = usePendingAction(async () => {
    if (!job) {
      return;
    }
    const outcome = await onHold(job.job, reason.trim());
    if (!outcome) {
      setReason("");
      onClose();
    }
    return outcome;
  });
  return (
    <Dialog
      opened={job !== null}
      onClose={onClose}
      icon={PauseIcon}
      title={job ? `Hold ${job.label}?` : ""}
      description="Its runs are skipped, each recorded with your reason, until someone resumes it."
      error={hold.error}
      onSubmit={(event) => {
        event.preventDefault();
        hold.run();
      }}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="submit"
            loading={hold.pending}
            loadingLabel="Holding…"
            disabled={reason.trim() === ""}
          >
            Hold
          </LoadingButton>
        </>
      }
    >
      <Textarea
        label="Why"
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
        autosize
        minRows={2}
        data-autofocus
      />
    </Dialog>
  );
}
