import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { PageWithoutServer } from "../../tools/esignature/testing/browser-page";
import { SESSION, TEAM } from "../../tools/esignature/testing/draw-editor";
import { SessionProvider } from "../auth/session";
import { createAnsweredFate, listOf } from "../fate/answer-fate";
import { TeamProvider } from "./team-provider";
import { TeamSettingsEditor } from "./team-settings-editor";

const MEMBER = {
  id: "member_2",
  teamId: TEAM.id,
  userId: 2,
  role: TeamMemberRole.COUNCIL,
  isAdmin: false,
  email: "direct@example.com",
  name: "Direct Member",
  avatarImageId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const PAGE = {
  id: "page",
  count: 1,
  currentPage: 1,
  perPage: 10,
  totalPages: 1,
};

const drawTeamSettings = async () => {
  const removeMembers = vi.fn(() => ({ id: TEAM.id }));

  await renderPageInBrowser(
    <PageWithoutServer
      address="/settings/estate"
      fate={createAnsweredFate({
        adminUsers: () => ({
          ...PAGE,
          users: listOf([
            {
              id: MEMBER.userId,
              name: MEMBER.name,
              email: MEMBER.email,
              role: MEMBER.role,
              isAdmin: MEMBER.isAdmin,
              documentCount: 0,
              createdAt: MEMBER.createdAt,
              lastSignedIn: null,
              whatsappNumber: null,
            },
          ]),
        }),
        teamMembers: () => ({ ...PAGE, members: listOf([MEMBER]) }),
        teamMemberInvites: () => ({ ...PAGE, count: 0, invites: listOf([]) }),
        "team.deleteMembers": removeMembers,
      })}
    >
      <SessionProvider
        initialSession={SESSION}
        loadSession={async () => SESSION}
        loadTeam={async () => TEAM}
        pathname="/settings/estate"
      >
        <TeamProvider team={TEAM}>
          <TeamSettingsEditor
            settings={generateDefaultTeamSettings()}
            members={[MEMBER]}
            refetchMembers={async () => {}}
            teamEmail={null}
            map={null}
            categories={null}
          />
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );

  return { removeMembers };
};

it("lets a removal be taken back before saving, and at the question", async () => {
  const { removeMembers } = await drawTeamSettings();
  const save = page.getByRole("button", { name: "Save changes" });

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await expect.element(save).toBeVisible();
  await page.getByRole("button", { name: "Undo removing Direct Member" }).click();
  await expect.element(save).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await save.click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.element(page.getByText("1 unsaved change")).toBeVisible();
  expect(removeMembers).not.toHaveBeenCalled();
});

it("doesn't save the page on Enter in the members' search", async () => {
  const onSubmit = vi.fn();

  document.addEventListener("submit", onSubmit);
  onTestFinished(() => document.removeEventListener("submit", onSubmit));
  await drawTeamSettings();

  await page.getByRole("textbox", { name: "Estate name" }).fill("Not saved");
  await expect.element(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await page.getByRole("textbox", { name: "Search members" }).click();
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).not.toHaveBeenCalled();
});
