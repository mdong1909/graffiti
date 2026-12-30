import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { Box } from "@mantine/core";
import { assert, describe, expect, it, vi } from "vite-plus/test";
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
  posted: ReadonlyArray<FileRow> | (() => ReadonlyArray<FileRow>);
  /** Uploaded together, so they share one post, which comes first. */
  album?: ReadonlyArray<FileRow>;
  /** What one file's own request answers, by its id. */
  readFile: (id: string) => object | null;
  address?: string;
  /** False for a server from before posts had files. */
  hasFiles?: boolean;
  /** Up to when the viewer had read, and what each post was last active at. */
  readAt?: number;
  activeAt?: (index: number) => number;
};

/** Home as a client navigation opens it, and how often it read the feed. */
const drawHome = async ({
  posted,
  album = [],
  readFile,
  address = "/",
  hasFiles = true,
  readAt = NOW,
  activeAt = () => NOW,
}: DrawOptions) => {
  const reads: Array<string> = [];
  const getPosted = () => (typeof posted === "function" ? posted() : posted);
  const fate = createAnsweredFate({
    feed: () => {
      reads.push("feed");

      return {
        id: "1",
        loadedAt: NOW,
        readAt,
        newCount: getPosted().filter((_, index) => activeAt(index) > readAt).length,
        posts: listOf([
          ...(album.length > 0 ? [makeAlbum(album)] : []),
          ...getPosted().map((file, index) => {
            const { files, ...post } = { ...makePost(file), activeAt: activeAt(index) };

            return hasFiles ? { ...post, files } : post;
          }),
        ]),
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
    "file.setCategories": () => ({ ...getPosted()[0], categories: ["Lifts"] }),
    "feed.read": ({ upTo }) => {
      reads.push(`read up to ${String(upTo)}`);

      return { id: "1", readAt: Number(upTo), newCount: 0 };
    },
  });
  const team = { ...TEAM, access: { role: EstateMemberRole.AGENT, isAdmin: false } };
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
  isReadOnly: false,
  files: listOf([file]),
});

/** Its events are only the first four, as the server sends them. */
const makeAlbum = (files: ReadonlyArray<FileRow>) => ({
  ...makePost(files[0]),
  id: "album",
  album: `${files.length} files`,
  count: files.length,
  events: files
    .slice(0, 4)
    .flatMap((file, index) => makePost(file).events.map((event) => ({ ...event, id: index + 1 }))),
  files: listOf([...files]),
});

const LIFT = makeFile({
  id: "lift",
  name: "Lift contract",
  hasPreview: true,
  description: "Every lift, twice a year",
});

/** A phone's screen, touch and motion, which the pull needs. */
const becomeTouchPhone = async () => {
  await page.viewport(390, 844);

  const match = window.matchMedia.bind(window);

  vi.stubGlobal("matchMedia", (query: string) =>
    match(
      query.includes("prefers-reduced-motion")
        ? "not all"
        : query.replace("(pointer: coarse)", "(min-width: 1px)"),
    ),
  );
};

/** Drags one finger down the page from near the top to near the bottom, and lets go. */
const pullAllTheWay = (target: Element) => {
  const send = (type: string, clientY: number) =>
    target.dispatchEvent(
      new TouchEvent(type, {
        touches:
          type === "touchend" ? [] : [new Touch({ identifier: 0, target, clientX: 100, clientY })],
        cancelable: true,
        bubbles: true,
      }),
    );

  send("touchstart", 100);
  send("touchmove", 200);
  send("touchmove", 720);
  send("touchend", 720);
};

describe("home", () => {
  it("clears the pill and the line, and saves it as read, once a pull all the way down snaps back", async () => {
    await becomeTouchPhone();

    const reads = await drawHome({
      posted: ["a", "b", "c", "d"].map((id) => makeFile({ id, name: id, hasPreview: true })),
      readFile: () => null,
      readAt: NOW - 2.5 * 60 * 60 * 1000,
      activeAt: (index) => NOW - index * 60 * 60 * 1000,
    });
    const pill = page.getByRole("button", { name: "3 new posts" });
    const line = page.getByText("New", { exact: true });

    await expect.element(pill).toBeVisible();
    await expect.element(line).toBeInTheDocument();
    await expect.poll(() => document.querySelector("[data-pull-ready]")).not.toBeNull();
    expect(reads).toEqual(["feed"]);

    const heading = document.querySelector("[data-pull-ready]");

    assert(heading);
    pullAllTheWay(heading);
    await expect.poll(() => document.querySelector("[data-bloomed]")).not.toBeNull();
    expect(pill.query()).not.toBeNull();

    await expect.poll(() => pill.query(), { timeout: 4000 }).toBeNull();
    expect(line.query()).toBeNull();
    await expect.poll(() => reads).toEqual(["feed", `read up to ${NOW}`, "feed"]);
  });

  it("shows what was added since after each pull all the way down", async () => {
    await becomeTouchPhone();

    const names = ["Lift contract"];

    const reads = await drawHome({
      posted: () => names.map((name) => makeFile({ id: name, name, hasPreview: true })),
      readFile: () => null,
    });

    await expect.poll(() => document.querySelector("[data-pull-ready]")).not.toBeNull();
    await expect.poll(() => reads).toEqual(["feed", `read up to ${NOW}`]);

    for (const added of ["Pool minutes", "Gate invoice"]) {
      names.unshift(added);
      reads.length = 0;

      const heading = document.querySelector("[data-pull-ready]");

      assert(heading);
      pullAllTheWay(heading);
      await expect
        .element(page.getByRole("article").first())
        .toMatchTextContent(new RegExp(`uploaded ${added}`));
      expect(reads).toEqual([`read up to ${NOW}`, "feed"]);
      await expect.poll(() => document.querySelector("[data-tree]")).toBeNull();
    }
  });

  it("opens a post's file from its picture at once, with its details once they're in", async () => {
    await drawHome({ posted: [LIFT], readFile: () => LIFT });
    await page.getByRole("button", { name: "Open Lift contract" }).first().click();

    const panel = page.getByRole("dialog", { name: "Lift contract" });

    await expect.element(panel).toBeVisible();
    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByText("Every lift, twice a year")).toBeVisible();
    await panel.getByRole("button", { name: "Add tag" }).click();
    await expect.element(page.getByRole("button", { name: "Lifts", exact: true })).toBeVisible();
  });

  it("goes through every file of a post with the arrows, and no further, in the same panel", async () => {
    await page.viewport(1200, 900);

    const album = ["One", "Two", "Three", "Four", "Five"].map((name) =>
      makeFile({ id: name, name, hasPreview: true }),
    );

    await drawHome({
      posted: [LIFT],
      album,
      readFile: (id) => album.find((file) => file.id === id) ?? null,
    });
    await page.getByRole("button", { name: "Open Three" }).click();

    const next = page.getByRole("button", { name: "Next file" });
    const previous = page.getByRole("button", { name: "Previous file" });

    await page.getByRole("button", { name: "Full screen" }).click();
    await next.click();
    await expect.element(page.getByRole("dialog", { name: "Four" })).toBeVisible();
    await next.click();
    await expect.element(page.getByRole("dialog", { name: "Five" })).toBeVisible();
    await expect.element(next).toBeDisabled();
    await expect.element(page.getByRole("button", { name: "Back to the side" })).toBeVisible();

    for (const name of ["Four", "Three", "Two", "One"]) {
      await previous.click();
      await expect.element(page.getByRole("dialog", { name })).toBeVisible();
    }

    await expect.element(previous).toBeDisabled();
  });

  it("has nothing to go to from a file with a post of its own", async () => {
    await drawHome({
      posted: [LIFT, makeFile({ id: "pool", name: "Pool" })],
      readFile: () => LIFT,
    });
    await page.getByRole("button", { name: "Open Lift contract" }).first().click();

    await expect.element(page.getByRole("button", { name: "Next file" })).toBeDisabled();
    await expect.element(page.getByRole("button", { name: "Previous file" })).toBeDisabled();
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

  it("gets the details once it's back online", async () => {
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
    window.dispatchEvent(new Event("online"));
    await expect.element(page.getByText("Every lift, twice a year")).toBeVisible();
  });

  it("closes a file someone else deleted, once the page is looked at again", async () => {
    let isThere = true;

    await drawHome({ posted: [LIFT], readFile: () => (isThere ? LIFT : null) });
    await page.getByRole("button", { name: "Open Lift contract" }).first().click();
    await page.getByText("Details", { exact: true }).click();
    await expect.element(page.getByText("Every lift, twice a year")).toBeVisible();

    isThere = false;
    document.dispatchEvent(new Event("visibilitychange"));
    await expect.poll(() => page.getByRole("dialog").query()).toBeNull();
  });

  it("shows the version there is now of a file replaced since its post was read", async () => {
    await drawHome({ posted: [LIFT], readFile: () => ({ ...LIFT, pdfId: "pdf_newer" }) });

    const picture = page.getByRole("button", { name: "Open Lift contract" }).first();

    await picture.click();
    await expect
      .poll(() => picture.element().querySelector("img")?.getAttribute("src"))
      .toBe("/api/files/preview/pdf_newer");
    await page.getByRole("button", { name: "More actions" }).click();
    await expect
      .element(page.getByRole("menuitem", { name: "Download" }))
      .toHaveAttribute("href", "/api/files/pdf/pdf_newer?download=1");
  });

  it("shows its posts when the server is still the one from before they had files", async () => {
    await drawHome({ posted: [LIFT], readFile: () => null, hasFiles: false });

    await expect.element(page.getByRole("article")).toMatchTextContent(/uploaded Lift contract/);
  });

  it("reads the posts and the open file again after a change, and no other file", async () => {
    const reads = await drawHome({ posted: [LIFT], readFile: () => LIFT });

    await page.getByRole("button", { name: "Open Lift contract" }).first().click();
    await page.getByRole("button", { name: "Add tag" }).click();
    await expect.element(page.getByRole("button", { name: "Lifts", exact: true })).toBeVisible();
    reads.length = 0;
    await page.getByRole("button", { name: "Lifts", exact: true }).click();

    await expect.poll(() => reads.toSorted()).toEqual(["feed", "file lift"]);
  });
});
