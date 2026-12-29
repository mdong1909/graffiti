import { beforeEach, describe, expect, it } from "vite-plus/test";

import { forgetPictures, isPictureKept, keepPicture } from "../../tools/files/kept-pictures";
import { makeFile } from "../../tools/files/testing/draw-files-page";
import { createAnsweredFate, listOf } from "../fate/answer-fate";
import { loadFiles, loadHome } from "./load-pictures";

const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";

/** The files whose pictures were asked for, since the last test. */
const findAsked = () =>
  performance
    .getEntriesByType("resource")
    .flatMap(({ name }) => name.split("/api/files/preview/")[1] ?? [])
    .toSorted();

beforeEach(() => {
  forgetPictures();
  // The browser stops listing requests once it has 250, which loading the test's own modules can use up.
  performance.clearResourceTimings();
});

const PLAN = makeFile({ id: "plan", name: "Plan", hasPreview: true });
const TRASHED = makeFile({
  id: "trashed",
  name: "Trashed",
  hasPreview: true,
  deletedOn: "2026-01-02",
});
const PLAIN = makeFile({ id: "plain", name: "Plain", hasPreview: false });

describe("loadFiles", () => {
  it("loads the pictures of the tiles, and none for a file in the trash or without one", async () => {
    await loadFiles(
      createAnsweredFate({
        files: () => ({
          id: "files",
          files: listOf([TRASHED, PLAIN, PLAN]),
          categories: listOf([]),
        }),
      }),
    );

    await expect.poll(findAsked).toEqual(["pdf_plan?for=tile"]);
  });
});

describe("loadHome", () => {
  it("loads only the pictures an album shows", async () => {
    const files = ["a", "b", "c", "d", "e"].map((id) =>
      makeFile({ id, name: id, hasPreview: true }),
    );

    await loadHome(
      createAnsweredFate({
        feed: () => ({
          id: "1",
          loadedAt: 0,
          readAt: 0,
          newCount: 0,
          posts: listOf([
            {
              id: "post",
              activeAt: 0,
              isOwn: false,
              album: null,
              count: files.length,
              issue: null,
              state: null,
              events: files.map(({ id }) => ({ id, href: `/files?file=${id}` })),
              reactions: [],
              comments: [],
              canComment: true,
              isReadOnly: false,
              files: listOf(files),
            },
          ]),
        }),
      }),
    );

    await expect.poll(findAsked).toEqual(["pdf_a", "pdf_b", "pdf_c", "pdf_d"]);
  });
});

describe("keepPicture", () => {
  it("keeps a picture until it's told to forget, as when the session ends", async () => {
    keepPicture(PICTURE);
    await expect.poll(() => isPictureKept(PICTURE)).toBe(true);

    forgetPictures();
    expect(isPictureKept(PICTURE)).toBe(false);
  });

  it("asks again for one that didn't load", async () => {
    keepPicture("/api/files/preview/late");

    // It's forgotten only once the browser says it failed.
    await expect
      .poll(() => {
        keepPicture("/api/files/preview/late");

        return findAsked().length;
      })
      .toBeGreaterThan(1);
  });
});
