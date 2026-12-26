import "@mantine/core/styles/Timeline.layer.css";
import { Sparkline } from "@graffiti/charts/svg/Sparkline.tsx";
import { windowDomain } from "@graffiti/client/timeWindow.ts";
import { deadlinePresets } from "@graffiti/shared/schedules/deadline.ts";
import type { JobOutcome, Schedule } from "@graffiti/shared/schedules/index.ts";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { ClockTime } from "@graffiti/ui/ClockTime";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { Elapsed } from "@graffiti/ui/Elapsed";
import { ListRow } from "@graffiti/ui/ListRow";
import { LiveFor } from "@graffiti/ui/LiveFor";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { MessageRow } from "@graffiti/ui/MessageRow";
import { PersonName } from "@graffiti/ui/people/PersonName";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { RowList } from "@graffiti/ui/RowList";
import { JobList, SchedulePicker } from "@graffiti/ui/schedules";
import type { JobListItem } from "@graffiti/ui/schedules";
import { DeadlinePerson, DeadlinePicker } from "@graffiti/ui/schedules/DeadlinePicker";
import { StepGroup } from "@graffiti/ui/StepGroup";
import { StepRow } from "@graffiti/ui/StepRow";
import { TimeAxis } from "@graffiti/ui/TimeAxis";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { TimeStrip } from "@graffiti/ui/TimeStrip";
import { TimeTrack } from "@graffiti/ui/TimeTrack";
import { TurnFoot } from "@graffiti/ui/TurnFoot";
import { Box, Group, Stack, Text, Timeline } from "@mantine/core";
import { ArrowRightIcon, ChatTextIcon, PlusIcon, TerminalIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { TimeZoneTimeline } from "../../app/client/identity/TimeZoneTimeline.tsx";
import { ZoneLabel } from "../../app/client/identity/ZoneLabel.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Made-up zones, with no one in them, so the timeline draws without fate. */
const ZONES = [
  {
    name: "Pacific Time",
    offset: "GMT-08:00",
    offsetMinutes: -480,
    iana: "America/Los_Angeles",
    people: [],
  },
  {
    name: "Central European Time",
    offset: "GMT+01:00",
    offsetMinutes: 60,
    iana: "Europe/Berlin",
    people: [],
  },
  {
    name: "Singapore Time",
    offset: "GMT+08:00",
    offsetMinutes: 480,
    iana: "Asia/Singapore",
    people: [],
  },
];

/** The four kinds of time, and windows of time drawn as rows. */
export function Time() {
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Time"
        description="When something happened, which day, what time, how long it has gone on, and stretches of time drawn as rows."
        entries={[
          "RelativeTime",
          "CalendarDate",
          "ClockTime",
          "LiveFor",
          "Elapsed",
          "TimeStrip",
          "TimeTrack",
          "TimeAxis",
          "SchedulePicker",
          "DeadlinePicker",
          "JobList",
          "ZoneLabel",
          "TimeZoneTimeline",
          "Timeline",
        ]}
      />

      {now !== null && (
        <>
          <Entry
            name="RelativeTime"
            from="@graffiti/ui/RelativeTime"
            purpose="A moment: when something happened or will. Alone or beside other facts it has a clock and says “ago”; in a list’s time column and beside an author it’s plain; in a sentence it’s words. The component around it decides, through TimePlace. The last 10 minutes are in full ink, except in a conversation. The exact time shows on hover and focus."
            props={[
              ["verb", "what it’s the time of, for the tip: “Edited”, “Due”"],
              ["sentence", "in words, in the sentence’s size and color"],
              ["age", "in a sentence, how long ago past a week rather than the date"],
              ["href", "makes it a permalink"],
              ["focusable", "when it isn’t inside a link"],
            ]}
            insteadOf="formatting a date yourself"
          >
            <Variant label="Minutes and hours">
              <Group gap="md">
                <RelativeTime at={now - 6 * MINUTE} verb="Updated" focusable />
                <RelativeTime at={now - 12 * MINUTE} verb="Updated" focusable />
                <RelativeTime at={now - 3 * HOUR} verb="Updated" focusable />
              </Group>
            </Variant>
            <Variant label="Days">
              <Group gap="md">
                <RelativeTime at={now - DAY - 2 * HOUR} verb="Updated" focusable />
                <RelativeTime at={now - 3 * DAY} verb="Updated" focusable />
                <RelativeTime at={now - 40 * DAY} verb="Updated" focusable />
              </Group>
            </Variant>
            <Variant label="Ahead">
              <RelativeTime at={now + 20 * MINUTE} verb="Ends" focusable />
            </Variant>
            <Variant label="In a sentence">
              <Text size="sm">
                Namey McFakerson replied{" "}
                <RelativeTime at={now - 3 * HOUR} verb="Replied" sentence focusable />.
              </Text>
            </Variant>
            <Variant label="In a list’s time column">
              <Box w={260}>
                <RowList>
                  <ListRow
                    title="Failover runbook"
                    time={<RelativeTime at={now - 6 * MINUTE} verb="Edited" />}
                  />
                  <ListRow
                    title="Rotate the signing keys"
                    time={<CalendarDate at={now - DAY} due />}
                  />
                </RowList>
              </Box>
            </Variant>
            <Variant label="Beside an author">
              <MessageRow
                author="Namey McFakerson"
                meta={<RelativeTime at={now - 6 * MINUTE} verb="Replied" focusable />}
              >
                Looking into it now.
              </MessageRow>
            </Variant>
            <Variant label="Where a line is short of room, “ago” goes first">
              <Group gap="xs" wrap="nowrap" w={190}>
                <Text size="sm" truncate>
                  Update the migration guide
                </Text>
                <RelativeTime at={now - 22 * MINUTE} verb="Idle since" focusable />
              </Group>
            </Variant>
            <Variant label="How old it is">
              <Text size="sm">
                Edited <RelativeTime at={now - 800 * DAY} verb="Edited" sentence age focusable />
              </Text>
            </Variant>
            <Variant label="A permalink">
              <Group gap="xs">
                <PersonName person={{ id: null, name: "Namey McFakerson" }} size="sm" />
                <RelativeTime at={now - 5 * HOUR} verb="Posted" href="#relativetime" />
              </Group>
            </Variant>
          </Entry>

          <Entry
            name="CalendarDate"
            from="@graffiti/ui/CalendarDate"
            purpose="A day with no time of day: due dates, start dates, tenure. Today, yesterday, and tomorrow in words, then the weekday within a week and the date. The whole date shows in a tip."
            props={[
              ["due", "a due date: a calendar, crossed out and red once it’s past"],
              ["verb", "what the day is, for the tip"],
              ["sentence", "in words: “today”, “on Dec 20”"],
              ["focusable", "when it isn’t inside a link"],
            ]}
            insteadOf="a raw YYYY-MM-DD; read one with calendarDayAt"
          >
            <Variant label="In a list">
              <Group gap="md">
                <CalendarDate at={now - 3 * DAY} verb="Started" focusable />
                <CalendarDate at={now + 3 * DAY} verb="Starts" focusable />
                <CalendarDate at={now + 20 * DAY} verb="Starts" focusable />
              </Group>
            </Variant>
            <Variant label="Due">
              <Group gap="md">
                <CalendarDate at={now - DAY} due focusable />
                <CalendarDate at={now + DAY} due focusable />
                <CalendarDate at={now + 20 * DAY} due focusable />
              </Group>
            </Variant>
            <Variant label="In a sentence">
              <Text size="sm">
                Started <CalendarDate at={now - 800 * DAY} verb="Started" sentence focusable />
              </Text>
            </Variant>
          </Entry>

          <Entry
            name="ClockTime"
            from="@graffiti/ui/ClockTime"
            purpose="A time of day, when the clock itself matters: an on-call handoff, a message under its day’s heading. The time alone today, with the weekday this week, with the date beyond."
            props={[
              ["verb", "what happens then, for the tip"],
              ["timeOnly", "under a heading that already says the day"],
              ["sentence", "in the sentence’s size and color"],
              ["focusable", "when it isn’t inside a link"],
            ]}
          >
            <Variant label="This week">
              <Text size="sm">
                On call until{" "}
                <ClockTime at={now + 2 * DAY} verb="On call until" sentence focusable />
              </Text>
            </Variant>
            <Variant label="Under a day heading">
              <ClockTime at={now - 2 * HOUR} verb="Sent" timeOnly focusable />
            </Variant>
          </Entry>

          <Entry
            name="LiveFor"
            from="@graffiti/ui/LiveFor"
            purpose="Something still going on: a pulsing dot in its color and how long it has run, in one unit. When it started shows on hover and focus."
            props={[
              ["since", "when it started"],
              ["color", "the severity’s color"],
              ["verb", "what started, for the tip"],
            ]}
            insteadOf="a StatusDot beside a duration you count yourself"
          >
            <Variant label="Minutes">
              <LiveFor since={now - 42 * MINUTE} color="red" />
            </Variant>
            <Variant label="Hours">
              <LiveFor since={now - 3 * HOUR} color="orange" />
            </Variant>
            <Variant label="Days, with a verb">
              <LiveFor since={now - 2 * DAY} color="yellow" verb="Opened" />
            </Variant>
          </Entry>

          <Entry
            name="Elapsed"
            from="@graffiti/ui/Elapsed"
            purpose="How long something on screen has been going, counting up each second, for work someone watches as it happens. It’s only the words, so it goes inside a row or a sentence that says what’s running."
            props={[["since", "when it started"]]}
            insteadOf="a timer of your own"
          >
            <Variant label="In a sentence">
              <Text size="sm">
                Working for <Elapsed since={now} />
              </Text>
            </Variant>
          </Entry>

          <Entry
            name="How long it took"
            from="@graffiti/ui/concepts"
            imports={`import { SHARED_CONCEPTS } from "@graffiti/ui/concepts"`}
            purpose="A duration that’s over, written with formatDuration, after SHARED_CONCEPTS.duration’s stopwatch. A clock says when, so it never leads how long."
          >
            <Variant label="On an agent’s turn">
              <StepGroup icon={SHARED_CONCEPTS.duration.icon} title="Worked for 6m" open={false}>
                <StepRow
                  icon={TerminalIcon}
                  color="violet"
                  name="Shell"
                  summary="aube run test"
                  status="done"
                />
              </StepGroup>
            </Variant>
            <Variant label="Under a turn with no steps">
              <TurnFoot items={[{ icon: SHARED_CONCEPTS.duration.icon, label: "6m" }]} />
            </Variant>
          </Entry>

          <TimeWindows now={now} />
        </>
      )}

      <Entry
        name="ZoneLabel"
        from="apps/design/src/app/client/identity/ZoneLabel.tsx"
        imports={`import { ZoneLabel } from "../../app/client/identity/ZoneLabel.tsx"`}
        purpose="What time it is in one zone and who’s there: night or day, the time ended by how far it is from you (a ZoneTime), then its people before its name. For the hours people share, use a TimeZoneTimeline, whose rows start with one."
        props={[
          ["zone", "the zone, with its IANA name; undefined inside a Placeholder draws it as bars"],
          ["people", "who’s there, usually ZonePeople"],
          ["at", "another moment than now"],
          ["compare", "false drops the badge saying how far the zone is from you"],
        ]}
      >
        <Variant label="Three zones">
          <Group gap="xl">
            {ZONES.map((zone) => (
              <ZoneLabel key={zone.iana} zone={zone} />
            ))}
          </Group>
        </Variant>
        <Variant label="Loading, inside a Placeholder: zone undefined">
          <Placeholder>
            <ZoneLabel zone={undefined} />
          </Placeholder>
        </Variant>
      </Entry>

      <Entry
        name="TimeZoneTimeline"
        from="apps/design/src/app/client/identity/TimeZoneTimeline.tsx"
        imports={`import { TimeZoneTimeline } from "../../app/client/identity/TimeZoneTimeline.tsx"`}
        purpose="Where people are in their day: a row per time zone with its clock ended by how far it is from you (a ZoneTime), its people before its name, and a bar across 24 hours, filled in working hours. Hover to scrub every clock, click to pin a moment, or pick a time, date, and zone to jump to."
        props={[
          ["zones", "each with its people, and busy times from a calendar"],
          ["withViewer", "adds your own time, to compare"],
          ["compare", "false drops the badge saying how far each zone is from you"],
          ["placeholder", "how many zones it usually shows, drawn while zones is undefined"],
        ]}
        wide
      >
        <Variant label="Three zones">
          <TimeZoneTimeline zones={ZONES} />
        </Variant>
        <Variant label="zones undefined, in a page’s preview">
          <TimeZoneTimeline zones={undefined} placeholder={3} />
        </Variant>
      </Entry>

      <Entry
        name="Timeline"
        from="@mantine/core"
        purpose="What happened to one thing, in order, like a ticket’s comments and status changes. Each item’s bullet says what kind of event it is."
        props={[
          ["bulletSize", "22"],
          ["lineWidth", "2"],
          ["bullet", "a 12px icon for the kind of event"],
        ]}
        insteadOf="a list with a line drawn down its side"
      >
        <Variant label="A ticket’s history">
          <Timeline bulletSize={22} lineWidth={2}>
            <Timeline.Item bullet={<PlusIcon size={12} weight="bold" />}>
              <Text size="sm">Namey McFakerson opened FAKE-1234</Text>
            </Timeline.Item>
            <Timeline.Item bullet={<ChatTextIcon size={12} weight="bold" />}>
              <Text size="sm">Fakey McFakeface commented</Text>
              <Text size="sm" c="dimmed">
                Looking into it now.
              </Text>
            </Timeline.Item>
            <Timeline.Item bullet={<ArrowRightIcon size={12} weight="bold" />}>
              <Text size="sm">Moved to In progress</Text>
            </Timeline.Item>
          </Timeline>
        </Variant>
      </Entry>
    </Stack>
  );
}

/** A made-up day of samples every half hour, the same on the server and in the browser. */
function demoSeries(now: number, shape: (index: number) => number) {
  const step = 30 * MINUTE;
  const start = now - DAY;
  return {
    start,
    step,
    values: Array.from({ length: 49 }, (_, index) => Math.max(0, Math.round(shape(index)))),
  };
}

/** TimeStrip, TimeTrack, and TimeAxis: one window of time, oldest on the left and now on the right. */
function TimeWindows({ now }: { now: number }) {
  const from = now - DAY;
  const steady = demoSeries(now, (index) => 40 + 6 * Math.sin(index / 3));
  const spiky = demoSeries(now, (index) => (index > 30 ? 4 + ((index * 7) % 5) : 0));
  const flapping = demoSeries(now, (index) => (index % 6 < 2 ? 3 : 0));
  return (
    <>
      <Entry
        name="TimeStrip"
        from="@graffiti/ui/TimeStrip"
        purpose="A thin row across a window of time: a bar for how long something has gone on, and a dot for now. Put the words, like a duration, beside it."
        props={[
          ["from, to", "the window"],
          ["spans", "what has gone on, each with a from and an optional to"],
          ["hatched", "silenced or paused, gray and striped"],
        ]}
      >
        <Variant label="Under a line of counts">
          <Group gap="md" wrap="nowrap" maw={420} align="flex-end">
            <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
              <Sparkline
                data={spiky.values}
                color="orange"
                width="100%"
                height={14}
                flush
                domain={windowDomain(spiky, { from, to: now })}
                label="Firing for 9h 0m. How many fired each half hour over the last day"
                describe={(index) => `${spiky.values[index] ?? 0} firing`}
              />
              <TimeStrip from={from} to={now} spans={[{ from: now - 9 * HOUR }]} color="orange" />
              <TimeAxis from={from} to={now} />
            </Stack>
            <Text size="xs" fw={600} c="orange" style={{ whiteSpace: "nowrap" }}>
              9h 0m
            </Text>
          </Group>
        </Variant>
        <Variant label="Hatched">
          <Box maw={360}>
            <TimeStrip from={from} to={now} spans={[{ from: now - 5 * HOUR }]} hatched />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="TimeTrack"
        from="@graffiti/ui/TimeTrack"
        purpose="The same window as a row of cells, stronger where the value is higher. Rows of them under one TimeAxis make a timeline."
        props={[
          ["series", "start, step, and values"],
          ["spans", "stretches instead of values"],
          ["hatched", "silenced or paused"],
        ]}
        wide
      >
        <Variant label="Rows of one timeline">
          <Stack gap={4} maw={560}>
            <TimeTrack from={from} to={now} series={steady} color="red" />
            <TimeTrack from={from} to={now} series={spiky} color="orange" />
            <TimeTrack from={from} to={now} series={flapping} color="yellow" />
            <TimeTrack from={from} to={now} series={steady} hatched />
            <TimeTrack
              from={from}
              to={now}
              spans={[{ from: now - 14 * HOUR, to: now - 11 * HOUR }, { from: now - 2 * HOUR }]}
              color="grape"
            />
            <TimeAxis from={from} to={now} />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="TimeAxis"
        from="@graffiti/ui/TimeAxis"
        purpose="The times under a TimeStrip, TimeTrack, or flush Sparkline drawn over the same window, so they line up."
        props={[["from, to", "the same window as the rows above it"]]}
      >
        <Variant label="A day">
          <Box maw={420}>
            <TimeAxis from={from} to={now} />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="SchedulePicker"
        from="@graffiti/ui/schedules"
        purpose="How often something runs and when, in the viewer’s own time zone, with its next three runs. Its value is a Schedule, which nextRuns and nextRun in @graffiti/shared/schedules/index.ts turn into times that stay right across daylight saving changes."
        props={[
          ["value, onChange", "a Schedule: repeat, at (HH:MM), day for weekly, timeZone"],
          ["disabled", "while it saves"],
        ]}
        insteadOf="a cron expression typed by hand"
      >
        <Variant label="Weekdays at 9:00">
          <PickedSchedule />
        </Variant>
      </Entry>

      <Entry
        name="DeadlinePicker"
        from="@graffiti/ui/schedules/DeadlinePicker"
        purpose="When something has to be done by, once: the usual times with a click, two weeks of days, or any time typed. DeadlinePerson under it says when that is for each person it’s asked of, and stands out outside their working hours."
        props={[
          ["value, onChange", "a moment, in ms; start from the last of deadlinePresets"],
          ["label", "what happens then"],
          ["children", "a DeadlinePerson for each person: at, face, name, place, timeZone"],
        ]}
        insteadOf="a select of times"
      >
        <Variant label="With two people’s local times">
          <PickedDeadline />
        </Variant>
      </Entry>

      <Entry
        name="JobList"
        from="@graffiti/ui/schedules"
        purpose="An app’s crons on its admin page: each job’s latest runs as dots, oldest first, and its hold, naming who held it, why and when. Admins hold a job with a reason, which skips its runs, and resume it. The app reads the rows with createJobs from @graffiti/server/schedules/server.ts."
        props={[
          ["jobs", "each job’s status, label and description"],
          ["person", "draws someone from their email"],
          [
            "canChange, onHold, onRelease",
            "whether the viewer may hold jobs, and how a hold is saved",
          ],
        ]}
        wide
      >
        <Variant label="One held, one failing">
          <Box maw={720}>
            <JobList
              jobs={sampleJobs(now ?? 0)}
              person={(email) => (
                <Text span size="sm" fw={500}>
                  {email.split("@")[0]}
                </Text>
              )}
              canChange
              onHold={async () => undefined}
              onRelease={async () => undefined}
            />
          </Box>
        </Variant>
      </Entry>
    </>
  );
}

// In the reader's own zone, as a page picking their schedule would be.
function PickedSchedule() {
  const { timeZone } = useTimeClock();
  const [schedule, setSchedule] = useState<Omit<Schedule, "timeZone">>({
    repeat: "weekday",
    at: "09:00",
  });
  return (
    <SchedulePicker
      value={{ ...schedule, timeZone }}
      onChange={({ timeZone: _zone, ...picked }) => setSchedule(picked)}
    />
  );
}

function PickedDeadline() {
  const now = useNow();
  const { timeZone } = useTimeClock();
  const [picked, setPicked] = useState<number | null>(null);
  const at = picked ?? deadlinePresets(now ?? 0, timeZone).at(-1) ?? 0;
  return (
    <Box maw={360}>
      <DeadlinePicker label="Closes" value={at} onChange={setPicked}>
        <DeadlinePerson
          at={at}
          face={
            <PersonAvatar
              person={{ name: "Ada Lovelace", email: null, hasPhoto: false }}
              size={18}
            />
          }
          name="Ada Lovelace"
          place="Berlin"
          timeZone="Europe/Berlin"
        />
        <DeadlinePerson
          at={at}
          face={
            <PersonAvatar
              person={{ name: "Alan Turing", email: null, hasPhoto: false }}
              size={18}
            />
          }
          name="Alan Turing"
          place="Austin"
          timeZone="America/Chicago"
        />
      </DeadlinePicker>
    </Box>
  );
}

/** Made-up runs, as offsets from the page's own clock. */
function sampleJobs(now: number): Array<JobListItem> {
  const runsEvery = (every: number, outcome: (index: number) => JobOutcome) =>
    Array.from({ length: 12 }, (_, index) => ({
      scheduledAt: now - (index + 1) * every,
      startedAt: now - (index + 1) * every,
      endedAt: now - (index + 1) * every + 2000,
      outcome: outcome(index),
      note: outcome(index) === "failed" ? "D1 was busy" : null,
    }));
  return [
    {
      job: "settle-settings",
      label: "Settle settings",
      description: "Ends setting overrides past their end and lapses old proposals.",
      hold: null,
      runs: runsEvery(15 * MINUTE, (index) => (index === 0 ? "failed" : "done")),
    },
    {
      job: "sync-blog-archive",
      label: "Sync the blog archive",
      description: "Copies new posts from the blog.",
      hold: { byEmail: "evan@example.com", reason: "The blog is moving hosts", at: now - 3 * HOUR },
      runs: runsEvery(HOUR, (index) => (index < 3 ? "skipped" : "done")),
    },
  ];
}
