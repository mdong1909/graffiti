import type { StartRecording } from "@graffiti/client/audio/recordMicrophone.ts";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import type { IssueUpdateDraft } from "./IssueDraftsDialog.tsx";
import { IssueSpeakDialog } from "./IssueSpeakDialog.tsx";

type DrawOptions = {
  /** Answers each try to write the recording down. */
  onWrite?: (recording: File) => Promise<string>;
  onDraft?: (text: string) => Promise<ReadonlyArray<IssueUpdateDraft> | null>;
  maxSeconds?: number;
};

const drawDialog = async ({
  onWrite = async () => await Promise.resolve("The part comes on Tuesday."),
  onDraft = async () => await Promise.resolve(DRAFTS),
  maxSeconds = 300,
}: DrawOptions = {}) => {
  const posted: Array<IssueUpdateDraft> = [];
  const onClose = vi.fn();
  const discard = vi.fn();

  const record: StartRecording = async () => {
    const { promise, resolve } = Promise.withResolvers<File>();

    return await Promise.resolve({
      file: promise,
      stop: () => resolve(new File(["voice"], "recording")),
      discard,
      readLevel: () => 0.5,
    });
  };

  const { unmount } = await renderInBrowser(
    <IssueSpeakDialog
      issues={[{ id: "lift", number: 1, title: "Fix the lift" }]}
      maxSeconds={maxSeconds}
      maxTitle={100}
      maxText={1000}
      error={null}
      record={record}
      onWrite={onWrite}
      onDraft={onDraft}
      onPost={async (draft) => {
        posted.push(draft);

        return await Promise.resolve(true);
      }}
      onClose={onClose}
    />,
  );

  return { posted, onClose, discard, unmount };
};

const stop = page.getByRole("button", { name: "Draft updates" });
const lift = page.getByRole("group", { name: "Fix the lift" });

it("records as it opens, and posts nothing until a draft is posted", async () => {
  const { posted, onClose } = await drawDialog();

  await expect.element(page.getByRole("timer")).toBeVisible();
  await stop.click();

  await expect.element(page.getByText("The part comes on Tuesday.").first()).toBeVisible();
  await expect.element(lift).toBeVisible();
  expect(posted).toEqual([]);

  await lift.getByRole("button", { name: "Post" }).click();
  await expect.poll(() => posted).toMatchObject([{ issueId: "lift" }]);
  expect(onClose).toHaveBeenCalledOnce();
});

it("tries the same recording again when it couldn't be written down", async () => {
  const sent: Array<File> = [];

  await drawDialog({
    onWrite: async (recording) => {
      sent.push(recording);

      return sent.length === 1
        ? await Promise.reject(new Error("You seem to be offline."))
        : await Promise.resolve("The part comes on Tuesday.");
    },
  });

  await stop.click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("You seem to be offline.");
  await page.getByRole("button", { name: "Try again" }).click();

  await expect.element(lift).toBeVisible();
  expect(sent[1]).toBe(sent[0]);
});

it("keeps the words to correct when no drafts came", async () => {
  const asked: Array<string> = [];

  await drawDialog({
    onDraft: async (text) => {
      asked.push(text);

      return await Promise.resolve(asked.length === 1 ? null : DRAFTS);
    },
  });

  await stop.click();

  const heard = page.getByRole("textbox", { name: "What it heard" });

  await expect.element(heard).toHaveValue("The part comes on Tuesday.");
  await heard.fill("The part comes on Friday.");
  await page.getByRole("button", { name: "Draft updates" }).click();

  await expect.element(lift).toBeVisible();
  expect(asked).toEqual(["The part comes on Tuesday.", "The part comes on Friday."]);
});

it("stops by itself when the time is up", async () => {
  await drawDialog({ maxSeconds: 1 });

  await expect.element(lift).toBeVisible();
});

it("turns the microphone off when it's closed while recording", async () => {
  const { discard, unmount } = await drawDialog();

  await expect.element(page.getByRole("timer")).toBeVisible();
  await unmount();
  expect(discard).toHaveBeenCalled();
});

const DRAFTS = [{ issueId: "lift", title: "", text: "The part is due on Tuesday." }];
