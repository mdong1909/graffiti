import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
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
import { FramedPage, skipToolDownloads } from "../layouts/testing/framed-page";
import { TeamProvider } from "./team-provider";
import { TeamSettingsEditor } from "./team-settings-editor";

const ESTATE = {
  ...TEAM,
  access: {
    ...TEAM.access,
    isAdmin: true,
  },
};

const ADMIN_SESSION = {
  ...SESSION,
  team: ESTATE,
};

const MEMBER = {
  id: "member_2",
  estateId: TEAM.id,
  userId: 2,
  role: EstateMemberRole.COUNCIL as EstateMemberRole,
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
  isFramed = false,
}: {
  members?: Array<typeof MEMBER>;
  issueOwnerId?: number | null;
  /** How many times saving the settings fails first. */
  refusals?: number;
  /** Draws the app's header, sidebar and tabs around it. */
  isFramed?: boolean;
} = {}) => {
  let saved = members;
  let refusalsLeft = refusals;
  const writes: Array<string> = [];
  const removeMembers = vi.fn(() => {
    writes.push("removed");

    return { id: TEAM.id };
  });

  const editor = <Editor issueOwnerId={issueOwnerId} readMembers={() => saved} />;

  skipToolDownloads();

  await renderPageInBrowser(
    <PageWithoutServer
      address="/settings/estate"
      fate={createAnsweredFate({
        adminUsers: ({ query, isAdmin }) => {
          const found = members.filter(
            (member) => member.name.includes(String(query ?? "")) && (!isAdmin || member.isAdmin),
          );

          return {
            ...PAGE,
            // A page is known by what it was asked for.
            id: JSON.stringify([query, isAdmin]),
            count: found.length,
            users: listOf(found.map(makePerson)),
          };
        },
        estateMembers: () => ({ ...PAGE, members: listOf([MEMBER]) }),
        estateMemberInvites: () => ({ ...PAGE, count: 0, invites: listOf([]) }),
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
        initialSession={ADMIN_SESSION}
        loadSession={async () => ADMIN_SESSION}
        loadTeam={async () => ESTATE}
        pathname="/settings/estate"
      >
        <TeamProvider team={ESTATE}>
          {isFramed ? <FramedPage>{editor}</FramedPage> : editor}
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
      settings={{
        ...generateDefaultTeamSettings(),
        issueOwnerId,
        filesEmail: "harbour-view@mail.example",
      }}
      members={members}
      refetchMembers={async () => await Promise.resolve(setMembers(readMembers()))}
      map={null}
      categories={null}
      aiAccess={null}
    />
  );
};

const makePerson = ({ userId, name, email, role, isAdmin, createdAt }: typeof MEMBER) => ({
  id: userId,
  name,
  email,
  role,
  isAdmin,
  documentCount: 0,
  createdAt,
  lastSignedIn: null,
  whatsappNumber: null,
});

const ZAccess = z.object({
  role: z.enum(EstateMemberRole),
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
  const agent = { ...MEMBER, role: EstateMemberRole.AGENT };
  const next = {
    ...MEMBER,
    id: "member_3",
    userId: 3,
    name: "Next Council Member",
    email: "n@example.com",
  };
  const { writes } = await drawTeamSettings({
    members: [agent, next],
    issueOwnerId: agent.userId,
  });

  await page.getByRole("button", { name: "Remove Direct Member" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();

  const confirm = page.getByRole("button", { name: "Remove and save" });

  await expect.element(confirm).toBeDisabled();
  await page.getByRole("combobox", { name: "Who gets new issues now?" }).click();
  await page.getByRole("option", { name: "Next Council Member" }).click();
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

it("finds members by name and by who is an admin", async () => {
  const admin = { ...MEMBER, id: "member_3", userId: 3, name: "Ada Admin", isAdmin: true };
  const agent = { ...MEMBER, id: "member_4", userId: 4, name: "Ada Agent" };

  await drawTeamSettings({ members: [MEMBER, admin, agent] });

  const members = page.getByRole("region", { name: "Members" });
  const roleOf = (name: string) => members.getByRole("combobox", { name: `Role for ${name}` });

  await expect.element(roleOf(MEMBER.name)).toBeVisible();
  await members.getByRole("textbox", { name: "Search members" }).fill("Ada");
  await expect.element(roleOf(MEMBER.name)).not.toBeInTheDocument();
  await expect.element(roleOf(admin.name)).toBeVisible();
  await expect.element(roleOf(agent.name)).toBeVisible();

  await members.getByRole("button", { name: "Filter members" }).click();
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await expect.element(roleOf(agent.name)).not.toBeInTheDocument();
  await expect.element(roleOf(admin.name)).toBeVisible();
});

it("jumps to a section from the list, with both below the header", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    await page.viewport(before.width, before.height);
  });
  // Short, so the page scrolls.
  await page.viewport(1280, 720);
  await drawTeamSettings({ isFramed: true });

  const link = page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Email" });
  const section = page.getByRole("region", { name: "Email", exact: true });
  const header = page.getByTestId("app-bar");

  await link.click();
  await expect.poll(() => window.scrollY).toBeGreaterThan(0);
  await expect.element(section).toBeInViewport();

  const { bottom } = header.element().getBoundingClientRect();

  expect(section.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom);
  expect(link.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom);
});

it("saves a trimmed MCST number and leaves nothing unsaved", async () => {
  const { writes } = await drawTeamSettings();
  const field = page.getByRole("textbox", { name: "MCST number" });
  const save = page.getByRole("button", { name: "Save changes" });

  await field.fill("   ");
  await save.click();
  await expect.element(save).not.toBeInTheDocument();
  expect(writes).toEqual([]);

  await field.fill("1".repeat(51));
  await save.click();
  await expect
    .element(page.getByText("MCST number cannot be more than 50 characters.").first())
    .toBeVisible();
  expect(writes).toEqual([]);

  await field.fill(" 1234 ");
  await save.click();
  await expect.element(save).not.toBeInTheDocument();
  await expect.element(field).toHaveValue("1234");
  expect(writes).toEqual(['{"mcstNumber":"1234"}']);
});

it("shows where members forward files, with nothing about it to change", async () => {
  await drawTeamSettings();

  const section = page.getByRole("region", { name: "Email", exact: true });

  await expect.element(section.getByText("harbour-view@mail.example")).toBeVisible();
  await expect.element(section.getByRole("button", { name: "Copy address" })).toBeVisible();
  await expect.element(section.getByRole("textbox")).not.toBeInTheDocument();
  await expect.element(page.getByText("Estate email")).not.toBeInTheDocument();
});
