import { TimeChart } from "@graffiti/charts/svg/TimeChart.tsx";
import {
  AUDIT_ANY_TIME,
  AUDIT_DEFAULT_WINDOW,
  AUDIT_WINDOWS,
  EMPTY_AUDIT_FILTER,
  auditKindMatches,
  auditPageFilter,
  auditQuery,
} from "@graffiti/shared/admin/audit/filters.ts";
import type { AuditFilter, AuditWindow } from "@graffiti/shared/admin/audit/filters.ts";
import type { AuditChart, AuditPage } from "@graffiti/shared/admin/audit/filters.ts";
import { copyText } from "@graffiti/shared/copy.ts";
import type { EventVisibility } from "@graffiti/shared/events/kinds.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { dayHeading, splitByDay } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListFilters } from "@graffiti/ui/ListFilters";
import type { ListFilterOption } from "@graffiti/ui/ListFilters";
import { PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Mark } from "@graffiti/ui/Mark";
import { CodeBlock } from "@graffiti/ui/markdown/CodeBlock";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { Section } from "@graffiti/ui/Section";
import { SentenceRow } from "@graffiti/ui/SentenceRow";
import { SourceToggles } from "@graffiti/ui/SourceToggles";
import { HeadingDay } from "@graffiti/ui/timePlace";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Box, Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import {
  ArrowSquareOutIcon,
  BracketsCurlyIcon,
  ClockCounterClockwiseIcon,
  FunnelIcon,
  LinkIcon,
  QuotesIcon,
  ShieldStarIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { fbs } from "fbtee";
import { useState } from "react";
import type { ReactNode } from "react";

import type { JsonValue } from "./types.ts";

/** The scope an event was recorded in (`project:vite`), with its name. */
export interface AuditScope {
  kind: string;
  id: string;
  name: string;
}

/** One event as the audit page draws it: what the log stores, made plain JSON by the app. */
export interface AuditEvent {
  id: string;
  kind: string;
  version: number;
  /** Whether the app still knows the kind. */
  known: boolean;
  redacted: boolean;
  /** Ms since the epoch. */
  at: number;
  /** Who did it, by address; null for the app itself, or when the log doesn't say. */
  actorEmail: string | null;
  /** `<type>/<id>`. */
  object: string;
  subjectEmail: string | null;
  visibility: EventVisibility;
  via: string | null;
  requestId: string | null;
  /** The event's data as stored. */
  stored: JsonValue | null;
  /** Where the event leads, such as the thread it's about. */
  href: string | null;
  /** What was said with it, like an admin's note. */
  note: string | null;
  scope: AuditScope | null;
  /** `admin` when an admin did it and the viewer isn't told who: the line says "An admin". */
  hiddenAs: "admin" | null;
}

/** The audit log for a filter: its page of events, and what an admin sees beside it. */
export interface AuditLogResult<Event> extends AuditPage<Event> {
  /** Whether the viewer reads it as an admin, who sees the chart and who can read each entry. */
  admin: boolean;
  /** Entries by kind over the filter's window, for admins; null for anyone else, and for any time. */
  chart: AuditChart | null;
}

/** A row of the kind toggles: kinds that read as one thing (Settings, Approvals and lands). */
export interface AuditKindGroup {
  value: string;
  label: string;
  icon: Icon;
  color: ToolColor;
  /** The event kinds it holds, each as a filter's `kinds` names it: a kind, or its first word. */
  kinds: ReadonlyArray<string>;
}

/** Who reads a scope's entries beside admins, such as a project's owners. */
export interface AuditScopeReaders {
  icon: Icon;
  /** Their name in the tip on an entry's marks: "oxc’s owners". */
  name: string;
  /** What the page says to them over the entries: "Entries for oxc, a project you own". */
  heading: ReactNode;
}

/** What only the app can draw on the audit page. */
export interface AuditDrawing<Event extends AuditEvent> {
  /** The page's path, which the filter's query string follows: `/audit`. */
  path: string;
  /** The kind toggles, in order; every kind the app records belongs to one. */
  groups: ReadonlyArray<AuditKindGroup>;
  /** The event as one sentence: who did it, what they did, and what to. */
  line: (event: Event) => ReactNode;
  /**
   * Who did it, for the people filter: their address, name, and face at 16px; null for the app or a
   * hidden admin.
   */
  actor: (event: Event) => { email: string; name: string; mark: ReactNode } | null;
  /** The event's own mark, where it differs from its group's (a wait, an approval). */
  icon?: ((event: Event) => Icon | null) | undefined;
  /** What Open says for an event with an `href`: "Open thread". */
  open?: ((event: Event) => string) | undefined;
  /** Who reads `scope`'s entries beside admins; leave out for an app with no scope readers. */
  scopeReaders?: ((scope: AuditScope) => AuditScopeReaders | null) | undefined;
  /** What the page says to someone it isn't for. */
  refused?: ReactNode | undefined;
}

const WINDOW_WORDS: Record<AuditWindow, string> = {
  "1d": "in the last day",
  "7d": "in the last 7 days",
  "30d": "in the last 30 days",
};

/** Whether anything but the window narrows the log, so an empty page means no match. */
function narrows(filter: AuditFilter): boolean {
  const { person, subject, object, scope, kinds, visibilities, before } = filter;
  return (
    [person, subject, object, scope, before].some((each) => each !== null) ||
    kinds.length + visibilities.length > 0
  );
}

/** A kind no group names, as the app drew it before it was given one. */
const UNGROUPED: AuditKindGroup = {
  value: "other",
  label: "Other",
  icon: ClockCounterClockwiseIcon,
  color: "indigo",
  kinds: [],
};

/** Where the audit page with `filter` lives, under `path`. */
function auditHref(path: string, filter: AuditFilter): string {
  const query = auditQuery(filter);
  return query ? `${path}?${query}` : path;
}

function isWindow(since: string | null): since is AuditWindow {
  return AUDIT_WINDOWS.some((window) => window === since);
}

/**
 * The audit log: every entry the viewer may read that matches the filter in the address, newest
 * first and fifty at a time, in a card for each day. Each entry is its sentence with its kind's
 * mark, what was said with it, and when; admins also see a chart of the window by kind and who can
 * read each entry. A scope's readers (a project's owners) see only that scope's entries, with a
 * line saying whose they are. While it loads (`undefined`, the page's preview), the toolbar is
 * filled in from the address and a card of placeholder rows stands in for the days.
 */
export function AuditLogBody<Event extends AuditEvent>({
  query,
  result,
  draw,
}: {
  query: string;
  result: AuditLogResult<Event> | null | undefined;
  draw: AuditDrawing<Event>;
}) {
  const filter = auditPageFilter(query);
  if (result === undefined) {
    return (
      <>
        <Toolbar path={draw.path} filter={filter} groups={draw.groups} choices={NO_CHOICES} />
        <Section title="Today" card>
          {Array.from({ length: 6 }, (_, index) => (
            <PlaceholderRow key={index} index={index} />
          ))}
        </Section>
      </>
    );
  }
  if (!result?.allowed) {
    return (
      <Text c="dimmed" size="sm">
        {draw.refused ?? "Only admins can view the audit log."}
      </Text>
    );
  }
  const groups = draw.groups.filter((group) => result.kinds.some((kind) => inGroup(group, kind)));
  const readers = filter.scope === null ? null : scopeOf(filter.scope, result.events);
  return (
    <>
      <Toolbar
        path={draw.path}
        filter={filter}
        groups={groups}
        choices={filterChoices(result.events, draw, filter)}
      />
      {result.ignored.length > 0 && (
        <Text size="xs" c="orange">
          Ignored invalid filters: {result.ignored.join(", ")}.
        </Text>
      )}
      {result.admin
        ? result.chart && <KindsChart chart={result.chart} groups={groups} filter={filter} />
        : readers && <ScopeHeading scope={readers} draw={draw} />}
      {/* Entries opened under one filter don't stay open under the next. The toolbar does, so its panel
          stays open while someone picks. */}
      <Days key={query} events={result.events} draw={draw} filter={filter} admin={result.admin} />
      {(filter.before || result.next) && (
        <Group justify="space-between">
          {filter.before ? (
            <Anchor
              component={Link}
              href={auditHref(draw.path, { ...filter, before: null })}
              size="sm"
            >
              Newest
            </Anchor>
          ) : (
            <span />
          )}
          {result.next && (
            <Button
              component={Link}
              href={auditHref(draw.path, { ...filter, before: result.next })}
              variant="default"
              size="xs"
            >
              Older
            </Button>
          )}
        </Group>
      )}
    </>
  );
}

/** Who did the entries shown, and whose project they're in, for the filters to offer. */
interface AuditFilterChoices {
  people: ReadonlyArray<ListFilterOption>;
  projects: ReadonlyArray<ListFilterOption>;
}

const NO_CHOICES: AuditFilterChoices = { people: [], projects: [] };

function filterChoices<Event extends AuditEvent>(
  events: ReadonlyArray<Event>,
  draw: AuditDrawing<Event>,
  filter: AuditFilter,
): AuditFilterChoices {
  const people = new Map<string, ListFilterOption>();
  const projects = new Map<string, ListFilterOption>();
  for (const event of events) {
    const actor = draw.actor(event);
    if (actor) {
      const value = actor.email.toLowerCase();
      people.set(value, { value, label: actor.name, mark: actor.mark });
    }
    if (event.scope) {
      const value = `${event.scope.kind}:${event.scope.id}`;
      projects.set(value, { value, label: event.scope.name });
    }
  }
  // What's picked stays listed, though the entries it narrows to may not name it.
  const person = filter.person?.toLowerCase();
  if (person && !people.has(person)) {
    people.set(person, { value: person, label: person });
  }
  if (filter.scope && !projects.has(filter.scope)) {
    projects.set(filter.scope, {
      value: filter.scope,
      label: filter.scope.slice(filter.scope.indexOf(":") + 1),
    });
  }
  return { people: [...people.values()], projects: [...projects.values()] };
}

function Toolbar({
  path,
  filter,
  groups,
  choices,
}: {
  path: string;
  filter: AuditFilter;
  groups: ReadonlyArray<AuditKindGroup>;
  choices: AuditFilterChoices;
}) {
  const router = useRouter();
  // A new filter starts from the newest entries.
  const apply = (change: Partial<AuditFilter>) =>
    void router.visit(auditHref(path, { ...filter, ...change, before: null }));
  const picked = groups
    .filter(
      (group) => group.kinds.length > 0 && group.kinds.every((kind) => filter.kinds.includes(kind)),
    )
    .map((group) => group.value);
  const { since } = filter;
  return (
    <ListFilters
      title={fbs("Filter the audit log", "Names the audit log's filter button and its panel")}
      lead={
        <>
          <SourceToggles
            label="Kinds"
            options={groups}
            value={picked}
            onChange={(values) =>
              apply({
                kinds: groups
                  .filter((group) => values.includes(group.value))
                  .flatMap((group) => group.kinds),
              })
            }
          />
          {/* A time typed into the address that isn't one of the windows. */}
          {!isWindow(since) && since !== AUDIT_ANY_TIME && (
            <Text size="sm" c="dimmed">
              Since {since}
            </Text>
          )}
        </>
      }
      dates={
        isWindow(since) || since === AUDIT_ANY_TIME
          ? {
              presets:
                filter.object === null && since !== AUDIT_ANY_TIME
                  ? AUDIT_WINDOWS
                  : [...AUDIT_WINDOWS, AUDIT_ANY_TIME],
              initial: AUDIT_DEFAULT_WINDOW,
              exact: false,
              value: since,
              onChange: (window) => apply({ since: window }),
            }
          : undefined
      }
      choices={[
        {
          title: fbs("People", "Heading in the audit log's filters over who did something"),
          options: choices.people,
          value: filter.person?.toLowerCase() ?? null,
          initial: null,
          onChange: (person) => apply({ person }),
        },
        {
          title: fbs("Projects", "Heading in the audit log's filters over the projects"),
          options: choices.projects,
          value: filter.scope,
          initial: null,
          onChange: (scope) => apply({ scope }),
        },
      ]}
      // The kinds stay, as the toggles beside it show them.
      onClear={() => apply({ ...EMPTY_AUDIT_FILTER, kinds: filter.kinds })}
    />
  );
}

/** The window's entries by kind, one series a group in its color; its toggles are the legend. */
function KindsChart({
  chart,
  groups,
  filter,
}: {
  chart: AuditChart;
  groups: ReadonlyArray<AuditKindGroup>;
  filter: AuditFilter;
}) {
  const steps = Math.max(0, ...Object.values(chart.counts).map((counts) => counts.length));
  const series = groups.map((group) => ({
    id: group.value,
    label: group.label,
    color: group.color,
    values: Array.from({ length: steps }, (_, step) =>
      Object.entries(chart.counts).reduce(
        (sum, [kind, counts]) => sum + (inGroup(group, kind) ? (counts[step] ?? 0) : 0),
        0,
      ),
    ),
  }));
  return (
    <TimeChart
      from={chart.from}
      step={chart.step}
      height={110}
      series={series}
      legend={false}
      label={
        isWindow(filter.since)
          ? `Entries ${WINDOW_WORDS[filter.since]}, by kind`
          : "Entries by kind"
      }
    />
  );
}

/** The scope the filter names, with its name from an entry recorded in it. */
function scopeOf(scope: string, events: ReadonlyArray<AuditEvent>): AuditScope {
  const named = events.find(
    (event) => event.scope && `${event.scope.kind}:${event.scope.id}` === scope,
  );
  const colon = scope.indexOf(":");
  return (
    named?.scope ?? {
      kind: scope.slice(0, colon),
      id: scope.slice(colon + 1),
      name: scope.slice(colon + 1),
    }
  );
}

/** For a scope's reader who isn't an admin: whose entries these are. */
function ScopeHeading<Event extends AuditEvent>({
  scope,
  draw,
}: {
  scope: AuditScope;
  draw: AuditDrawing<Event>;
}) {
  const readers = draw.scopeReaders?.(scope);
  if (!readers) {
    return null;
  }
  return (
    <Group gap={6}>
      <readers.icon size={14} />
      <Text size="sm" c="dimmed">
        {readers.heading}
      </Text>
    </Group>
  );
}

/** The entries in a card for each day, today first. */
function Days<Event extends AuditEvent>({
  events,
  draw,
  filter,
  admin,
}: {
  events: ReadonlyArray<Event>;
  draw: AuditDrawing<Event>;
  filter: AuditFilter;
  admin: boolean;
}) {
  const now = useNow();
  const clock = useTimeClock();
  if (events.length === 0) {
    return (
      <Section title="Entries" card>
        {!narrows(filter) && isWindow(filter.since) ? (
          <EmptyNote icon={ClockCounterClockwiseIcon}>
            Nothing was recorded {WINDOW_WORDS[filter.since]}.
          </EmptyNote>
        ) : (
          <EmptyNote icon={FunnelIcon}>Nothing matches.</EmptyNote>
        )}
      </Section>
    );
  }
  // Days in the reader's zone, which is the server's until the page hydrates, so the HTML matches.
  return (
    <>
      {splitByDay(events, (event) => event.at, clock.timeZone).map(({ day, at, items }) => (
        <HeadingDay key={day} value={at}>
          <Section
            id={`audit-${day}`}
            title={at !== null && now !== null && dayHeading(at, now, clock)}
            card
          >
            {items.map((event) => (
              <EntryRow key={event.id} event={event} draw={draw} filter={filter} admin={admin} />
            ))}
          </Section>
        </HeadingDay>
      ))}
    </>
  );
}

function inGroup(group: AuditKindGroup, kind: string): boolean {
  return group.kinds.some((held) => auditKindMatches(held, kind));
}

function groupOf(groups: ReadonlyArray<AuditKindGroup>, kind: string): AuditKindGroup {
  return groups.find((group) => inGroup(group, kind)) ?? UNGROUPED;
}

function EntryRow<Event extends AuditEvent>({
  event,
  draw,
  filter,
  admin,
}: {
  event: Event;
  draw: AuditDrawing<Event>;
  filter: AuditFilter;
  admin: boolean;
}) {
  const router = useRouter();
  const [stored, setStored] = useState(false);
  const group = groupOf(draw.groups, event.kind);
  const icon = draw.icon?.(event) ?? group.icon;
  const actions = (): ReadonlyArray<Action> => [
    ...(event.href
      ? [
          {
            group: "open" as const,
            label: draw.open?.(event) ?? "Open",
            icon: ArrowSquareOutIcon,
            onSelect: () => void router.visit(event.href ?? ""),
          },
          {
            group: "copy" as const,
            label: "Copy link",
            icon: LinkIcon,
            onSelect: () => void copyText(new URL(event.href ?? "", location.href).toString()),
          },
        ]
      : []),
    ...(group === UNGROUPED
      ? []
      : [
          {
            group: "other" as const,
            label: "Show only this kind",
            icon: FunnelIcon,
            onSelect: () =>
              void router.visit(
                auditHref(draw.path, { ...filter, kinds: [...group.kinds], before: null }),
              ),
          },
        ]),
    ...(admin
      ? [
          {
            group: "other" as const,
            label: stored ? "Hide what’s stored" : "Show what’s stored",
            icon: BracketsCurlyIcon,
            onSelect: () => setStored(!stored),
          },
        ]
      : []),
  ];
  return (
    <SentenceRow
      mark={<Mark color={group.color} icon={icon} />}
      sentence={
        <Group component="span" gap={6} wrap="wrap">
          {/* One run of text, so it wraps word by word with a word's space between its parts. */}
          <Box component="span" miw={0}>
            {draw.line(event)}
          </Box>
          {!event.known && (
            <Badge size="xs" variant="outline">
              Retired kind
            </Badge>
          )}
          {event.redacted && (
            <Badge size="xs" variant="outline" tone="warning">
              Redacted
            </Badge>
          )}
        </Group>
      }
      lines={
        <>
          {event.note && (
            <Group gap={6} wrap="nowrap" align="flex-start">
              <QuotesIcon size={12} style={{ flex: "none", marginTop: 3 }} />
              <Text size="xs">{event.note}</Text>
            </Group>
          )}
          {stored && (
            <CodeBlock
              lang="json"
              block={`event-${event.id}`}
              wrap
              contents={JSON.stringify(
                {
                  id: event.id,
                  kind: event.kind,
                  version: event.version,
                  actor: event.actorEmail,
                  object: event.object,
                  subject: event.subjectEmail,
                  scope: event.scope && `${event.scope.kind}:${event.scope.id}`,
                  visibility: event.visibility,
                  via: event.via,
                  requestId: event.requestId,
                  data: event.stored,
                },
                null,
                2,
              )}
            />
          )}
        </>
      }
      end={admin ? <Readers event={event} draw={draw} /> : undefined}
      time={<RelativeTime at={event.at} />}
      actions={actions}
    />
  );
}

/** Who can read an entry: admins, and its scope's readers, as marks with their names in a tip. */
function Readers<Event extends AuditEvent>({
  event,
  draw,
}: {
  event: Event;
  draw: AuditDrawing<Event>;
}) {
  const readers: Array<{ icon: Icon; name: string }> = [{ icon: ShieldStarIcon, name: "Admins" }];
  const scope = event.scope ? draw.scopeReaders?.(event.scope) : null;
  if (scope) {
    readers.push(scope);
  }
  return (
    <Tooltip label={readers.map((reader) => reader.name).join(", ")}>
      <Group gap={2} wrap="nowrap" c="dimmed" aria-label="Who can read it">
        {readers.map((reader) => (
          <reader.icon key={reader.name} size={13} />
        ))}
      </Group>
    </Tooltip>
  );
}

/** About as long as an entry's sentence: who, what they did, and what to. */
const SENTENCE_WIDTHS = [340, 300, 360, 280];

/** An entry before the log's in: its mark, its sentence and its time as placeholders. */
function PlaceholderRow({ index }: { index: number }) {
  return (
    <Group
      wrap="nowrap"
      align="flex-start"
      gap="sm"
      px="var(--graffiti-card-padding)"
      py="var(--graffiti-row-padding-block)"
    >
      <PlaceholderShape width={28} />
      <Stack gap={4} style={{ flex: 1 }}>
        <PlaceholderText width={SENTENCE_WIDTHS[index % SENTENCE_WIDTHS.length]} />
      </Stack>
      <PlaceholderText width="6ch" />
    </Group>
  );
}
