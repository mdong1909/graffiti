// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { DetailPage } from "@graffiti/shell/layouts/index.ts";
import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Tile } from "@graffiti/ui/Tile";
import { Text, Tooltip } from "@mantine/core";
import { ArrowUpRightIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useEffect, useRef } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";
import type { FatePageMode } from "void-fate/react";

import { profileHref } from "../../client/identity/person.ts";
import type { PersonRef } from "../../client/identity/person.ts";
import { PersonAvatar } from "../../client/identity/PersonAvatar.tsx";
import { orgChartHref } from "./OrgChart.tsx";
import { OrgCardListView, OrgCardView, OrgPeersView } from "./views.ts";

import classes from "./org.module.css";

/**
 * One person on the chart, as a plain record: who they are, and how many report to them, which
 * is `undefined` when only a list's row had them cached.
 */
export type OrgPerson = {
  id: string;
  name: string | null;
  title: string | null;
  reportCount?: number;
  /** Their record, for the photo, which reads its own view. */
  avatar: PersonRef;
};

/** Cards each part draws while it isn't known: the managers above, the peers, the reports. */
const PLACEHOLDER = { chain: 3, peers: 3, reports: 4 };

/**
 * An org chart centered on one person: the chain of managers above them, the person among
 * the peers who share their manager, and their direct reports below. Every card re-centers
 * the chart on that person, so the whole company can be walked up and down from here.
 *
 * Loaded or loading, the chart and its loading state are this one body: anything `undefined`
 * (the person, the chain, the reports) draws placeholder cards in its place, and what fate had
 * cached (the reporting line a profile showed) draws for real. The focused person's peers are a
 * request of their own, read with `mode` once their `managerId` is known, under a `Pending`
 * whose fallback is the focused person among placeholder peers.
 */
export function OrgChartBody({
  username,
  focus,
  chain,
  reports,
  reportCount,
  managerId,
  mode,
}: {
  username: string;
  focus: OrgPerson | undefined;
  chain: ReadonlyArray<OrgPerson> | undefined;
  reports: ReadonlyArray<OrgPerson> | undefined;
  /** How many report to them, so the chart can say how many it leaves out. */
  reportCount: number | undefined;
  /** Their manager, whose reports are their peers: `null` for someone with none. */
  managerId: string | null | undefined;
  /** How the peers' request reads fate; left out while the page loads. */
  mode?: FatePageMode;
}) {
  const name = focus?.name ?? username;
  const focusId = focus?.id ?? username;
  const hiddenReports = reports && reportCount !== undefined ? reportCount - reports.length : 0;
  const above = chain === undefined || chain.length > 0;
  return (
    // The focused person's card says whose chart it is, so the page draws no heading of its own.
    <DetailPage width="wide" heading={false}>
      {/* Keyed by person, so each re-center plays the chart's entrance again. */}
      <div key={username} className={classes.chart}>
        {above && (
          <ol className={classes.chain} aria-label="Reports to">
            {(chain ?? placeholders(PLACEHOLDER.chain)).map((person, index) => (
              <li key={person?.id ?? index} className={classes.chainStep}>
                <OrgCard person={person} size="sm" />
              </li>
            ))}
          </ol>
        )}

        <div className={classes.level} data-has-above={above ? "true" : undefined}>
          {managerId === null ? (
            <PeersRow people={[focus]} focusId={focusId} />
          ) : (
            // When their manager can't be read, they stand alone, and the rest of the chart stays.
            <QuietErrorBoundary
              name="OrgChartPeers"
              fallback={<PeersRow people={[focus]} focusId={focusId} />}
              resetKey={managerId}
            >
              <Pending
                detail="none"
                fallback={
                  <PeersRow
                    people={[focus, ...placeholders(PLACEHOLDER.peers)]}
                    focusId={focusId}
                  />
                }
              >
                {managerId && focus && <Peers managerId={managerId} focus={focus} mode={mode} />}
              </Pending>
            </QuietErrorBoundary>
          )}
        </div>

        {(reports === undefined || reports.length > 0) && (
          <section className={classes.reports} aria-label={`Reports to ${name}`}>
            {above && (
              <Text size="xs" fw={500} c="dimmed" className={classes.reportsLabel}>
                Reports to {name}
              </Text>
            )}
            <div className={classes.reportGrid}>
              {(reports ?? placeholders(PLACEHOLDER.reports)).map((report, index) => (
                <OrgCard key={report?.id ?? index} person={report} />
              ))}
            </div>
            {hiddenReports > 0 && (
              <Text size="sm" c="dimmed" ta="center" mt="sm">
                and {hiddenReports} more
              </Text>
            )}
          </section>
        )}
      </div>
    </DetailPage>
  );
}

function placeholders(count: number): Array<undefined> {
  return Array.from({ length: count }, () => undefined);
}

/** Up to this many peers show as full cards; more wrap as a grid of smaller ones. */
const FULL_PEERS = 4;

/** Everyone who shares the focused person's manager, read once the chart shows. */
function Peers({
  managerId,
  focus,
  mode,
}: {
  managerId: string;
  focus: OrgPerson;
  mode: FatePageMode | undefined;
}) {
  const { person: manager } = useRequest(
    { person: { id: managerId, view: OrgPeersView } },
    { mode },
  );
  const data = useView(OrgPeersView, manager ?? undefined);
  const [items = []] = useListView(OrgCardListView, data?.reports);
  const peers = useViews(
    OrgCardView,
    items.map(({ node }) => node),
  );
  const people: Array<OrgPerson> = peers.map((peer) => ({
    id: String(peer.id),
    name: peer.name,
    title: peer.title,
    reportCount: peer.reportCount,
    avatar: peer,
  }));
  const shown = people.some((peer) => peer.id === focus.id) ? people : [focus, ...people];
  return <PeersRow people={shown} focusId={focus.id} />;
}

/**
 * The focused person among their peers, in the manager's order. A long list wraps into rows of
 * compact cards rather than one row. `undefined` people are placeholder cards.
 */
function PeersRow({
  people,
  focusId,
}: {
  people: ReadonlyArray<OrgPerson | undefined>;
  focusId: string;
}) {
  const compact = people.length > FULL_PEERS;
  return (
    <div
      className={classes.peers}
      data-compact={compact ? "true" : undefined}
      role="list"
      aria-label="Peers"
    >
      {people.map((peer, index) => (
        <div key={peer?.id ?? `placeholder-${index}`} role="listitem" className={classes.peer}>
          <OrgCard
            person={peer}
            focused={peer !== undefined && peer.id === focusId}
            size={compact ? "sm" : "md"}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * One person, as a `Tile`: avatar, name, title and how many report to them. Opens the chart on
 * them; the focused person's own card is the page itself, so it links nowhere. Inside a
 * `Placeholder`, `undefined` draws the tile's shape with a gray photo and bars for its lines.
 */
function OrgCard({
  person,
  focused = false,
  size = "md",
}: {
  person: OrgPerson | undefined;
  focused?: boolean;
  size?: "sm" | "md";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const photo = size === "sm" ? 28 : 40;

  // The focused card is scrolled into the middle of its row of peers.
  useEffect(() => {
    if (focused) {
      ref.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }
  }, [focused]);

  if (!person) {
    return (
      <div className={classes.card} data-size={size}>
        <Tile
          mark={<PlaceholderShape width={photo} />}
          name={undefined}
          meta={<PlaceholderText width="55%" />}
        />
      </div>
    );
  }

  const name = person.name ?? person.id;
  return (
    <div
      ref={ref}
      className={classes.card}
      data-focused={focused ? "true" : undefined}
      data-size={size}
    >
      <Tile
        href={focused ? undefined : orgChartHref(person.id)}
        mark={<PersonAvatar person={person.avatar} size={photo} linked={false} />}
        name={name}
        meta={
          <>
            {person.title && <span className={classes.cardTitle}>{person.title}</span>}
            {person.reportCount === undefined ? (
              <span className={classes.cardReports}>
                <PlaceholderText width={60} />
              </span>
            ) : (
              person.reportCount > 0 && (
                <span className={classes.cardReports}>
                  <UsersThreeIcon size={12} />
                  {person.reportCount} {person.reportCount === 1 ? "report" : "reports"}
                </span>
              )
            )}
          </>
        }
      />
      <Tooltip label={`${name}’s profile`} openDelay={300}>
        <Link
          href={profileHref(person.id)}
          className={classes.profileLink}
          aria-label={`${name}’s profile`}
        >
          <ArrowUpRightIcon size={12} />
        </Link>
      </Tooltip>
    </div>
  );
}
