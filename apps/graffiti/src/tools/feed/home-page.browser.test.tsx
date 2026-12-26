import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { Box } from "@mantine/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import HomePage from "../../../pages/(tools)/index";
import { SessionProvider } from "../../client/auth/session";
import { createAnsweredFate, listOf } from "../../client/fate/answer-fate";
import { TeamProvider } from "../../client/team/team-provider";
import { loadExamplePdf, PageWithoutServer } from "../esignature/testing/browser-page";
import { SESSION, TEAM } from "../esignature/testing/draw-editor";
import { EstateUploads } from "../files/file-upload";
import { makeFile } from "../files/testing/draw-files-page";
import type { FileRow } from "../files/views";

type DrawOptions = {
  /** Each has a post. */
  posted: ReadonlyArray<FileRow>;
  /** What one file's own request answers, by its id. */
  readFile: (id: string) => object | null;
  address?: string;
};

/** Home as a client navigation opens it, and how often it read the feed. */
const drawHome = async ({ posted, readFile, address = "/" }: DrawOptions) => {
  const reads: Array<string> = [];
  const fate = createAnsweredFate({
    feed: () => {
      reads.push("feed");

      return {
        id: "1",
        loadedAt: NOW,
        readAt: NOW,
        newCount: 0,
        posts: listOf(posted.map(makePost)),
      };
    },
    file: ({ id }) => {
      reads.push(`file ${String(id)}`);

      return readFile(String(id));
    },
    files: () => ({
      id: "1",
      categories: listOf([{ id: "lifts", name: "Lifts", description: "" }]),
    }),
    "file.end": () => ({ ...posted[0], status: "ended" }),
    "feed.read": () => ({ id: "1", readAt: NOW, newCount: 0 }),
  });
  const team = { ...TEAM, access: { role: TeamMemberRole.AGENT, isAdmin: false } };
  const session = { ...SESSION, team };
  const pdf = await loadExamplePdf();

  vi.stubGlobal("fetch", async () => new Response(pdf));

  await renderPageInBrowser(
    <PageWithoutServer fate={fate} address={address}>
      <SessionProvider
        initialSession={session}
        loadSession={async () => session}
        loadTeam={async () => team}
        pathname="/"
      >
        <TeamProvider team={team}>
          <EstateUploads takesDrops={false}>
            <Box component="main" p="md">
              <HomePage status="navigated" snapshot={null} />
            </Box>
          </EstateUploads>
        </TeamProvider>
      </SessionProvider>
    </PageWithoutServer>,
  );

  await expect.element(page.getByRole("article").first()).toBeVisible();

  return reads;
};

const NOW = Date.now();

const makePost = (file: FileRow) => ({
  id: `post_${file.id}`,
  activeAt: NOW,
  isOwn: false,
  album: null,
  count: 1,
  events: [
    {
      id: 1,
      kind: "files.uploaded",
      actorName: "Ann",
      actorImageId: null,
      title: file.name,
      sentence: "{actor} uploaded {target}",
      detail: null,
      href: `/files?file=${file.id}`,
      at: NOW,
    },
  ],
  reactions: [],
  comments: [],
  canComment: true,
  files: listOf([file]),
});

const LIFT = makeFile({
  id: "lift",
  name: "Lift contract",
  hasPreview: true,
  description: "Every lift, twice a year",
  status: "ongoing",
});

describe("home", () => {
  it("opens a post's file from its picture at once, with its details once they're in", async () => {
    await drawHome({ posted: [LIFT], readFile: () => LIFT });
    await page.getByRole("button", { name: "Open Lift contract" }).first().click();

    const panel = page.getByRole("dialog", { name: "Lift contract" });

    await expect.element(panel).toBeVisible();
    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByText("Every lift, twice a year")).toBeVisible();
    await panel.getByRole("button", { name: "Edit categories" }).click();
    await expect.element(page.getByText("Lifts", { exact: true })).toBeVisible();
  });

  it("opens a linked file that's on none of its posts", async () => {
    const minutes = makeFile({ id: "minutes", name: "Old minutes" });

    await drawHome({ posted: [LIFT], readFile: () => minutes, address: "/?file=minutes" });

    await expect.element(page.getByRole("dialog", { name: "Old minutes" })).toBeVisible();
  });

  it("opens nothing for a linked file that's gone or in the trash", async () => {
    const trashed = makeFile({ id: "old", name: "Old minutes", deletedOn: "2026-01-02" });

    const reads = await drawHome({
      posted: [LIFT],
      readFile: () => trashed,
      address: "/?file=old",
    });

    await expect.poll(() => reads).toContain("file old");
    expect(page.getByRole("dialog").query()).toBeNull();
  });

  it("offers another try when the details don't load, with the PDF still open", async () => {
    let isOnline = false;

    await drawHome({
      posted: [LIFT],
      readFile: () => {
        if (!isOnline) {
          throw new Error("offline");
        }

        return LIFT;
      },
    });
    await page.getByRole("button", { name: "Open Lift contract" }).first().click();
    await page.getByText("Details", { exact: true }).click();
    await expect.element(page.getByText("Couldn’t load the details")).toBeVisible();

    isOnline = true;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Every lift, twice a year")).toBeVisible();
  });

  it("reads the posts and the open file again after a change, and no other file", async () => {
    const reads = await drawHome({ posted: [LIFT], readFile: () => LIFT });

    await page.getByRole("button", { name: "Open Lift contract" }).first().click();
    await page.getByText("Details", { exact: true }).click();
    await page.getByRole("button", { name: "Mark ended" }).click();
    reads.length = 0;
    await page.getByRole("dialog").getByRole("button", { name: "Mark ended" }).last().click();

    await expect.poll(() => reads.toSorted()).toEqual(["feed", "file lift"]);
  });
});
