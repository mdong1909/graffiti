import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { closeFeedback } from "@graffiti/shell/feedback/client/index.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { Dialog } from "@graffiti/ui/Dialog";
import { SidePanel } from "@graffiti/ui/SidePanel";
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { PageWithoutServer } from "../../tools/esignature/testing/browser-page";
import { SESSION, TEAM } from "../../tools/esignature/testing/draw-editor";
import { SessionProvider } from "../auth/session";
import { createAnsweredFate } from "../fate/answer-fate";
import { FramedPage, skipToolDownloads } from "./testing/framed-page";
import { UpdatePrompt } from "./update-prompt";

const drawFrame = async (
  { width, height }: { width: number; height: number },
  children: ReactNode = "The page",
  estateSearch?: () => Promise<object>,
  team: Omit<typeof TEAM, "access"> & { access: MemberAccess } = TEAM,
) => {
  const session = { ...SESSION, team };

  onTestFinished(closeFeedback);
  const before = { width: window.innerWidth, height: window.innerHeight };

  onTestFinished(async () => await page.viewport(before.width, before.height));
  await page.viewport(width, height);
  skipToolDownloads();

  await renderPageInBrowser(
    <PageWithoutServer
      fate={createAnsweredFate({
        appVersion: () => ({ id: "app", build: "next" }),
        estateSearch: async ({ query }) => {
          if (estateSearch) {
            return await estateSearch();
          }

          const vendors =
            query === "namey"
              ? [
                  {
                    id: "up",
                    name: "Up Example",
                    about: "Namey McFakerson, namey@example.com",
                    isArchived: false,
                  },
                ]
              : [];

          return {
            id: String(query),
            total: vendors.length,
            tags: [],
            counts: [],
            goTo: null,
            hits: vendors.map((v) => ({
              id: v.id,
              title: v.name,
              subtitle: v.about,
              href: "/vendors?vendor=up",
              group: "Vendors",
            })),
          };
        },
        "search.log": () => ({ id: 1 }),
      })}
    >
      <SessionProvider
        initialSession={session}
        loadSession={async () => session}
        loadTeam={async () => team}
        pathname="/"
      >
        <FramedPage>{children}</FramedPage>
      </SessionProvider>
    </PageWithoutServer>,
  );
};

const WIDE = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844 };

const search = page.getByRole("combobox", { name: "Search", exact: true });
const menuButton = page.getByRole("button", { name: "Menu", exact: true });
const address = page.getByTestId("address");

it("puts the cursor in the search on its shortcut", async () => {
  await drawFrame(WIDE);
  await expect.element(search).toBeVisible();

  await userEvent.keyboard("{ControlOrMeta>}k{/ControlOrMeta}");
  await expect.element(search).toHaveFocus();
});

it("changes the theme from the search", async () => {
  await drawFrame(WIDE);
  await search.fill("dark");
  await page.getByRole("option", { name: "Dark theme" }).click();

  await expect
    .poll(() => document.documentElement.getAttribute("data-mantine-color-scheme"))
    .toBe("dark");
});

it("opens a vendor found by its contact", async () => {
  await drawFrame(WIDE);
  await search.fill("namey");
  await page.getByRole("option", { name: /^Up Example/ }).click();

  await expect.element(address).toHaveTextContent("/vendors?vendor=up");
});

const ISSUE = {
  id: "issue_42",
  title: "Feed pump leaks",
  subtitle: "Issue 42",
  href: "/issues?issue=42",
  group: "Issues",
};

/** Searches the frame for `words`, and gives what lets the server's answer through. */
const searchSlowly = async (words: string, goTo: string | null = null) => {
  const waiting: Array<(answer: object) => void> = [];
  const answered = new Promise<object>((resolve) => {
    waiting.push(resolve);
  });

  await drawFrame(WIDE, "The page", async () => await answered);
  await search.fill(words);

  return () =>
    waiting[0]?.({
      id: words,
      total: 2,
      tags: [],
      counts: [],
      goTo,
      hits: [
        { ...ISSUE, id: "file_1", title: "Feeder plan", href: "/files", group: "Files" },
        ISSUE,
      ],
    });
};

const options = page.getByRole("option");
const readOption = (index: number) => options.elements()[index]?.textContent;

it("puts the record a search names first, so Enter opens it", async () => {
  const answer = await searchSlowly("#42", ISSUE.id);
  answer();

  await expect.poll(() => readOption(0)).toContain("Feed pump leaks");
  await expect.poll(() => options.elements().filter(isIssue).length).toBe(1);
  await userEvent.keyboard("{Enter}");
  await expect.element(address).toHaveTextContent("/issues?issue=42");
});

it("opens the first result after an arrow key pressed before anything was listed", async () => {
  const answer = await searchSlowly("#42", ISSUE.id);

  await userEvent.keyboard("{ArrowDown}");
  answer();
  await expect.poll(() => readOption(0)).toContain("Feed pump leaks");
  await userEvent.keyboard("{Enter}");
  await expect.element(address).toHaveTextContent("/issues?issue=42");
});

it("puts late results above the pages while nobody is choosing", async () => {
  const answer = await searchSlowly("home");

  await expect.poll(() => readOption(0)).toContain("Home");
  answer();
  await expect.poll(() => readOption(0)).toContain("Feeder plan");
});

it("keeps a row still under the pointer when results come late", async () => {
  const answer = await searchSlowly("home");
  const place = page.getByRole("option", { name: /^Home/ });

  await expect.element(place).toBeVisible();
  await place.hover({ position: { x: 20, y: 10 } });
  await place.hover({ position: { x: 40, y: 12 } });
  const { top } = place.element().getBoundingClientRect();

  answer();
  await expect.element(page.getByRole("option", { name: /^Feed pump leaks/ })).toBeVisible();
  expect(place.element().getBoundingClientRect().top).toBe(top);
});

it("opens the row chosen with the arrow keys when results come late", async () => {
  const answer = await searchSlowly("fi");

  await expect.poll(() => readOption(1)).toContain("Profile");
  await userEvent.keyboard("{ArrowDown}");
  answer();
  await expect.element(page.getByRole("option", { name: /^Feed pump leaks/ })).toBeVisible();
  await expect.poll(() => readOption(1)).toContain("Profile");
  await userEvent.keyboard("{Enter}");
  await expect.element(address).toHaveTextContent("/settings");
});

const isIssue = (option: Element) => option.textContent.includes(ISSUE.title);

it("gives the search a phone's whole header while it's used", async () => {
  await drawFrame(PHONE);
  await expect.element(menuButton).toBeVisible();

  await search.click();
  await expect.element(menuButton).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(menuButton).toBeVisible();

  await search.click();
  await search.fill("profile");
  await page.getByRole("option", { name: /^Profile/ }).click();
  await expect.element(address).toHaveTextContent("/settings");
  await expect.element(menuButton).toBeVisible();
});

it("keeps the page shortcuts on a phone, whose header has no room for the tool's name", async () => {
  await drawFrame(PHONE);
  await expect.element(menuButton).toBeVisible();

  await userEvent.keyboard("gf");
  await expect.element(address).toHaveTextContent("/files");
  await expect
    .poll(
      () =>
        page
          .getByRole("banner")
          .getByText("Files", { exact: true })
          .element()
          .getBoundingClientRect().width,
    )
    .toBe(1);
});

it("gives a phone tabs instead of the sidebar", async () => {
  await drawFrame(PHONE);

  const tabs = page.getByRole("navigation", { name: "Main" });

  await expect.element(page.getByTestId("app-sidebar")).not.toBeVisible();
  await tabs.getByRole("link", { name: "Settings" }).click();
  await expect.element(address).toHaveTextContent("/settings");
});

it("puts home, files, then issues first in a phone's tabs and settings last, and marks the alpha tools", async () => {
  await drawFrame(PHONE);

  const tabs = page.getByRole("navigation", { name: "Main" });

  await expect.element(tabs.getByRole("link").nth(0)).toHaveTextContent("Home");
  await expect.element(tabs.getByRole("link").nth(1)).toHaveTextContent("Files");
  await expect.element(tabs.getByRole("link").nth(2)).toHaveTextContent("Issues");
  await expect.element(tabs.getByRole("link").last()).toHaveTextContent("Settings");
  await expect.element(tabs.getByRole("link", { name: "Issues", exact: true })).toBeVisible();
  await expect.element(tabs.getByRole("link", { name: "Alpha Equipment" })).toBeVisible();

  const letter = tabs.getByText("α", { exact: true }).first().element();
  const labelWidth = letter.parentElement?.getBoundingClientRect().width;

  // Half a pixel for rounding: a squeezed badge has no width left for its letter at all.
  expect(labelWidth).toBeGreaterThan(letter.getBoundingClientRect().width - 0.5);

  await expect.element(tabs.getByRole("link", { name: "Home", exact: true })).toBeVisible();
});

it("opens the feedback form on its shortcut, with the errors from before it loaded", async () => {
  await drawFrame(WIDE);
  await expect.element(page.getByRole("button", { name: "Send feedback" })).toBeVisible();

  // oxlint-disable-next-line no-console -- an error the page logged is what the form should carry
  console.error("The list failed");
  await userEvent.keyboard("f");

  const form = page.getByRole("dialog", { name: "Send feedback" });

  await expect.element(form.getByRole("textbox")).toHaveFocus();
  await form.getByRole("button", { name: "What’s sent with it" }).click();
  await expect.element(page.getByText(/console error/)).toBeVisible();
});

it("leaves Ctrl or ⌘ and F to the browser's find", async () => {
  await drawFrame(WIDE);
  await expect.element(page.getByRole("button", { name: "Send feedback" })).toBeVisible();

  const wasTaken: Array<boolean> = [];
  const note = (event: KeyboardEvent) => {
    if (event.key === "f") {
      wasTaken.push(event.defaultPrevented);
    }
  };
  window.addEventListener("keydown", note);
  onTestFinished(() => window.removeEventListener("keydown", note));
  await userEvent.keyboard("{ControlOrMeta>}f{/ControlOrMeta}");

  expect(wasTaken).toEqual([false]);
  await expect.element(page.getByRole("dialog", { name: "Send feedback" })).not.toBeInTheDocument();
});

const CreationDrawer = () => {
  const [opened, setOpened] = useState(true);
  return opened ? (
    <SidePanel title="Create" isModal onClose={() => setOpened(false)}>
      <input aria-label="Title" />
    </SidePanel>
  ) : null;
};

it("types an F in a creation drawer's field, and opens and closes feedback from its buttons", async () => {
  await drawFrame(WIDE, <CreationDrawer />);
  const title = page.getByRole("textbox", { name: "Title" });
  await title.fill("Draft");
  await userEvent.keyboard("f");
  await expect.element(title).toHaveValue("Draftf");
  const form = page.getByRole("dialog", { name: "Send feedback" });
  await expect.element(form).not.toBeInTheDocument();

  const close = page
    .getByRole("dialog", { name: "Create" })
    .getByRole("button", { name: "Close", exact: true });
  close.element().focus();
  await userEvent.keyboard("f");
  await expect.element(form.getByRole("textbox")).toHaveFocus();
  form.getByRole("button", { name: "What’s sent with it" }).element().focus();
  await userEvent.keyboard("f");
  await expect.element(form).not.toBeInTheDocument();
  await expect.element(close).toHaveFocus();
});

it("lets someone dismiss a new version above a creation drawer", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  await drawFrame(
    PHONE,
    <>
      <CreationDrawer />
      <meta name="void-pages-build" content="current" />
      <UpdatePrompt />
    </>,
  );
  await vi.advanceTimersByTimeAsync(120_000);
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect.element(page.getByText("A new version is available")).not.toBeInTheDocument();
  await expect.element(page.getByRole("dialog", { name: "Create" })).toBeVisible();
});

const CreationDialog = () => {
  const [opened, setOpened] = useState(true);
  return (
    <Dialog opened={opened} title="Add email" icon={PlusIcon} onClose={() => setOpened(false)}>
      <input aria-label="Email" />
    </Dialog>
  );
};

it("dismisses feedback on Escape without closing the dialog underneath", async () => {
  await drawFrame(WIDE, <CreationDialog />);
  const email = page.getByRole("textbox", { name: "Email" });
  await email.fill("draft@example.com");
  const close = page
    .getByRole("dialog", { name: "Add email" })
    .getByRole("button", { name: "Close", exact: true });
  close.element().focus();
  await userEvent.keyboard("f");
  const form = page.getByRole("dialog", { name: "Send feedback" });
  await expect.element(form.getByRole("textbox")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(form).not.toBeInTheDocument();
  await expect.element(close).toHaveFocus();
  await expect.element(email).toHaveValue("draft@example.com");
  await userEvent.keyboard("{Escape}");
  await expect.element(email).not.toBeInTheDocument();
});

it("shows the feedback keys in a tooltip instead of on the header button", async () => {
  await drawFrame(WIDE);
  const feedback = page.getByRole("button", { name: "Send feedback" });
  await expect.poll(() => feedback.element().textContent).toBe("Feedback");
  await userEvent.hover(feedback);
  await expect
    .poll(() =>
      page
        .getByRole("tooltip")
        .elements()
        .map((tip) => tip.textContent),
    )
    .toEqual(["F"]);
});

it("gives a contractor only home, Issues, Files and their settings", async () => {
  await drawFrame(PHONE, undefined, undefined, {
    ...TEAM,
    access: { role: EstateMemberRole.CONTRACTOR, isAdmin: false },
  });

  const tabs = page.getByRole("navigation", { name: "Main" }).last().getByRole("link");

  await expect.element(tabs.first()).toBeVisible();
  expect(tabs.elements().map((tab) => tab.getAttribute("href"))).toEqual([
    "/",
    "/files",
    "/issues",
    "/settings",
  ]);
});
