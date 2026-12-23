import { fbs } from "fbtee";

/**
 * Copy the Services tool shows in more than one file, written once so it reads, and is
 * translated, the same everywhere.
 */

/** The tool's name, which also heads its results in search and names its tab. */
export const SERVICES = () =>
  fbs(
    "Services",
    "Name of the tool for the service catalog, also heading its results in search and naming its tab",
  );

/** The homepage panel of Sentry errors in the viewer's team's services, and its heading. */
export const ERRORS_IN_YOUR_SERVICES = () =>
  fbs(
    "Errors in your services",
    "Name and heading of the homepage panel of Sentry errors in services your team owns",
  );

/** When a Sentry error last happened. */
export const LAST_SEEN = () =>
  fbs("Last seen", "Before the time a Sentry error last happened, in a row of errors");

/** The link to a team's page, after the first few things it owns. */
export function allOwned(count: number) {
  return fbs(
    ["All ", fbs.param("count", count)],
    "Link over a list of the first few things a team owns, opening the team's page with all of them",
  );
}

/** Over what a team owns. */
export function teamOwns(team: string): string {
  return fbs(
    [fbs.param("team", team), " owns"],
    "Heading over the table of everything your team owns, on Services",
  );
}

/** Above the services of the teams in a team, when it owns nothing itself. */
export function teamsInItOwn(team: string) {
  return fbs(
    [
      fbs.param("team", team),
      " owns nothing in Backstage directly. Here’s what the teams in it own.",
    ],
    "On Services, above what the teams in your department own, when the department owns nothing in Backstage itself",
  );
}

/** Above the services of the teams beside a team, when it owns nothing. */
export function teamsBesideItOwn(team: string) {
  return fbs(
    [
      fbs.param("team", team),
      " doesn’t own anything in Backstage. Here’s what the teams beside it own.",
    ],
    "On Services, above what the teams beside yours own, when your team owns nothing in Backstage",
  );
}
