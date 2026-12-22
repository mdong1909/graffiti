import { db } from "@graffiti/db/node";
import { teamClaims, teamMonthlyStats } from "@graffiti/db/schema";
import { seedUser } from "@graffiti/db/seed/users";
import { INTERNAL_CLAIM_ID } from "@graffiti/lib/types/subscription";
import { generateDatabaseId } from "@graffiti/lib/universal/id";
import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

const BANNER_EXCEEDED_TEXT = "Your team has exceeded a fair use limit";
const BANNER_NEARING_TEXT = "Your team is approaching a fair use limit";

type SeedQuotaStateOptions = {
  teamId: number;
  teamClaimId: string;
  /**
   * The `originalSubscriptionClaimId` to set on the claim. The banner is suppressed
   * for `INTERNAL_CLAIM_ID.FREE`, so use a non-free value to make it render.
   */
  subscriptionClaimId: string;
  documentQuota: number | null;
  documentCount: number;
};

/**
 * Point the team's document quota and current-period usage at a known
 * state. Only the document counter is touched; email/api quotas stay `null`
 * (unlimited) so the document counter is the sole driver of the banner.
 */
const seedQuotaState = async ({
  teamId,
  teamClaimId,
  subscriptionClaimId,
  documentQuota,
  documentCount,
}: SeedQuotaStateOptions) => {
  await db
    .update(teamClaims)
    .set({
      originalSubscriptionClaimId: subscriptionClaimId,
      documentQuota,
    })
    .where(eq(teamClaims.id, teamClaimId));

  const period = currentMonthlyPeriod();

  await db
    .insert(teamMonthlyStats)
    .values({
      id: generateDatabaseId("team_monthly_stat"),
      teamId,
      period,
      documentCount,
    })
    .onConflictDoUpdate({
      target: [teamMonthlyStats.teamId, teamMonthlyStats.period],
      set: {
        documentCount,
      },
    });
};

test("[QUOTA BANNER]: shows the approaching state when a quota is nearing", async ({ page }) => {
  const { user, team } = await seedUser();

  // ceil(10 * 0.8) = 8 → nearing, but not yet exceeded.
  await seedQuotaState({
    teamId: team.id,
    teamClaimId: team.teamClaim.id,
    subscriptionClaimId: INTERNAL_CLAIM_ID.TEAM,
    documentQuota: 10,
    documentCount: 8,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/general`,
  });

  await expect(page.getByText(BANNER_NEARING_TEXT)).toBeVisible();
  await expect(page.getByText(BANNER_EXCEEDED_TEXT)).toBeHidden();
});

test("[QUOTA BANNER]: shows the exceeded state when a quota is reached", async ({ page }) => {
  const { user, team } = await seedUser();

  // usage >= quota → exceeded.
  await seedQuotaState({
    teamId: team.id,
    teamClaimId: team.teamClaim.id,
    subscriptionClaimId: INTERNAL_CLAIM_ID.TEAM,
    documentQuota: 10,
    documentCount: 10,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/general`,
  });

  await expect(page.getByText(BANNER_EXCEEDED_TEXT)).toBeVisible();
  await expect(page.getByText(BANNER_NEARING_TEXT)).toBeHidden();
});

test("[QUOTA BANNER]: learn more dialog lists the affected counter", async ({ page }) => {
  const { user, team } = await seedUser();

  await seedQuotaState({
    teamId: team.id,
    teamClaimId: team.teamClaim.id,
    subscriptionClaimId: INTERNAL_CLAIM_ID.TEAM,
    documentQuota: 10,
    documentCount: 10,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/general`,
  });

  await page.getByRole("button", { name: "Learn more" }).click();

  const dialog = page.getByRole("dialog");

  await expect(dialog.getByText("Fair use limit exceeded")).toBeVisible();
  await expect(dialog.getByText("Document creation has been temporarily paused")).toBeVisible();
});

test("[QUOTA BANNER]: is hidden for free-claim teams", async ({ page }) => {
  const { user, team } = await seedUser();

  // Usage is exceeded, but a free-claim team must never see the banner.
  await seedQuotaState({
    teamId: team.id,
    teamClaimId: team.teamClaim.id,
    subscriptionClaimId: INTERNAL_CLAIM_ID.FREE,
    documentQuota: 10,
    documentCount: 10,
  });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/settings/general`,
  });

  // Anchor on a stable element so banner-absence is meaningful (page fully loaded).
  await expect(page.getByLabel("Team Name*")).toBeVisible();

  await expect(page.getByText(BANNER_EXCEEDED_TEXT)).toBeHidden();
  await expect(page.getByRole("button", { name: "Learn more" })).toBeHidden();
});
