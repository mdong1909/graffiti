import { IssueStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { revealShortcuts } from "@graffiti/ui/shortcuts";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { act, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { useListView, useRefetch, useRequest, useView, useViews } from "react-fate";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SessionProvider } from "../../client/auth/session";
import { createAnsweredFate, listOf } from "../../client/fate/answer-fate";
import { FramedPage, skipToolDownloads } from "../../client/layouts/testing/framed-page";
import { TeamProvider } from "../../client/team/team-provider";
import type { IssuesPage } from "../../server/fate/server";
import { PageWithoutServer } from "../esignature/testing/browser-page";
import { SESSION, TEAM } from "../esignature/testing/draw-editor";
import { EstateUploads, EstateUploadsNotice } from "../files/file-upload";
import { IssueInbox } from "./issue-inbox";
import { IssuePane } from "./issue-pane";
import { useIssueActions } from "./use-issue-actions";
import { IssueListView, IssueRowView, issuesRequest, IssuesPageView } from "./views";
import type { IssueActivityRow, IssueRow } from "./views";

const NOW = Date.parse("2026-12-26T04:00:00Z");
const OTHER = {
  userId: 99,
  name: "Casey Example",
  isDefaultOwner: true,
  avatarImageId: null,
  vendorId: null,
  vendorName: null,
};
const CONTRACTOR = {
  userId: 77,
  name: "Robin Example",
  isDefaultOwner: false,
  avatarImageId: null,
  vendorId: "up",
  vendorName: "Up Example",
};

type DrawOptions = {
  issues: ReadonlyArray<Partial<IssueRow> & Pick<IssueRow, "id" | "number" | "title">>;
  entries?: IssueActivityRow["entries"];
  links?: Partial<IssueActivityRow>;
  projects?: IssuesPage["projects"];
  /** The ones whose people have access. */
  vendors?: IssuesPage["contractorVendors"];
  isAdmin?: boolean;
  /** Draws it for a contractor, who isn't sent the estate's people, tags or vendors. */
  isContractor?: boolean;
  address?: string;
  answers?: Parameters<typeof createAnsweredFate>[0];
  /** Draws the app's header, sidebar and tabs around it. */
  isFramed?: boolean;
};

const drawIssuesPage = async ({
  issues,
  entries = [],
  links = {},
  projects = [],
  vendors = [{ id: "up", name: "Up Example" }],
  isAdmin = false,
  isContractor = false,
  address = "/issues",
  answers = {},
  isFramed = false,
}: DrawOptions) => {
  let saved = issues.map(makeIssue);
  const writes: Array<string> = [];

  const change = (id: unknown, changes: Partial<IssueRow>) => {
    saved = saved.map((issue) => (issue.id === id ? { ...issue, ...changes } : issue));

    return readIssue(id);
  };

  const readIssue = (id: unknown) => {
    const issue = saved.find((each) => each.id === id);

    return (
      issue && {
        ...issue,
        activity: { entries, files: [], tenders: [], contracts: [], mentionedIn: [], ...links },
      }
    );
  };

  const fate = createAnsweredFate({
    issues: () => ({
      id: "issues",
      issues: listOf(saved),
      members: [
        {
          userId: SESSION.user.id,
          name: SESSION.user.name,
          isDefaultOwner: false,
          avatarImageId: null,
          vendorId: null,
          vendorName: null,
        },
        OTHER,
        CONTRACTOR,
      ],
      categories: [{ id: "lifts", name: "Lifts" }],
      vendorNames: ["Up Example"],
      contractorVendors: vendors,
      projects,
      ...(isContractor && { members: [], categories: [], vendorNames: [], contractorVendors: [] }),
    }),
    issue: ({ id }) => readIssue(id),
    "issue.create": ({ title }) => {
      const issue = makeIssue({ id: "new", number: 50, title: String(title) });

      saved = [...saved, issue];

      return readIssue("new");
    },
    "issue.read": ({ id }) => {
      writes.push(`read ${String(id)}`);

      return change(id, { isUnread: false });
    },
    "issue.update": ({ id, ...changes }) => {
      writes.push(JSON.stringify(changes));

      return change(id, changes);
    },
    ...answers,
  });

  const inbox = (
    <Suspense>
      <Inbox />
    </Suspense>
  );

  skipToolDownloads();

  await drawInApp({
    fate,
    address,
    isAdmin,
    role: isContractor ? EstateMemberRole.CONTRACTOR : EstateMemberRole.COUNCIL,
    children: isFramed ? <FramedPage>{inbox}</FramedPage> : inbox,
  });

  return { writes };
};

type DrawInAppOptions = {
  fate: ReturnType<typeof createAnsweredFate>;
  address?: string;
  isAdmin?: boolean;
  role?: EstateMemberRole;
  children: ReactNode;
};

/** Draws `children` for someone who is signed in, a council member unless `role` says otherwise. */
const drawInApp = async ({
  fate,
  address = "/issues",
  isAdmin = false,
  role = EstateMemberRole.COUNCIL,
  children,
}: DrawInAppOptions) => {
  const team = {
    ...TEAM,
    access: {
      role,
      isAdmin,
    },
  };
  const session = {
    ...SESSION,
    team,
  };

  await renderPageInBrowser(
    <PageWithoutServer fate={fate} address={address}>
      <SessionProvider
        initialSession={session}
        loadSession={async () => session}
        loadTeam={async () => team}
        pathname="/issues"
      >
        <TeamProvider team={team}>
          <TimeProvider clock={{ timeZone: "Asia/Singapore" }} renderedAt={NOW}>
            <EstateUploads takesDrops>
              {children}
              <EstateUploadsNotice />
            </EstateUploads>
          </TimeProvider>
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );
};

const Inbox = () => {
  const { issues } = useRequest(issuesRequest());
  const refetch = useRefetch(issuesRequest());
  const issuesPage = useView(IssuesPageView, issues);
  const [items = []] = useListView(IssueListView, issuesPage?.issues);
  const rows = useViews(
    IssueRowView,
    items.map(({ node }) => node),
  );

  return (
    <IssueInbox
      issues={rows}
      members={issuesPage?.members ?? []}
      categories={issuesPage?.categories ?? []}
      vendorNames={issuesPage?.vendorNames ?? []}
      contractorVendors={issuesPage?.contractorVendors ?? []}
      projects={issuesPage?.projects ?? []}
      onRefresh={async () => {
        await refetch();
      }}
    />
  );
};

const makeIssue = (
  issue: Partial<IssueRow> & Pick<IssueRow, "id" | "number" | "title">,
): IssueRow => ({
  description: "",
  status: IssueStatus.TODO,
  ownerId: OTHER.userId,
  ownerName: OTHER.name,
  dueOn: null,
  isOverdue: false,
  quietDays: null,
  updatedAt: NOW,
  isUnread: false,
  categories: [],
  projectId: null,
  sharedWith: [],
  vendors: [],
  followers: [],
  news: "Casey Example opened it",
  ...issue,
});

const makeEntry = (
  entry: Partial<IssueActivityRow["entries"][number]>,
): IssueActivityRow["entries"][number] => ({
  id: "entry",
  kind: "comment",
  at: NOW,
  byId: OTHER.userId,
  by: OTHER.name,
  byVendor: null,
  text: "",
  earlierTexts: [],
  isEdited: false,
  deletedBy: null,
  isErased: false,
  files: [],
  ...entry,
});

const refuse = () => {
  throw new Error("Refused");
};

const countKeys = () => document.querySelectorAll("kbd").length;

const LIFT = { id: "lift", number: 42, title: "Replace the lift sensor" };

it("reads what is opened, and says when a change is refused, with the old status back", async () => {
  const { writes } = await drawIssuesPage({
    issues: [{ ...LIFT, isUnread: true }],
    answers: { "issue.update": refuse },
  });

  await page.getByRole("button", { name: /Replace the lift sensor.*#42/ }).click();
  await expect.poll(() => writes).toEqual(["read lift"]);

  const issue = page.getByRole("article", { name: LIFT.title });

  await issue.getByRole("button", { name: "Status: To do" }).click();
  await page.getByRole("menuitem", { name: "Done" }).click();

  await expect.element(issue.getByRole("alert")).toBeVisible();
  await expect.element(issue.getByRole("button", { name: "Status: To do" })).toBeVisible();
});

it("shows a new issue even when the list was filtered to something else, ready for the next", async () => {
  await drawIssuesPage({ issues: [{ ...LIFT, status: IssueStatus.DONE }] });

  await page.getByText("Done", { exact: true }).click({ force: true });

  const line = page.getByRole("textbox", { name: "New issue" });

  await line.fill("Fix the pool gate");
  await expect.element(page.getByText("Goes to Casey Example")).toBeVisible();
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await expect.element(page.getByText("Fix the pool gate")).toBeVisible();
  await expect.element(line).toHaveValue("");
  await expect.element(line).toHaveFocus();
});

it("keeps the title typed when it couldn't be added", async () => {
  await drawIssuesPage({ issues: [], answers: { "issue.create": refuse } });

  const line = page.getByRole("textbox", { name: "New issue" });

  await line.fill("Fix the pool gate");
  await page.getByRole("button", { name: "Add", exact: true }).click();

  await expect.element(page.getByRole("alert")).toBeVisible();
  await expect.element(line).toHaveValue("Fix the pool gate");
});

it("saves a due date only once Save is pressed", async () => {
  const { writes } = await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42" });

  await page.getByRole("button", { name: "Add a due date" }).click();
  await page.getByLabelText("Due", { exact: true }).last().fill("2027-01-20");
  expect(writes).toEqual([]);
  await page.getByRole("button", { name: "Save" }).click();

  await expect.poll(() => writes).toEqual(['{"dueOn":"2027-01-20"}']);
  await expect
    .element(page.getByRole("article").getByRole("button", { name: "Jan 20, 2027" }))
    .toBeVisible();
});

it("offers to erase a deleted comment only to an admin, and to edit only its writer's own", async () => {
  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    isAdmin: true,
    entries: [
      makeEntry({ id: "gone", text: "Unit 5 owes money", deletedBy: OTHER.name }),
      makeEntry({ id: "kept", text: "They come on Tuesday" }),
    ],
  });

  await expect.element(page.getByText(/Only admins see this: “Unit 5 owes money”/)).toBeVisible();
  await page.getByRole("button", { name: "More for Casey Example’s deleted comment" }).click();
  await expect.element(page.getByRole("menuitem", { name: "Erase its words…" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Erase its words…" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "More for Casey Example’s comment" }).click();
  await expect.element(page.getByRole("menuitem", { name: "Delete…" })).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: "Edit" })).not.toBeInTheDocument();
});

it("shows only the open issue where there's no room for the list, with a way back", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(700, 800);
  await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42" });

  const list = page.getByRole("textbox", { name: "New issue" });

  await expect.element(page.getByRole("article", { name: LIFT.title })).toBeVisible();
  await expect.element(list).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Back to Issues" }).click();
  await expect.element(list).toBeVisible();

  await page.getByRole("button", { name: /Replace the lift sensor.*#42/ }).click();
  await expect.element(list).not.toBeInTheDocument();
  await userEvent.keyboard("c");
  await expect.element(list).toHaveFocus();
});

it("shows no keys on a phone, even after someone types on it", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(1280, 720);
  await drawIssuesPage({ issues: [], isFramed: true });

  const line = page.getByRole("textbox", { name: "New issue" });

  await expect.element(line).toBeVisible();
  await expect.poll(countKeys).toBeGreaterThan(0);
  await page.viewport(390, 844);
  await expect.poll(countKeys).toBe(0);

  await line.click();
  await userEvent.keyboard("Fix the pool gate{Enter}");
  await page.getByText("Fix the pool gate").first().click();
  await expect.element(page.getByRole("article")).toBeVisible();
  expect(countKeys()).toBe(0);

  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect.element(page.getByText("Sign Out")).toBeVisible();
  expect(page.getByText("Keyboard shortcuts").query()).toBeNull();
  expect(countKeys()).toBe(0);
});

it("keeps an update and its buttons over a phone's keyboard, until someone taps the issue or goes back", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };
  const screen = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 });
  const setKeyboard = (isOpen: boolean) =>
    act(() => {
      // An iPhone slides the page up as well.
      Object.assign(
        screen,
        isOpen ? { height: 508, offsetTop: 90 } : { height: 844, offsetTop: 0 },
      );
      screen.dispatchEvent(new Event("resize"));
    });

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(390, 844);
  vi.stubGlobal("visualViewport", screen);
  await drawIssuesPage({ issues: [LIFT], isFramed: true, address: "/issues?issue=42" });

  const update = page.getByRole("textbox", { name: "Update" });
  const post = page.getByRole("button", { name: "Post update" });
  const around = page.getByRole("article").getByText("Status", { exact: true });
  const press = (type: string) =>
    around.element().dispatchEvent(new PointerEvent(type, { bubbles: true }));
  const tabs = page.getByRole("link", { name: "Files" });
  const readHeight = () => update.element().getBoundingClientRect().height;

  await expect.element(tabs).toBeVisible();
  const restingHeight = readHeight();

  await update.click();
  setKeyboard(true);
  await expect.poll(readHeight).toBeGreaterThan(restingHeight * 2);
  await expect.element(tabs).not.toBeInTheDocument();
  await expect.element(page.getByTestId("app-bar")).not.toBeVisible();

  // Far more than fits.
  await update.fill("The vendor came this morning.\n".repeat(30));
  await expect
    .poll(() => post.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(90 + 508);
  expect(page.getByRole("article").element().getBoundingClientRect().top).toBe(90);

  // The end of the tap that opened the keyboard, then a drag, which scrolls the issue.
  press("pointerup");
  press("pointerdown");
  press("pointercancel");
  await expect.element(update).toHaveFocus();
  press("pointerdown");
  press("pointerup");
  await expect.element(update).not.toHaveFocus();
  await expect.element(update).toHaveValue("The vendor came this morning.\n".repeat(30));

  await update.fill("They called.");
  await update.click();
  await expect.poll(readHeight).toBeGreaterThan(restingHeight * 2);
  // Android's Back closes the keyboard and leaves the field focused.
  setKeyboard(false);
  await expect.element(tabs).toBeVisible();
  await expect.element(update).toHaveFocus();
  await expect.poll(readHeight).toBe(restingHeight);
});

it("says how a tender and a contract stand, and leaves the contract out of the files", async () => {
  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    links: {
      tenders: [
        {
          id: "paint",
          title: "Lobby painting",
          closesOn: "2027-01-05",
          isClosed: false,
          bidCount: 1,
        },
      ],
      contracts: [
        {
          id: "lift",
          name: "Lift contract",
          status: "PENDING",
          signedCount: 1,
          signerCount: 2,
          isYourTurn: false,
          signedOn: null,
        },
        {
          id: "garden",
          name: "Garden contract",
          status: "PENDING",
          signedCount: 1,
          signerCount: 1,
          isYourTurn: false,
          signedOn: null,
        },
      ],
      files: [
        {
          id: "lift",
          name: "Lift contract",
          commentId: null,
          isBid: false,
          isPhoto: false,
          previewId: null,
        },
        {
          id: "quote",
          name: "Quote",
          commentId: null,
          isBid: false,
          isPhoto: false,
          previewId: null,
        },
      ],
    },
  });

  await expect.element(page.getByRole("heading", { name: "Attachments" })).toBeVisible();
  for (const name of ["Lobby painting", "Lift contract", "Quote"]) {
    await expect.element(page.getByRole("button", { name: `Remove ${name}` })).toBeVisible();
  }
  const links = page.getByRole("list", { name: "Tenders and contracts" });

  await expect.element(links.getByText("Closes Jan 5, 2027")).toBeVisible();
  await expect.element(links.getByText("1 bid", { exact: true })).toBeVisible();
  await expect.element(links.getByText("1 of 2 signed")).toBeVisible();
  await expect.element(links.getByText("Signed", { exact: true })).toBeVisible();
  await expect.element(links.getByText("Everyone has signed", { exact: true })).toBeVisible();
  await expect.element(links.getByText("Closes this issue once everyone has signed")).toBeVisible();
  await expect.element(page.getByText("Quote")).toBeVisible();
  expect(page.getByText("Lift contract").elements()).toHaveLength(1);
});

it("posts only the drafts someone confirms, corrected first", async () => {
  const saved: Array<string> = [];

  await drawIssuesPage({
    issues: [LIFT],
    answers: {
      "issue.draft": () => ({
        id: "drafts",
        drafts: JSON.stringify([
          { issueId: LIFT.id, title: "", text: "The sensor comes on Tuesday." },
          { issueId: null, title: "Repair the swing", text: "A chain broke." },
        ]),
      }),
      "issue.comment": ({ id, text }) => {
        saved.push(`${String(id)}: ${String(text)}`);

        return { id };
      },
      "issue.create": ({ title }) => {
        saved.push(String(title));

        return { id: "new" };
      },
    },
  });

  await page.getByRole("button", { name: "Paste an email or chat" }).click();
  await page.getByRole("textbox", { name: "Email or chat" }).fill("Hi all, the sensor…");
  await page.getByRole("button", { name: "Draft updates" }).click();

  const update = page.getByRole("group", { name: LIFT.title });

  await update.getByRole("textbox", { name: "Update" }).fill("The sensor comes on Friday.");
  expect(saved).toEqual([]);
  await update.getByRole("button", { name: "Post" }).click();
  await expect.poll(() => saved).toEqual([`${LIFT.id}: The sensor comes on Friday.`]);

  await page.getByRole("button", { name: "Leave out" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  expect(saved).toHaveLength(1);
});

it("keeps what was pasted when the AI couldn't read it", async () => {
  await drawIssuesPage({ issues: [LIFT], answers: { "issue.draft": refuse } });

  await page.getByRole("button", { name: "Paste an email or chat" }).click();

  const pasted = page.getByRole("textbox", { name: "Email or chat" });

  await pasted.fill("Hi all, the sensor…");
  await page.getByRole("button", { name: "Draft updates" }).click();
  await expect.element(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect.element(pasted).toHaveValue("Hi all, the sensor…");
});

const GATE = { id: "gate", number: 43, title: "Fix the pool gate", updatedAt: NOW - 1000 };

it("goes through the list and changes the open issue from the keyboard", async () => {
  const { writes } = await drawIssuesPage({ issues: [LIFT, GATE] });
  const lift = page.getByRole("article", { name: LIFT.title });
  const gate = page.getByRole("article", { name: GATE.title });

  await userEvent.keyboard("j");
  await expect.element(lift).toBeVisible();
  await userEvent.keyboard("j");
  await expect.element(gate).toBeVisible();
  await userEvent.keyboard("k");
  await expect.element(lift).toBeVisible();

  await userEvent.keyboard("i");
  await expect.poll(() => writes).toEqual([JSON.stringify({ ownerId: SESSION.user.id })]);

  await userEvent.keyboard("s");
  await page.getByRole("menuitem", { name: "In progress" }).click();
  await expect.element(lift.getByRole("button", { name: "Status: In progress" })).toBeVisible();

  await userEvent.keyboard("d");
  await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("button", { name: "Save" })).not.toBeInTheDocument();
  await expect.element(lift).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(lift).not.toBeInTheDocument();
});

it("takes an issue with the key its owner menu shows, and closes the menu", async () => {
  const { writes } = await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42" });

  await expect.element(page.getByRole("article", { name: LIFT.title })).toBeVisible();
  await userEvent.keyboard("a");
  await expect.element(page.getByRole("menuitem", { name: /^Take it/ })).toBeVisible();
  await userEvent.keyboard("i");

  await expect.poll(() => writes).toEqual([JSON.stringify({ ownerId: SESSION.user.id })]);
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
});

it("types letters in a field instead of answering them", async () => {
  await drawIssuesPage({ issues: [LIFT, GATE], address: "/issues?issue=42" });

  await userEvent.keyboard("r");

  const update = page.getByRole("textbox", { name: "Update" });

  await expect.element(update).toHaveFocus();
  await expect.element(update).toHaveValue("");
  await userEvent.keyboard("jack is");
  await expect.element(update).toHaveValue("jack is");
  await expect.element(page.getByRole("article", { name: LIFT.title })).toBeVisible();
});

it("leaves the new issue line on Escape, so the other keys answer again", async () => {
  await drawIssuesPage({ issues: [LIFT, GATE], address: "/issues?issue=42" });

  const lift = page.getByRole("article", { name: LIFT.title });
  const line = page.getByRole("textbox", { name: "New issue" });

  await expect.element(lift).toBeVisible();
  await userEvent.keyboard("c");
  await expect.element(line).toHaveFocus();
  await userEvent.keyboard("Broken tap");
  await userEvent.keyboard("{Escape}");

  await expect.element(line).not.toHaveFocus();
  await expect.element(line).toHaveValue("Broken tap");
  await expect.element(lift).toBeVisible();

  await userEvent.keyboard("j");
  await expect.element(page.getByRole("article", { name: GATE.title })).toBeVisible();
  await expect.element(line).toHaveValue("Broken tap");
});

it("shows every control's keys while asked to, and hides them again", async () => {
  await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42" });

  await act(async () => revealShortcuts(true));
  await expect
    .poll(() =>
      page
        .getByRole("tooltip")
        .elements()
        .map((tip) => tip.textContent),
    )
    .toEqual(expect.arrayContaining(["A", "S", "D", "L", "E"]));

  await act(async () => revealShortcuts(false));
  await expect.poll(() => page.getByRole("tooltip").elements()).toHaveLength(0);
});

it("shows what someone else did after 30 seconds, without moving the page or what is being typed", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  onTestFinished(() => void vi.useRealTimers());

  const older = Array.from({ length: 40 }, (_, index) =>
    makeEntry({ id: `old-${index}`, text: `Older update ${index}` }),
  );
  let status: IssueStatus = IssueStatus.TODO;
  let entries = older;
  const readLift = () => makeIssue({ ...LIFT, status });

  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      issues: () => ({
        id: "issues",
        issues: listOf([readLift()]),
        members: [],
        categories: [],
        vendorNames: [],
      }),
      issue: () => ({
        ...readLift(),
        activity: { entries, files: [], tenders: [], contracts: [], mentionedIn: [] },
      }),
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });
  const last = issue.getByText("Older update 39");

  await issue.getByRole("textbox", { name: "Update" }).fill("Half a thought");
  last.element().scrollIntoView();
  await expect.element(last).toBeInViewport();

  status = IssueStatus.DOING;
  entries = [makeEntry({ id: "theirs", text: "The part has come" }), ...older];
  await vi.advanceTimersByTimeAsync(30_000);

  await expect.element(issue.getByText("The part has come")).toBeInTheDocument();
  await expect
    .element(issue.getByRole("button", { name: "Status: In progress" }))
    .toBeInTheDocument();
  await expect.element(last).toBeInViewport();
  await expect
    .element(issue.getByRole("textbox", { name: "Update" }))
    .toHaveValue("Half a thought");
});

it("shows the update that made an issue unread, whether it's open already or opened again", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  onTestFinished(() => void vi.useRealTimers());

  let isUnread = true;
  let updatedAt = NOW;
  let entries = [makeEntry({ id: "first", text: "They come on Monday" })];
  const addUpdate = (id: string, text: string) => {
    isUnread = true;
    updatedAt += 1;
    entries = [makeEntry({ id, text, at: updatedAt }), ...entries];
  };
  const readLift = () => ({
    ...makeIssue({ ...LIFT, isUnread, updatedAt }),
    activity: { entries, files: [], tenders: [], contracts: [], mentionedIn: [] },
  });
  const gate = {
    ...makeIssue({ id: "gate", number: 43, title: "Fix the gate" }),
    activity: { entries: [], files: [], tenders: [], contracts: [], mentionedIn: [] },
  };

  await drawIssuesPage({
    issues: [LIFT],
    answers: {
      issues: () => ({
        id: "issues",
        issues: listOf([readLift(), gate]),
        members: [],
        categories: [],
        vendorNames: [],
      }),
      issue: ({ id }) => (id === gate.id ? gate : readLift()),
      "issue.read": () => {
        isUnread = false;

        return readLift();
      },
    },
  });

  const row = page.getByRole("button", { name: /Replace the lift sensor.*#42/ });
  const issue = page.getByRole("article", { name: LIFT.title });

  // Opened between two refreshes of the list, so the next one comes before the issue's own.
  await vi.advanceTimersByTimeAsync(20_000);
  await row.click();
  await expect.element(issue.getByText("They come on Monday")).toBeInTheDocument();
  await expect.poll(() => isUnread).toBe(false);

  addUpdate("second", "They came early");
  await vi.advanceTimersByTimeAsync(10_000);
  await expect.element(issue.getByText("They came early")).toBeInTheDocument();
  await expect.poll(() => isUnread).toBe(false);

  // The issue's own refresh, 30 seconds after it was opened, comes before the list's.
  addUpdate("between", "They need a part");
  await vi.advanceTimersByTimeAsync(20_000);
  await expect.element(issue.getByText("They need a part")).toBeInTheDocument();
  await expect.poll(() => isUnread).toBe(false);

  await page.getByRole("button", { name: /Fix the gate.*#43/ }).click();
  await expect.element(issue).not.toBeInTheDocument();

  addUpdate("third", "It works again");
  await row.click();
  await expect.element(issue.getByText("It works again")).toBeInTheDocument();
  await expect.poll(() => isUnread).toBe(false);
});

it("reads an update that comes before the issue was drawn as read", async () => {
  const reads: Array<{ withActivity: boolean }> = [];

  await drawInApp({
    fate: createAnsweredFate({
      issue: () => ({
        ...makeIssue(LIFT),
        activity: { entries: [], files: [], tenders: [], contracts: [], mentionedIn: [] },
      }),
    }),
    children: <PaneNeverDrawnAsRead onRead={(options) => void reads.push(options)} />,
  });

  await expect.poll(() => reads).toEqual([{ withActivity: false }]);

  await page.getByRole("button", { name: "Bring an update" }).click();
  await expect.poll(() => reads).toEqual([{ withActivity: false }, { withActivity: true }]);
});

const PaneNeverDrawnAsRead = ({
  onRead,
}: {
  onRead: (options: { withActivity: boolean }) => void;
}) => {
  const actions = useIssueActions(async () => {});
  const [updatedAt, setUpdatedAt] = useState(NOW);

  return (
    <>
      <button type="button" onClick={() => setUpdatedAt(NOW + 1)}>
        Bring an update
      </button>
      <IssuePane
        issue={makeIssue({ ...LIFT, isUnread: true, updatedAt })}
        issues={[]}
        categories={[]}
        vendorNames={[]}
        contractorVendors={[]}
        projects={[]}
        actions={{ ...actions, read: async (_, options) => onRead(options) }}
        onBack={() => {}}
      />
    </>
  );
};

it("brings the viewer's own update into view", async () => {
  let entries = Array.from({ length: 40 }, (_, index) =>
    makeEntry({ id: `old-${index}`, text: `Older update ${index}` }),
  );
  const readLift = () => ({
    ...makeIssue(LIFT),
    activity: { entries, files: [], tenders: [], contracts: [], mentionedIn: [] },
  });

  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      issue: readLift,
      "issue.comment": ({ text }) => {
        entries = [
          makeEntry({ id: "mine", byId: SESSION.user.id, text: String(text) }),
          ...entries,
        ];

        return readLift();
      },
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });

  await expect.element(issue.getByText("Older update 39")).toBeInTheDocument();
  issue.getByText("Older update 39").element().scrollIntoView();
  await issue.getByRole("textbox", { name: "Update" }).fill("They came today");
  await issue.getByRole("button", { name: "Post update" }).click();

  await expect.element(issue.getByText("They came today")).toBeInViewport();
});

it("tags someone picked after an @, and leaves the viewer out", async () => {
  const sent: Array<string> = [];
  let entries: IssueActivityRow["entries"] = [];

  const readLift = () => ({
    ...makeIssue(LIFT),
    activity: { entries, files: [], tenders: [], contracts: [], mentionedIn: [] },
  });

  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      issue: readLift,
      "issue.comment": ({ text }) => {
        sent.push(String(text));
        entries = [makeEntry({ id: "mine", byId: SESSION.user.id, text: String(text) })];

        return readLift();
      },
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });

  await issue.getByRole("textbox", { name: "Update" }).click();
  await userEvent.keyboard("Ask @");

  const options = page.getByRole("option");

  await expect
    .poll(() => options.elements().map((each) => each.textContent))
    .toEqual([expect.stringContaining(OTHER.name)]);
  await userEvent.keyboard("{Enter}today");
  await issue.getByRole("button", { name: "Post update" }).click();

  await expect.poll(() => sent).toEqual([`Ask @${OTHER.name} today`]);
  await expect
    .poll(() => document.querySelector("[data-mention]")?.textContent)
    .toBe(`@${OTHER.name}`);
});

it("copies the direct issue URL without opening the picker", async () => {
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  onTestFinished(() => {
    write.mockRestore();
  });
  await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42&extra=1" });
  await page.getByRole("button", { name: "Copy issue link" }).click();
  expect(write).toHaveBeenCalledWith(`${window.location.origin}/issues?issue=42`);
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

it("edits the title above the facts on a phone and keeps the description", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };
  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(390, 844);
  const { writes } = await drawIssuesPage({
    issues: [{ ...LIFT, description: "Level 3" }],
    address: "/issues?issue=42",
  });
  const title = page.getByRole("button", { name: "Edit title: Replace the lift sensor" });
  await title.click();
  const field = page.getByRole("textbox", { name: "Title" });
  await expect.element(field).toHaveFocus();
  expect(field.element().getBoundingClientRect().top).toBeLessThan(
    page.getByText("Status", { exact: true }).element().getBoundingClientRect().top,
  );
  await field.fill("Repair the lift");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("article", { name: "Repair the lift" })).toBeVisible();
  expect(writes).toEqual([JSON.stringify({ title: "Repair the lift" })]);
});

it("opens the file and tender picker from the paperclip", async () => {
  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      files: () => ({ id: "files", files: listOf([]), categories: listOf([]) }),
      tenders: () => ({ id: "tenders", tenders: listOf([]) }),
    },
  });
  await page.getByRole("button", { name: "Attach", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add existing" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Search tenders and files" }))
    .toBeVisible();
});

it("adds a description in place, saves on blur and discards a later edit on Escape", async () => {
  const { writes } = await drawIssuesPage({ issues: [LIFT], address: "/issues?issue=42" });
  await page.getByRole("button", { name: "Add description" }).click();
  const field = page.getByRole("textbox", { name: "Description" });
  await field.fill("Door sticks");
  await page.getByRole("textbox", { name: "Update" }).click();
  const description = page.getByRole("button", { name: "Edit description" });
  await expect.element(page.getByText("Door sticks", { exact: true })).toBeVisible();
  await description.click();
  await field.fill("Discard this");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("Door sticks", { exact: true })).toBeVisible();
  expect(writes).toEqual([JSON.stringify({ description: "Door sticks" })]);
});

it("puts a vendor picked by name on the issue, and takes it off again", async () => {
  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      issue: () => withVendors([]),
      "issue.addVendor": ({ vendor }) =>
        withVendors([{ id: "up", name: String(vendor), isShared: false, isTheirs: false }]),
      "issue.removeVendor": () => withVendors([]),
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });

  await issue.getByRole("button", { name: "Add vendor" }).click();
  await page.getByRole("combobox", { name: "Vendor" }).fill("up");
  await page.getByRole("option", { name: "Up Example" }).click();
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await issue.getByRole("button", { name: "Up Example" }).click();
  await expect
    .element(page.getByRole("link", { name: "Up Example" }))
    .toHaveAttribute("href", "/vendors?vendor=up");

  await page.getByRole("button", { name: "Remove Up Example" }).click();
  await expect.element(issue.getByRole("button", { name: "Up Example" })).not.toBeInTheDocument();
});

const withVendors = (vendors: IssueRow["vendors"]) => ({
  ...LIFT,
  vendors,
  sharedWith: vendors.flatMap(({ id, name, isShared }) => (isShared ? { id, name } : [])),
  activity: { entries: [], files: [], tenders: [], contracts: [], mentionedIn: [] },
});

it("says what a vendor will see before it's shared, then that they see it, until it's stopped", async () => {
  const activity = {
    entries: [
      makeEntry({ id: "said", text: "They come on Tuesday" }),
      makeEntry({ id: "gone", deletedBy: OTHER.name }),
    ],
    files: [
      {
        id: "plan",
        name: "Floor plan",
        commentId: null,
        isBid: false,
        isPhoto: false,
        previewId: null,
      },
      {
        id: "bid",
        name: "Rival bid",
        commentId: null,
        isBid: true,
        isPhoto: false,
        previewId: null,
      },
    ],
    tenders: [],
    contracts: [],
    mentionedIn: [],
  };
  const draw = (isShared: boolean) => ({
    ...withVendors([{ id: "up", name: "Up Example", isShared, isTheirs: false }]),
    activity,
  });

  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      issue: () => draw(false),
      "issue.share": () => draw(true),
      "issue.stopSharing": () => draw(false),
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });
  const note = issue.getByText(/Up Example can see this$/);
  const canGiveToContractor = async () => {
    await issue.getByRole("button", { name: "Owner: Casey Example" }).click();
    await expect.element(page.getByRole("menuitem", { name: /Casey Example/ })).toBeVisible();

    const isOffered = page.getByRole("menuitem", { name: /Robin Example \(Up Example\)/ }).query();

    await userEvent.keyboard("{Escape}");

    return isOffered !== null;
  };

  expect(await canGiveToContractor()).toBe(false);
  await issue.getByRole("button", { name: "Share with a vendor" }).click();
  await page.getByRole("menuitem", { name: "Up Example" }).click();

  const dialog = page.getByRole("dialog", { name: "Share with Up Example?" });

  await expect.element(dialog.getByText("1 comment")).toBeVisible();
  await expect.element(dialog.getByText("Floor plan")).toBeVisible();
  await expect.element(dialog.getByText("Rival bid")).not.toBeInTheDocument();
  await expect.element(note).not.toBeInTheDocument();
  await dialog.getByRole("button", { name: "Share", exact: true }).click();

  await expect.element(note).toBeVisible();
  expect(await canGiveToContractor()).toBe(true);

  // The first is among its vendors, the second under Shared with.
  await issue.getByRole("button", { name: "Up Example" }).nth(1).click();
  await page.getByRole("button", { name: "Stop sharing with Up Example" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop sharing" }).click();
  await expect.element(note).not.toBeInTheDocument();
});

it("lists a project's issues, and says who will see one before it moves in", async () => {
  const writes: Array<unknown> = [];
  const project = {
    id: "paint",
    name: "Repainting",
    isClosed: false,
    vendors: [
      { id: "up", name: "Up Example" },
      { id: "down", name: "Down Example" },
    ],
  };
  // Shared with one of its vendors by hand, and seen by another only through the project it leaves.
  const issue = {
    ...withVendors([{ id: "up", name: "Up Example", isShared: true, isTheirs: false }]),
    sharedWith: [
      { id: "old", name: "Old Example" },
      { id: "up", name: "Up Example" },
    ],
    projectId: "old-job",
  };

  await drawIssuesPage({
    issues: [issue, { id: "ramp", number: 43, title: "Paint the ramp", projectId: "paint" }],
    projects: [project],
    address: "/issues?project=paint",
    answers: {
      "issue.setProject": (input) => {
        writes.push(input);

        return { ...issue, projectId: "paint", sharedWith: project.vendors };
      },
      "issue.create": (input) => {
        writes.push(input);

        return makeIssue({ id: "new", number: 50, title: "New", projectId: "paint" });
      },
    },
  });

  await expect.element(page.getByText(/2 vendors can see every issue here$/)).toBeVisible();
  await expect.element(page.getByText("Paint the ramp")).toBeVisible();
  // Only the project over the list says it, not every row under it as well.
  expect(page.getByText("Repainting", { exact: true }).elements()).toHaveLength(1);
  await expect.element(page.getByText(LIFT.title)).not.toBeInTheDocument();
  await page.getByRole("textbox", { name: /New issue/ }).fill("New");
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(writes).toEqual([{ title: "New", projectId: "paint" }]));

  await page.getByRole("button", { name: "Showing: Repainting" }).click();
  await page.getByRole("menuitem", { name: "All issues" }).click();
  await expect.element(page.getByText("Repainting", { exact: true })).toBeVisible();
  await page.getByText(LIFT.title).click();

  const article = page.getByRole("article", { name: LIFT.title });

  await article.getByRole("button", { name: /^Project:/ }).click();
  await page.getByRole("menuitem", { name: "Repainting" }).click();

  const dialog = page.getByRole("dialog", { name: "Move to Repainting?" });

  await expect.element(dialog.getByText(/^People from Down Example will see/)).toBeVisible();
  await expect.element(dialog.getByText(/^Old Example won’t see this issue/)).toBeVisible();
  expect(writes).toHaveLength(1);
  await dialog.getByRole("button", { name: "Move", exact: true }).click();

  await expect.element(article.getByText(/2 vendors can see this$/)).toBeVisible();
  expect(writes.at(-1)).toEqual({ id: "lift", projectId: "paint" });
});

it("says who starts and stops seeing a project's issues before its vendors are saved", async () => {
  const writes: Array<unknown> = [];
  const project = {
    id: "paint",
    name: "Repainting",
    isClosed: false,
    vendors: [{ id: "old", name: "Old Example" }],
  };

  await drawIssuesPage({
    issues: [{ ...LIFT, projectId: "paint" }],
    projects: [project],
    vendors: [
      { id: "old", name: "Old Example" },
      { id: "up", name: "Up Example" },
    ],
    address: "/issues?project=paint",
    answers: {
      "project.update": (input) => {
        writes.push(input);

        return project;
      },
    },
  });

  await page.getByRole("button", { name: "Edit project" }).click();

  const dialog = page.getByRole("dialog", { name: "Edit project" });

  await dialog.getByRole("checkbox", { name: "Up Example" }).click();
  await dialog.getByRole("checkbox", { name: "Old Example" }).click();
  await expect.element(dialog.getByText(/^Up Example will see the 1 issue in it/)).toBeVisible();
  await expect.element(dialog.getByText(/^Old Example will stop seeing its issues/)).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect.element(dialog).not.toBeInTheDocument();
  expect(writes).toEqual([
    {
      id: "paint",
      name: "Repainting",
      isClosed: false,
      addVendorIds: ["up"],
      removeVendorIds: ["old"],
    },
  ]);
});

it("gives a contractor on a phone only the status to change, and whoever is on the issue to tag", async () => {
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(390, 844);

  const { writes } = await drawIssuesPage({
    issues: [
      {
        ...LIFT,
        description: "It opens on its own.",
        dueOn: "2027-01-20",
        categories: [{ id: "lifts", name: "Lifts" }],
        vendors: [{ id: "up", name: "Up Example", isShared: true, isTheirs: false }],
        sharedWith: [
          { id: "down", name: "Down Example" },
          { id: "up", name: "Up Example" },
        ],
        followers: [{ userId: 55, name: "Dana Example" }],
      },
    ],
    entries: [makeEntry({ text: "Ask @Dana Example", byVendor: "Down Example" })],
    links: {
      files: [
        {
          id: "plan",
          name: "Lift plan",
          commentId: null,
          isBid: false,
          isPhoto: false,
          previewId: null,
        },
      ],
    },
    isContractor: true,
    isFramed: true,
    address: "/issues?issue=42",
  });

  const issue = page.getByRole("article", { name: LIFT.title });

  await expect.element(issue.getByRole("link", { name: "Lift plan" })).toBeVisible();
  await expect.element(issue.getByText("It opens on its own.")).toBeVisible();
  await expect.element(issue.getByText(/2 vendors can see this$/)).toBeVisible();
  await expect.element(issue.getByText("Down Example", { exact: true })).toBeVisible();
  await expect.element(issue.getByText("Jan 20, 2027")).toBeVisible();
  await expect.element(issue.getByText("Lifts", { exact: true })).toBeVisible();
  expect(readButtons(issue.element())).toEqual([
    "Back to Issues",
    "Follow",
    "Copy issue link",
    "Status: To do",
    "Attach",
    "2 vendors: Down Example and Up Example",
    "Post update",
  ]);

  await issue.getByRole("textbox", { name: "Update" }).fill("@");
  await expect.element(page.getByRole("option", { name: /Dana Example/ })).toBeVisible();
  expect(page.getByRole("option").elements()).toHaveLength(2);
  await userEvent.keyboard("{Escape}");

  await issue.getByRole("button", { name: "Status: To do" }).click();
  await page.getByRole("menuitem", { name: "Done" }).click();
  await expect.poll(() => writes).toEqual(['{"status":"DONE"}']);

  await issue.getByRole("button", { name: "Back to Issues" }).click();
  await expect.element(page.getByRole("textbox", { name: "New issue" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Mark all read" })).toBeVisible();

  for (const name of ["Filter issues", "Say what’s new", "Paste an email or chat"]) {
    expect(page.getByRole("button", { name }).query()).toBeNull();
  }
});

it("lets a contractor open an issue for a project's vendors or for only the estate", async () => {
  const writes: Array<unknown> = [];
  const concern = {
    id: "new",
    number: 50,
    title: "Peeling paint",
    sharedWith: [{ id: "up", name: "Up Example" }],
  };

  await drawIssuesPage({
    issues: [{ ...LIFT, projectId: "paint" }, concern],
    projects: [
      {
        id: "paint",
        name: "Repainting",
        isClosed: false,
        vendors: [
          { id: "down", name: "Down Example" },
          { id: "up", name: "Up Example" },
        ],
      },
      { id: "past", name: "Old job", isClosed: true, vendors: [{ id: "up", name: "Up Example" }] },
    ],
    isContractor: true,
    address: "/issues?project=paint",
    answers: {
      "issue.create": (input) => {
        writes.push(input);

        return makeIssue(concern);
      },
    },
  });

  const line = page.getByRole("textbox", { name: "New issue" });
  const add = async (title: string) => {
    await line.fill(title);
    await userEvent.keyboard("{Enter}");
  };

  await expect.element(page.getByRole("button", { name: "Edit project" })).not.toBeInTheDocument();
  await expect.element(page.getByText(/2 vendors will see it$/)).toBeVisible();
  await add("Damp");
  await expect.poll(() => writes).toEqual([{ title: "Damp", projectId: "paint" }]);

  await page.getByRole("button", { name: "Open in: Repainting" }).click();
  await expect.element(page.getByRole("menuitem", { name: "Old job" })).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menuitem", { name: "New project…" }))
    .not.toBeInTheDocument();
  await page.getByRole("menuitem", { name: "Only the estate" }).click();
  await expect.element(page.getByText("No other vendor will see it")).toBeVisible();
  await add("A concern");
  await expect.poll(() => writes).toHaveLength(2);
  expect(writes[1]).toEqual({ title: "A concern" });

  // It isn't in the project that was listed, so all of them are, and the next one isn't shown to more people.
  await expect.element(page.getByRole("button", { name: "Showing: All issues" })).toBeVisible();
  await expect.element(page.getByText("No other vendor will see it")).toBeVisible();
  await page.getByText("Peeling paint").click();
  await expect
    .element(page.getByText(/^Only the estate and .*Up Example can see this$/))
    .toBeVisible();
});

const readButtons = (within: Element) =>
  [...within.querySelectorAll("button")].flatMap((button) =>
    button.checkVisibility() ? [button.getAttribute("aria-label") ?? button.textContent] : [],
  );

it("writes an issue's number from its title, and links the ones that are there to see", async () => {
  await drawIssuesPage({
    issues: [
      { ...LIFT, description: "Same cause as #7, near #12-03" },
      { id: "pump", number: 7, title: "Fix the pool pump", status: IssueStatus.DOING },
    ],
    entries: [makeEntry({ text: "@Me, see #7 and #99" })],
    links: { mentionedIn: [{ number: 7, title: "Fix the pool pump", status: IssueStatus.DOING }] },
    address: "/issues?issue=42",
  });

  const issue = page.getByRole("article", { name: LIFT.title });
  const inText = issue.getByRole("link", { name: "#7Fix the pool pump" });

  await expect.element(inText.first()).toBeVisible();
  expect(issue.getByRole("link", { name: /#(12|99)/ }).elements()).toEqual([]);
  await expect
    .element(issue.getByRole("list", { name: "Mentioned in" }).getByText("#7 · In progress"))
    .toBeVisible();

  const update = issue.getByRole("textbox", { name: "Update" });

  await update.fill("As in #pump");
  await expect.element(page.getByRole("option", { name: /Fix the pool pump/ })).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(update).toHaveValue("As in #7\u00A0Fix\u00A0the\u00A0pool\u00A0pump ");

  // What "Copy issue link" copies on the other issue.
  await update.fill(`${window.location.origin}/issues?issue=7`);
  await userEvent.keyboard("{ControlOrMeta>}ax{/ControlOrMeta}");
  await userEvent.paste();
  await expect.element(update).toHaveValue("#7\u00A0Fix\u00A0the\u00A0pool\u00A0pump ");

  // The words around a link still open the description.
  await issue.getByRole("button", { name: "Edit description" }).click();
  await expect
    .element(issue.getByRole("textbox", { name: "Description" }))
    .toHaveValue("Same cause as #7\u00A0Fix\u00A0the\u00A0pool\u00A0pump, near #12-03");
  await userEvent.keyboard("{Escape}");

  await inText.first().click();
  await expect.element(page.getByRole("article", { name: "Fix the pool pump" })).toBeVisible();
});

/** The SHA-256 of "%PDF-". */
const PDF_HASH = "38523c087796e5d5dd1cf9bad1fb026781a838dd9dd2cf8af58b9f6502a46778";

const dropPdf = (type: "dragover" | "drop") => {
  const dataTransfer = new DataTransfer();

  dataTransfer.items.add(new File(["%PDF-"], "Quote.pdf", { type: "application/pdf" }));
  document.body.dispatchEvent(
    new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
  );
};

it("attaches a file dropped anywhere to the open issue, and tries again when only that failed", async () => {
  const attached: Array<unknown> = [];
  let isRefused = true;

  await drawIssuesPage({
    issues: [LIFT],
    address: "/issues?issue=42",
    answers: {
      fileCopy: ({ sha256 }) =>
        sha256 === PDF_HASH ? { id: PDF_HASH, fileId: "quote", name: "Lift quote" } : null,
      "issue.addFile": (input) => {
        if (isRefused) {
          throw new Error("The issue is locked");
        }

        attached.push(input);

        return {
          ...withVendors([]),
          activity: {
            ...withVendors([]).activity,
            files: [
              {
                id: "quote",
                name: "Lift quote",
                commentId: null,
                isBid: false,
                isPhoto: false,
                previewId: null,
              },
            ],
          },
        };
      },
    },
  });

  const issue = page.getByRole("article", { name: LIFT.title });

  await expect.element(issue).toBeVisible();
  dropPdf("dragover");
  await expect
    .element(page.getByText("Drop to attach 1 file to #42", { exact: true }))
    .toBeVisible();
  dropPdf("drop");
  await expect
    .element(page.getByText("It’s in Files, but couldn’t be attached to #42"))
    .toBeVisible();

  isRefused = false;
  await page.getByRole("button", { name: "Retry Quote.pdf" }).click();
  await expect.element(issue.getByRole("link", { name: "Lift quote" })).toBeVisible();
  expect(attached).toEqual([{ id: LIFT.id, fileId: "quote" }]);
});

it("says which vendor will see a file before it's dropped, and offers a plain upload with no issue open", async () => {
  await drawIssuesPage({
    issues: [{ ...LIFT, sharedWith: [{ id: "up", name: "Up Example" }] }],
    address: "/issues?issue=42",
  });

  await expect.element(page.getByRole("article", { name: LIFT.title })).toBeVisible();
  dropPdf("dragover");
  await expect
    .element(page.getByText("Drop to attach 1 file to #42, which Up Example can see"))
    .toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("article", { name: LIFT.title })).not.toBeInTheDocument();
  dropPdf("dragover");
  await expect.element(page.getByText("Drop to upload 1 file")).toBeVisible();
});
