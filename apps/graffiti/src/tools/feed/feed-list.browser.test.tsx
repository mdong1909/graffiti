import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { SessionProvider } from "../../client/auth/session";
import { createAnsweredFate } from "../../client/fate/answer-fate";
import { PageWithoutServer } from "../esignature/testing/browser-page";
import { SESSION, TEAM } from "../esignature/testing/draw-editor";
import { makeFile } from "../files/testing/draw-files-page";
import type { FileRow } from "../files/views";
import { FeedList } from "./feed-list";
import type { FeedPostRow } from "./views";

const NOW = Date.now();
const HOUR = 60 * 60 * 1000;
const PAGE_SIZE = 20;

const makePost = (post: Partial<FeedPostRow> & Pick<FeedPostRow, "id">): FeedPostRow => ({
  activeAt: NOW,
  isOwn: false,
  album: null,
  count: 1,
  issue: null,
  state: null,
  events: [
    {
      id: 1,
      kind: "issues.opened",
      actorName: "Ann",
      actorVendor: null,
      actorImageId: null,
      title: `Lease ${post.id}`,
      sentence: "{actor} opened {target}",
      detail: null,
      href: null,
      at: NOW,
    },
  ],
  reactions: [],
  comments: [],
  canComment: true,
  isReadOnly: false,
  sharedWith: [],
  ...post,
});

const makeComment = (id: string, text: string): FeedPostRow["comments"][number] => ({
  id,
  authorName: "Ann",
  authorVendor: null,
  authorImageId: null,
  text,
  fileNames: [],
  at: NOW,
  canDelete: false,
  reactions: [],
});

/** A post about the upload of the file with this id. */
const makeFilePost = (id: string) => {
  const post = makePost({ id });

  return {
    ...post,
    events: post.events.map((event) => ({
      ...event,
      kind: "files.uploaded",
      href: `/files?file=${id}`,
    })),
  };
};

type DrawOptions = {
  posts: ReadonlyArray<FeedPostRow>;
  readAt: number | null;
  newCount: number;
  answers?: Parameters<typeof createAnsweredFate>[0];
  files?: ReadonlyArray<FileRow>;
  linked?: FeedPostRow | null;
  onOpenFile?: (id: string) => void;
};

/** The feed a page of posts at a time, and what it told the server was read. */
const drawFeed = ({
  posts,
  readAt,
  newCount,
  answers = {},
  files = [],
  linked = null,
  onOpenFile = () => {},
}: DrawOptions) => {
  const read: Array<unknown> = [];
  const session = { ...SESSION, team: TEAM };
  const fate = createAnsweredFate({
    "feed.read": ({ upTo }) => {
      read.push(upTo);

      return { id: "1", readAt: Number(upTo), newCount: 0 };
    },
    ...answers,
  });

  const Feed = () => {
    const [count, setCount] = useState(PAGE_SIZE);

    return (
      <FeedList
        linked={linked}
        posts={posts.slice(0, count)}
        loadMore={count < posts.length ? async () => setCount(count + PAGE_SIZE) : null}
        reading={{ loadedAt: NOW, readAt, newCount }}
        files={files}
        onOpenFile={onOpenFile}
      />
    );
  };

  renderInBrowser(
    <PageWithoutServer fate={fate}>
      <SessionProvider
        initialSession={session}
        loadSession={async () => session}
        loadTeam={async () => TEAM}
        pathname="/"
      >
        <Feed />
      </SessionProvider>
    </PageWithoutServer>,
  );

  return read;
};

describe("FeedList", () => {
  // First, since a scroll left over from another test would hide that none is needed.
  it("says it's read when the line is on screen as it opens, in a feed too short to scroll", async () => {
    await page.viewport(1000, 1200);

    const read = drawFeed({
      posts: [makePost({ id: "new" }), makePost({ id: "old", activeAt: NOW - 2 * HOUR })],
      readAt: NOW - HOUR,
      newCount: 1,
    });

    await expect.element(page.getByText("New", { exact: true })).toBeInViewport();
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight);
    await expect.poll(() => read).toEqual([NOW]);
    expect(page.getByRole("button", { name: "1 new post" }).query()).toBeNull();
  });

  it("says it's read when the only new post is the one the address names", async () => {
    const linked = makePost({ id: "linked", activeAt: NOW - HOUR });
    const read = drawFeed({
      linked,
      posts: [linked, makePost({ id: "seen", activeAt: NOW - 3 * HOUR })],
      readAt: NOW - 2 * HOUR,
      newCount: 1,
    });

    await expect.poll(() => read).toEqual([NOW]);
    expect(page.getByText("Lease linked").elements()).toHaveLength(2);
    await expect.element(page.getByText(/new post/)).not.toBeInTheDocument();
  });

  it("goes from the pill to where the viewer left off, though that hasn't loaded, and only then says it's read", async () => {
    const read = drawFeed({
      posts: Array.from({ length: 60 }, (_, index) =>
        makePost({ id: `post_${index}`, activeAt: NOW - index * HOUR }),
      ),
      readAt: NOW - 44.5 * HOUR,
      newCount: 45,
    });
    const line = page.getByText("New", { exact: true });

    await expect.element(page.getByRole("button", { name: "45 new posts" })).toBeVisible();
    expect(line.query()).toBeNull();
    expect(read).toEqual([]);

    await page.getByRole("button", { name: "45 new posts" }).click();
    await expect.element(line).toBeInViewport();
    expect(page.getByRole("button", { name: /new post/ }).query()).toBeNull();
    await expect.poll(() => read).toEqual([NOW]);
  });

  it("has no pill or line when only the viewer has done anything since", async () => {
    const read = drawFeed({
      posts: [
        makePost({ id: "own", isOwn: true }),
        makePost({ id: "old", activeAt: NOW - 2 * HOUR }),
      ],
      readAt: NOW - HOUR,
      newCount: 0,
    });

    await expect.poll(() => read).toEqual([NOW]);
    expect(page.getByRole("article").elements()).toHaveLength(2);
    expect(page.getByText("New", { exact: true }).query()).toBeNull();
    expect(page.getByRole("button", { name: /new post/ }).query()).toBeNull();
  });

  it("shows a comment's photos and opens one, and names only what isn't shown", async () => {
    const opened: Array<string> = [];

    drawFeed({
      onOpenFile: (id) => opened.push(id),
      posts: [
        makePost({
          id: "photos",
          comments: [
            {
              ...makeComment("mixed", ""),
              fileNames: ["Ramp", "Report", "Ramp"],
              photos: [{ id: "file_ramp", name: "Ramp", previewId: "version_ramp" }],
            },
            {
              ...makeComment("only", ""),
              fileNames: ["Wall"],
              photos: [{ id: "file_wall", name: "Wall", previewId: "version_wall" }],
            },
          ],
        }),
      ],
      readAt: null,
      newCount: 0,
    });

    await expect.element(page.getByText("Added Report, Ramp", { exact: true })).toBeVisible();
    expect(page.getByText(/^Added/).elements()).toHaveLength(1);
    await page.getByRole("button", { name: "Open Wall" }).click();
    expect(opened).toEqual(["file_wall"]);
  });

  it("shows the rest of a comment's photos when asked", async () => {
    const names = ["One", "Two", "Three", "Four", "Five", "Six"];

    drawFeed({
      posts: [
        makePost({
          id: "photos",
          comments: [
            {
              ...makeComment("many", ""),
              fileNames: names,
              photos: names.map((name) => ({ id: name, name, previewId: name })),
            },
          ],
        }),
      ],
      readAt: null,
      newCount: 0,
    });

    await expect.element(page.getByText("+2")).toBeVisible();
    expect(page.getByRole("button", { name: "Open Six" }).elements()).toHaveLength(0);
    await page.getByRole("button", { name: "Show all 6 photos" }).click();
    await expect.element(page.getByRole("button", { name: "Open Four" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Open Six" })).toBeVisible();
  });

  it("offers nothing to say on a post that's only to read", async () => {
    drawFeed({
      posts: [makePost({ id: "read", isReadOnly: true, canComment: false })],
      readAt: null,
      newCount: 0,
    });

    await expect.element(page.getByText("Lease read").first()).toBeVisible();
    expect(page.getByRole("button", { name: /React|Comment/ }).query()).toBeNull();
  });

  it("keeps what was typed when a comment can't be saved, and says so", async () => {
    drawFeed({ posts: [makePost({ id: "one" })], readAt: null, newCount: 0 });

    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await userEvent.keyboard("They come on Tuesday{Enter}");

    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(page.getByRole("textbox")).toHaveValue("They come on Tuesday");
  });

  it("loads the pictures of the first posts at once, and the rest as they come near", async () => {
    const names = ["one", "two", "three", "four"];

    drawFeed({
      posts: names.map((id) => makeFilePost(id)),
      readAt: null,
      newCount: 0,
      files: names.map((id) => makeFile({ id, name: id, hasPreview: true })),
    });

    await expect.element(page.getByRole("button", { name: "Open four" })).toBeInTheDocument();

    const loading = names.map(
      (name) =>
        page
          .getByRole("button", { name: `Open ${name}` })
          .element()
          .querySelector("img")?.loading,
    );

    expect(loading).toEqual(["eager", "eager", "eager", "lazy"]);
  });

  it("loads a file's PDF when the pointer rests on its picture", async () => {
    const fetched: Array<unknown> = [];

    vi.stubGlobal("fetch", async (url: unknown) => {
      fetched.push(url);

      return new Response("");
    });

    drawFeed({
      posts: [makeFilePost("lift")],
      readAt: null,
      newCount: 0,
      files: [makeFile({ id: "lift", name: "Lift contract", hasPreview: true })],
    });

    const picture = page.getByRole("button", { name: "Open Lift contract" });

    await expect.element(picture).toBeVisible();
    expect(fetched).toEqual([]);

    await picture.hover();
    await expect.poll(() => fetched).toEqual(["/api/files/pdf/pdf_lift"]);
  });

  it("adds the viewer's reaction to the comment it was picked under, and to no other", async () => {
    const sent: Array<unknown> = [];

    drawFeed({
      posts: [
        makePost({
          id: "one",
          comments: [makeComment("first", "Tuesday?"), makeComment("second", "Yes")],
        }),
      ],
      readAt: null,
      newCount: 0,
      answers: {
        "feedPost.reactToComment": (input) => {
          sent.push(input);

          return { id: "one", reactions: [], comments: [] };
        },
      },
    });

    // The first is the post's own.
    await page.getByRole("button", { name: "Add reaction" }).nth(2).click();
    await page.getByRole("button", { name: "React with 🎉" }).click();

    await expect
      .poll(() => sent)
      .toEqual([{ id: "one", commentId: "second", emoji: "🎉", isOn: true }]);
  });

  it("drops a post with the only comment it was about", async () => {
    const commented = makePost({ id: "commented" });

    drawFeed({
      posts: [
        {
          ...commented,
          events: commented.events.map((event) => ({ ...event, kind: "issues.commented" })),
          comments: [{ ...makeComment("comment_1", "Oops"), canDelete: true }],
        },
        makePost({ id: "other" }),
      ],
      readAt: NOW,
      newCount: 0,
      answers: {
        "feedPost.deleteComment": () => ({ id: "commented", reactions: [], comments: [] }),
      },
    });

    await expect.element(page.getByText("Oops")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: /delete/i }));
    await userEvent.click(page.getByRole("dialog").getByRole("button", { name: "Delete" }));

    await expect.element(page.getByText("Oops")).not.toBeInTheDocument();
    await expect.element(page.getByRole("article")).toHaveLength(1);
  });

  it("draws what happened to a contract on the card of its issue", async () => {
    const [event] = makePost({ id: "contract" }).events;

    drawFeed({
      posts: [
        makePost({
          id: "contract",
          issue: { title: "Get Lift contract signed", href: "/issues?issue=1" },
          state: { label: "In progress", tone: "info" },
          events: [
            {
              ...event,
              id: 2,
              kind: "esignature.signed",
              title: "Lift contract",
              sentence: "{actor} signed {target}",
              href: "/files?file=lift",
            },
            {
              ...event,
              kind: "esignature.sent",
              title: "Lift contract",
              sentence: "{actor} sent {target} to 2 signers",
              href: "/files?file=lift",
            },
          ],
        }),
      ],
      readAt: NOW,
      newCount: 0,
      files: [makeFile({ id: "lift", name: "Lift contract" })],
    });

    await expect
      .element(
        page.getByRole("link", {
          name: /Get Lift contract signed.*Ann sent Lift contract to 2 signers.*In progress/,
        }),
      )
      .toHaveAttribute("href", "/issues?issue=1");
  });

  it("says who a contractor works for, and which vendor reads a comment", async () => {
    const post = makePost({ id: "tiles" });

    drawFeed({
      posts: [
        {
          ...post,
          events: post.events.map((event) => ({ ...event, actorVendor: "Example Consultants" })),
          comments: [{ ...makeComment("one", "Week one"), authorVendor: "Example Consultants" }],
          sharedWith: ["Example Consultants"],
        },
      ],
      readAt: null,
      newCount: 0,
    });

    await expect.element(page.getByText(/\(Example Consultants\)/)).toBeVisible();
    await expect
      .element(page.getByText("Example Consultants", { exact: true }).first())
      .toBeVisible();
    await expect.element(page.getByText(/Example Consultants can see this$/)).toBeVisible();
  });
});
