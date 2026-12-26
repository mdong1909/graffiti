import { db } from "@db/client";
import { userSecurityAuditLogs, users } from "@db/schema/index";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole, UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

// Still the 1st in UTC, which the Worker runs in, and already the 2nd in Singapore.
const LATE_ON_THE_FIRST = new Date("2026-01-01T17:00:00Z");

const seedLateDates = async () => {
  const { user: admin, team } = await seedUser();
  const member = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.AGENT,
    // Members are listed by name, and the first page can be full of other tests' people.
    name: `0000000000 ${admin.name}`,
  });

  await db
    .update(users)
    .set({
      lastSignedIn: LATE_ON_THE_FIRST,
    })
    .where(eq(users.id, member.id));

  await db.insert(userSecurityAuditLogs).values({
    userId: admin.id,
    type: UserSecurityAuditLogType.PASSWORD_UPDATE,
    createdAt: LATE_ON_THE_FIRST,
  });

  return admin;
};

const PAGES = [
  { path: "/settings", text: (day: string) => `Last changed on ${day}` },
  { path: "/settings/estate", text: (day: string) => day },
  { path: "/settings/security/activity", text: () => "1/2/2026, 1:00 AM" },
];

test.describe("in Singapore", () => {
  test.use({ timezoneId: "Asia/Singapore" });

  test("[DATES]: pages are served with the viewer's dates and keep them", async ({ page }) => {
    const admin = await seedLateDates();
    const problems = watchHydration(page);

    // The first page tells the server the time zone.
    await apiSignin({ page, email: admin.email });

    for (const { path, text } of PAGES) {
      await test.step(path, async () => {
        const response = await page.goto(path);
        const shown = text("Jan 2, 2026");

        await expect(page.getByText(shown).first()).toBeVisible();
        expect(problems).toEqual([]);
        expect(readText(await response?.text()).includes(shown), "the date in the HTML").toBe(true);
      });
    }
  });
});

test.describe("in Los Angeles", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("[DATES]: a first visit, before the server knows the time zone, hydrates and then shows the viewer's dates", async ({
    page,
  }) => {
    const admin = await seedLateDates();
    const problems = watchHydration(page);

    await apiSignin({ page, email: admin.email, redirectPath: "/settings" });

    await expect(page.getByText("Last changed on Jan 1, 2026")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

const watchHydration = (page: Page) => {
  const problems: Array<string> = [];

  const keepHydrationProblem = (message: string) => {
    if (/hydrat|didn't match/i.test(message)) {
      problems.push(message);
    }
  };

  page.on("pageerror", (error) => keepHydrationProblem(error.message));
  page.on("console", (message) => keepHydrationProblem(message.text()));

  return problems;
};

// React puts `<!-- -->` between neighbouring pieces of text.
const readText = (html = "") => html.replaceAll("<!-- -->", "").replaceAll("\u202f", " ");
