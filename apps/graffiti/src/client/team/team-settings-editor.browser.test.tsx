import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { z } from "zod";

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
  role: TeamMemberRole.COUNCIL as TeamMemberRole,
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

const drawTeamSettings = async ({
  members = [MEMBER],
  issueOwnerId = null,
  refusals = 0,
}: {
  members?: Array<typeof MEMBER>;
  issueOwnerId?: number | null;
  /** How many times saving the settings fails first. */
  refusals?: number;
} = {}) => {
  let saved = members;
  let refusalsLeft = refusals;
  const writes: Array<string> = [];
  const removeMembers = vi.fn(() => {
    writes.push("removed");

    return { id: TEAM.id };
  });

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
        "team.updateMember": ({ memberId, data }) => {
          writes.push(`access of ${String(memberId)}`);
          saved = saved.map((member) =>
            member.id === memberId ? { ...member, ...ZAccess.parse(data) } : member,
          );

          return { id: TEAM.id };
        },
        "team.deleteMembers": removeMembers,
        "team.updateSettings": ({ data }) => {
          writes.push(JSON.stringify(data));

          if (refusalsLeft > 0) {
            refusalsLeft -= 1;
            throw new Error("Refused");
          }

          return { id: TEAM.id, teamSettings: JSON.stringify(generateDefaultTeamSettings()) };
        },
      })}
    >
      <SessionProvider
        initialSession={SESSION}
        loadSession={async () => SESSION}
        loadTeam={async () => TEAM}
        pathname="/settings/estate"
      >
        <TeamProvider team={TEAM}>
          <Editor issueOwnerId={issueOwnerId} readMembers={() => saved} />
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );

  return { removeMembers, writes };
};

type EditorProps = {
  issueOwnerId: number | null;
  readMembers: () => Array<typeof MEMBER>;
};

const Editor = ({ issueOwnerId, readMembers }: EditorProps) => {
  const [members, setMembers] = useState(readMembers);

  return (
    <TeamSettingsEditor
      settings={{ ...generateDefaultTeamSettings(), issueOwnerId }}
      members={members}
      refetchMembers={async () => await Promise.resolve(setMembers(readMembers()))}
      teamEmail={null}
      map={null}
      categories={null}
    />
  );
};

const ZAccess = z.object({
  role: z.enum(TeamMemberRole),
  isAdmin: z.boolean(),
});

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

it("asks who gets new issues when the agent who does is removed, and saves that first", async () => {
  const agent = { ...MEMBER, role: TeamMemberRole.AGENT };
  const next = { ...agent, id: "member_3", userId: 3, name: "Next Agent", email: "n@example.com" };
  const { writes } = await drawTeamSettings({
    members: [agent, next],
    issueOwnerId: agent.userId,
  });

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  const confirm = page.getByRole("button", { name: "Remove and save" });

  await expect.element(confirm).toBeDisabled();
  await page.getByRole("combobox", { name: "Who gets new issues now?" }).click();
  await page.getByRole("option", { name: "Next Agent" }).click();
  await confirm.click();

  await expect.poll(() => writes).toEqual(['{"issueOwnerId":3}', "removed"]);
  // Only said once nothing is left unsaved.
  await expect.element(page.getByText("Changes saved")).toBeInTheDocument();
});

it("makes someone an agent before giving them the new issues", async () => {
  const { writes } = await drawTeamSettings();

  await page.getByRole("combobox", { name: "Role for Direct Member" }).click();
  await page.getByRole("option", { name: "Agent" }).click();
  await page.getByRole("combobox", { name: "New issues go to" }).click();
  await page.getByRole("option", { name: "Direct Member" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect.poll(() => writes).toEqual(["access of member_2", '{"issueOwnerId":2}']);
});

it("doesn't make someone an agent twice when the settings after it had to be saved again", async () => {
  const { writes } = await drawTeamSettings({ refusals: 1 });
  const save = page.getByRole("button", { name: "Save changes" });

  await page.getByRole("combobox", { name: "Role for Direct Member" }).click();
  await page.getByRole("option", { name: "Agent" }).click();
  await page.getByRole("combobox", { name: "New issues go to" }).click();
  await page.getByRole("option", { name: "Direct Member" }).click();
  await save.click();
  await expect.element(page.getByText("Some changes weren’t saved. Try again.")).toBeVisible();
  await save.click();

  await expect.element(page.getByText("Changes saved")).toBeInTheDocument();
  expect(writes).toEqual(["access of member_2", '{"issueOwnerId":2}', '{"issueOwnerId":2}']);
});
