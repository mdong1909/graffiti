import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { Link } from "@void/react";
import { act } from "react";
import { beforeEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ToolLink } from "~/client/navigation/tool-link";
import { PageWithoutServer } from "~/tools/esignature/testing/browser-page";
import issues from "~/tools/issues/tool";
import tenders from "~/tools/tenders/tool";

import type { AskRow, NotificationRow } from "../../server/notifications/group-notifications";
import { createAnsweredFate } from "../fate/answer-fate";
import { AppBell } from "./app-bell";
import { NotificationsProvider, useReadWhileOpen } from "./notifications-provider";

const GATE: NotificationRow = {
  id: "issue:issue_1",
  source: "issues",
  kind: "issues.commented",
  actorName: "Ann Example",
  actorImageId: null,
  title: "Fix the gate",
  sentence: "{actor} commented on {target}",
  detail: "Still stuck",
  href: "/issues?issue=issue_1",
  at: Date.now(),
  unreadIds: [3, 2, 1],
};

const LIFT: NotificationRow = {
  id: "tender:tender_1",
  source: "tenders",
  kind: "tenders.closed",
  actorName: null,
  actorImageId: null,
  title: "Lift maintenance",
  sentence: "{target} closed",
  detail: null,
  href: "/tenders?tender=tender_1",
  at: Date.now(),
  unreadIds: [4],
};

const CONTRACT: AskRow = {
  id: "esignature.yourTurn:envelope_1",
  source: "esignature",
  thingKey: "contract:envelope_1",
  title: "Pump repairs",
  reason: "Your turn to sign",
  action: "Sign",
  href: "/sign/token_1",
  at: Date.now(),
  unreadIds: [5],
};

const OpenThing = ({ thingKey }: { thingKey: string }) => {
  useReadWhileOpen(thingKey);

  return null;
};

/** The bell and two tools, with a server that keeps saying everything is unread. */
const drawBell = ({
  asks = [],
  rows = [],
  openThing,
}: {
  asks?: Array<AskRow>;
  rows?: Array<NotificationRow>;
  /** The key of what is open on the page. */
  openThing?: string;
}) => {
  const read: Array<unknown> = [];
  const notifications = vi.fn(() => ({ id: "1", asks, rows: [...rows] }));
  const fate = createAnsweredFate({
    notifications,
    "notifications.read": ({ ids }) => {
      read.push(ids);

      return { id: "1", asks, rows };
    },
  });

  renderInBrowser(
    <PageWithoutServer fate={fate}>
      <NotificationsProvider>
        <AppBell />
        <ToolLink tool={issues} isLocked={false} expanded />
        <ToolLink tool={tenders} isLocked={false} expanded />
        {openThing && <OpenThing thingKey={openThing} />}
        <Link href="/settings">Elsewhere</Link>
        <Link href="/">Back</Link>
      </NotificationsProvider>
    </PageWithoutServer>,
  );

  return { read, notifications };
};

const bell = (name: string) => page.getByRole("button", { name, exact: true });

const hasDot = (tool: string) =>
  page
    .getByRole("link", { name: tool, exact: true })
    .element()
    .querySelector(".mantine-Indicator-indicator") !== null;

// Clicked from code, because a click outside the list would close it.
const visit = async (name: string, address: string) => {
  const link = page.getByRole("link", { name, exact: true, includeHidden: true }).element();

  link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  await expect.poll(() => page.getByTestId("address").element().textContent).toBe(address);
};

beforeEach(async () => {
  await page.viewport(1200, 800);
});

it("clears its count and the tools' dots when it's opened, and marks what was new until it's opened again", async () => {
  const { read } = drawBell({ rows: [GATE, LIFT] });

  await expect.element(bell("Notifications, 2 new")).toBeVisible();
  expect(hasDot("Issues")).toBe(true);
  expect(hasDot("Tenders")).toBe(true);

  await userEvent.click(bell("Notifications, 2 new"));

  const row = page.getByRole("link", { name: /Fix the gate/ });

  await expect.element(row).toBeVisible();
  expect(row.element().textContent).toContain("Ann commented on Fix the gate");
  await expect.poll(() => read).toEqual([[3, 2, 1, 4]]);
  await expect.element(bell("Notifications")).toBeVisible();
  expect(hasDot("Issues")).toBe(false);
  expect(page.getByRole("img", { name: /new/i }).elements()).toHaveLength(2);

  await userEvent.keyboard("{Escape}");
  await expect.poll(() => row.elements()).toHaveLength(0);
  await userEvent.click(bell("Notifications"));
  await expect.element(row).toBeVisible();
  expect(page.getByRole("img", { name: /new/i }).elements()).toHaveLength(0);
});

it("lists what waits for someone first, and keeps it there once it's read", async () => {
  const { read } = drawBell({ asks: [CONTRACT], rows: [GATE] });

  await userEvent.click(bell("Notifications, 2 new"));
  await expect.poll(() => read).toEqual([[5, 3, 2, 1]]);
  await expect.element(bell("Notifications")).toBeVisible();

  const links = page.getByRole("dialog", { name: "Notifications" }).getByRole("link");

  expect(links.elements().map((link) => link.getAttribute("href"))).toEqual([
    "/sign/token_1",
    "/issues?issue=issue_1",
  ]);

  await userEvent.keyboard("{Escape}");
  await expect.poll(() => links.elements()).toHaveLength(0);
  await userEvent.click(bell("Notifications"));
  await userEvent.click(page.getByRole("link", { name: /Pump repairs/ }));
  await expect.element(page.getByTestId("address")).toHaveTextContent("/sign/token_1");
  await expect.poll(() => links.elements()).toHaveLength(0);
});

it("reads that it's someone's turn while they have the contract open", async () => {
  const { read } = drawBell({ asks: [CONTRACT], openThing: "contract:envelope_1" });

  await expect.element(bell("Notifications")).toBeVisible();
  await expect.poll(() => read).toEqual([[5]]);
});

it("closes when something in it is opened", async () => {
  drawBell({ rows: [GATE] });

  await userEvent.click(bell("Notifications, 1 new"));
  await userEvent.click(page.getByRole("link", { name: /Fix the gate/ }));

  await expect.poll(() => page.getByText("Fix the gate").elements()).toHaveLength(0);
  await expect.element(page.getByTestId("address")).toHaveTextContent("/issues?issue=issue_1");
});

it("leaves out what is already open, and reads only that", async () => {
  const { read } = drawBell({ rows: [GATE, LIFT], openThing: "issue:issue_1" });

  await expect.element(bell("Notifications, 1 new")).toBeVisible();
  expect(read).toEqual([[3, 2, 1]]);
  expect(hasDot("Issues")).toBe(false);
  expect(hasDot("Tenders")).toBe(true);
});

it("says so when there is nothing, in a sheet on a phone", async () => {
  await page.viewport(390, 844);
  drawBell({ rows: [] });

  await userEvent.click(bell("Notifications"));

  await expect
    .element(page.getByRole("dialog", { name: "Notifications" }).getByText("Nothing new."))
    .toBeVisible();
});

it("stays closed when someone comes back to the page they opened it on", async () => {
  drawBell({ rows: [GATE] });

  await userEvent.click(bell("Notifications, 1 new"));
  await expect.element(page.getByText("Fix the gate")).toBeVisible();

  await visit("Elsewhere", "/settings");
  await visit("Back", "/");

  await expect.element(bell("Notifications")).toHaveAttribute("aria-expanded", "false");
});

it("pauses notification requests in a hidden tab and catches up on return", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  onTestFinished(() => void vi.useRealTimers());

  let visibility: DocumentVisibilityState = "visible";
  const spy = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  onTestFinished(() => spy.mockRestore());

  const show = async (next: DocumentVisibilityState) => {
    visibility = next;
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  };

  const rows: Array<NotificationRow> = [];
  const { read, notifications } = drawBell({ rows, openThing: "issue:issue_1" });

  await userEvent.click(bell("Notifications"));
  await expect.element(page.getByText("Nothing new.")).toBeVisible();
  await show("hidden");

  notifications.mockClear();
  rows.push(GATE, LIFT);
  await act(async () => await vi.advanceTimersByTimeAsync(600_000));

  expect(notifications).not.toHaveBeenCalled();
  expect(read).toEqual([]);

  await show("visible");
  expect(notifications).toHaveBeenCalledTimes(1);

  await expect.element(bell("Notifications")).toBeVisible();
  await expect.poll(() => read.flat()).toEqual(expect.arrayContaining([3, 2, 1, 4]));
});
