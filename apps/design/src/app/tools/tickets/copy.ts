import { fbs } from "fbtee";

/**
 * Copy the Tickets tool shows in more than one file, written once so it reads, and is translated,
 * the same everywhere.
 */

/** The tool's name, which also heads its results in search and names its tab. */
export const TICKETS = () =>
  fbs(
    "Tickets",
    "Name of the tool for Jira tickets, also heading its results in search and naming its tab",
  );

/** The homepage panel of the viewer's team's tickets, and its heading. */
export const YOUR_TEAMS_TICKETS = () =>
  fbs(
    "Your team’s tickets",
    "Name and heading of the homepage panel of your team's open Jira tickets",
  );

/** A ticket no one is assigned, or the lane of a team's tickets no one has. */
export const UNASSIGNED = () =>
  fbs(
    "Unassigned",
    "In place of the assignee of a Jira ticket no one is assigned, or naming the lane of a team's unassigned tickets",
  );

/** The button that opens the statuses a ticket can move to. */
export const MOVE = () =>
  fbs("Move", "Button on a Jira ticket's page that opens the statuses it can move to");

/** The button that starts the viewer watching a ticket. */
export const WATCH = () =>
  fbs("Watch", "Button on a ticket's page or in the Inbox that starts watching it in Jira");

/** The button that stops the viewer watching a ticket. */
export const STOP_WATCHING = () =>
  fbs("Stop watching", "Button on a ticket's page or in the Inbox that stops watching it in Jira");

/** The verb before when a ticket was last updated. */
export const UPDATED = () =>
  fbs("Updated", "Before the time a Jira ticket was last updated, in its row or on its page");

/** The verb before when a ticket was resolved. */
export const RESOLVED = () =>
  fbs("Resolved", "Before the time a Jira ticket was resolved, in its row or on its page");

/** The button under a list of tickets cut short, showing the rest. */
export function showMore(count: number) {
  return fbs(
    ["Show ", fbs.param("count", count), " more"],
    "Button under a list of Jira tickets cut short, showing the rest; the count is how many more",
  );
}

/** How many of a person's open tickets are P1 or P2, beside their lane. */
export function urgentCount(count: number) {
  return fbs(
    [fbs.param("count", count), " urgent"],
    "Badge beside a person's lane of team tickets: how many are P1 or P2",
  );
}

/** How many of a person's open tickets are past their due date, beside their lane. */
export function lateCount(count: number) {
  return fbs(
    [fbs.param("count", count), " late"],
    "Badge beside a person's lane of team tickets: how many are past their due date",
  );
}

/** How many of a sprint's tickets, or a ticket's subtasks, are done, beside the heading. */
export function doneCount(count: number) {
  return fbs(
    [fbs.param("count", count), " done"],
    "Beside the heading of a sprint's tickets or a ticket's subtasks: how many are done",
  );
}
