import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { Link } from "@void/react";
import { beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ToolLink } from "~/client/navigation/tool-link";
import { PageWithoutServer } from "~/tools/esignature/testing/browser-page";
import issues from "~/tools/issues/tool";
import tenders from "~/tools/tenders/tool";

import type { NotificationRow } from "../../server/notifications/group-notifications";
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

const OpenIssue = () => {
  useReadWhileOpen("issue:issue_1");

  return null;
};

/** The bell and two tools, with a server that keeps saying everything is unread. */
const drawBell = ({
  rows,
  isIssueOpen = false,
}: {
  rows: Array<NotificationRow>;
  isIssueOpen?: boolean;
}) => {
  const read: Array<unknown> = [];
  const fate = createAnsweredFate({
    notifications: () => ({ id: "1", rows }),
    "notifications.read": ({ ids }) => {
      read.push(ids);

      return { id: "1", rows };
    },
  });

  renderInBrowser(
    <PageWithoutServer fate={fate}>
      <NotificationsProvider>
        <AppBell />
        <ToolLink tool={issues} isLocked={false} expanded />
        <ToolLink tool={tenders} isLocked={false} expanded />
        {isIssueOpen && <OpenIssue />}
        <Link href="/settings">Elsewhere</Link>
        <Link href="/">Back</Link>
      </NotificationsProvider>
    </PageWithoutServer>,
  );

  return { read };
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

  const row = page.getByRole("link", { name: /Ann Example/ });

  await expect.element(row).toBeVisible();
  expect(row.element().textContent).toContain("commented on Fix the gate and 2 moreStill stuck");
  await expect.poll(() => read).toEqual([[3, 2, 1, 4]]);
  await expect.element(bell("Notifications")).toBeVisible();
  expect(hasDot("Issues")).toBe(false);
  expect(page.getByRole("img", { name: "New" }).elements()).toHaveLength(2);

  await userEvent.keyboard("{Escape}");
  await expect.poll(() => row.elements()).toHaveLength(0);
  await userEvent.click(bell("Notifications"));
  await expect.element(row).toBeVisible();
  expect(page.getByRole("img", { name: "New" }).elements()).toHaveLength(0);
});

it("closes when something in it is opened", async () => {
  drawBell({ rows: [GATE] });

  await userEvent.click(bell("Notifications, 1 new"));
  await userEvent.click(page.getByRole("link", { name: /Ann Example/ }));

  await expect.poll(() => page.getByText("Still stuck").elements()).toHaveLength(0);
  await expect.element(page.getByTestId("address")).toHaveTextContent("/issues?issue=issue_1");
});

it("leaves out what is already open, and reads only that", async () => {
  const { read } = drawBell({ rows: [GATE, LIFT], isIssueOpen: true });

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
  await expect.element(page.getByText("Still stuck")).toBeVisible();

  await visit("Elsewhere", "/settings");
  await visit("Back", "/");

  await expect.element(bell("Notifications")).toHaveAttribute("aria-expanded", "false");
});
