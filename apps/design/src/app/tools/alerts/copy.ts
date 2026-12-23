import { fbs } from "fbtee";

/**
 * Copy the Alerts tool shows in more than one file, written once so it reads, and is translated,
 * the same everywhere.
 */

/** The homepage panel of alerts on the viewer's team's services, and its heading. */
export const ALERTS_ON_YOUR_SERVICES = () =>
  fbs(
    "Alerts on your services",
    "Name and heading of the homepage panel of alerts firing on services your team owns",
  );

/** The tool's name, which also heads its results in search, its feed source, and its tab. */
export const ALERTS = () =>
  fbs(
    "Alerts",
    "Name of the tool for production alerts, also heading its results in search and its activity lines",
  );

/** An alert's state, or a rule's when every one of its alerts is silenced. */
export const ALERT_SILENCED = () =>
  fbs("Silenced", "State of an alert, or of an alert rule whose every alert is silenced");

/** An alert's state, or a rule's while any of its alerts fire. */
export const ALERT_FIRING = () =>
  fbs("Firing", "State of an alert, or of an alert rule with alerts firing");

/** How long an alert rule has been firing. */
export function firingFor(duration: string) {
  return fbs(
    ["Firing for ", fbs.param("duration", duration)],
    "How long an alert rule has been firing, like Firing for 2h 5m",
  );
}

/** The prompt where a part of an alert rule's page needs Thanos. */
export const CONNECT_THANOS = () =>
  fbs(
    "Connect Thanos to see when this alert fired over the last day.",
    "Prompt on an alert rule's page to connect Thanos, the metrics store its chart reads",
  );

/** What one alert rule is called, where nothing more is known about it. */
export const ALERT = () =>
  fbs(
    "Alert",
    "What one alert rule is called: a result in mixed search, and the label of its row or page when nothing more is known",
  );

/** When an alert started firing. */
export const STARTED = () =>
  fbs(
    "Started",
    "When an alert started firing: before the time, or as the label on the mark of that row",
  );

/** How many lower-priority alert rules fire, in a corner or on a tile. */
export function lowerCount(count: number) {
  return fbs(
    [fbs.param("count", count), " lower priority"],
    "How many lower-priority alert rules fire, on the Alerts overview's banner or a service's tile",
  );
}

/** How many alert rules have every alert silenced, in a corner or on a tile. */
export function silencedRulesCount(count: number) {
  return fbs(
    [fbs.param("count", count), " silenced"],
    "How many alert rules have every alert silenced, on the Alerts overview's banner or a service's tile",
  );
}
