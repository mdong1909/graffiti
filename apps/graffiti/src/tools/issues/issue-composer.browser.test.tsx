import { isRecording } from "@graffiti/shared/audio/recording.ts";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { IssueComposer } from "./issue-composer";

it("leaves out an uploaded photo that was taken off, and holds the rest while it posts", async () => {
  const posted: Array<ReadonlyArray<string>> = [];
  const posting = holdAnswer();

  renderInBrowser(
    <IssueComposer
      onLink={vi.fn()}
      people={[]}
      sendFile={async ({ name }) => await Promise.resolve(`id of ${name}`)}
      onSend={async (_text, fileIds) => {
        posted.push(fileIds);

        return await posting.promise;
      }}
    />,
  );

  const picker = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  const openPicker = vi.spyOn(picker, "click").mockImplementation(() => {});
  await page.getByRole("button", { name: "Attach" }).click();
  await page.getByRole("menuitem", { name: "Upload new" }).click();
  expect(openPicker).toHaveBeenCalledOnce();
  openPicker.mockRestore();
  await userEvent.upload(picker, [
    new File(["a"], "wrong.png", { type: "image/png" }),
    new File(["b"], "leak.png", { type: "image/png" }),
  ]);

  const post = page.getByRole("button", { name: "Post update" });
  const removeLeak = page.getByRole("button", { name: "Remove leak.png" });

  await expect.element(post).toBeEnabled();
  await page.getByRole("button", { name: "Remove wrong.png" }).click();
  await expect.element(page.getByText("wrong.png")).not.toBeInTheDocument();
  await post.click();

  await expect.poll(() => posted).toEqual([["id of leak.png"]]);
  await expect.element(removeLeak).not.toBeInTheDocument();
  posting.answer(false);
  await expect.element(removeLeak).toBeVisible();
});

it("takes a photo with a phone's camera, and names it by the time", async () => {
  const sent: Array<string> = [];
  const matchMedia = window.matchMedia.bind(window);

  vi.stubGlobal("matchMedia", (query: string) =>
    matchMedia(query === "(pointer: coarse)" ? "all" : query),
  );
  renderInBrowser(
    <IssueComposer
      people={[]}
      sendFile={async ({ name }) => {
        sent.push(name);

        return await Promise.resolve(name);
      }}
      onSend={async () => true}
    />,
  );

  await expect.element(page.getByRole("button", { name: "Take a photo" })).toBeEnabled();
  await userEvent.upload(
    document.querySelector<HTMLInputElement>('input[capture="environment"]')!,
    new File(["a"], "image.jpg", { type: "image/jpeg" }),
  );

  await expect
    .poll(() => sent)
    .toEqual([expect.stringMatching(/^Photo \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.jpg$/)]);
});

it("puts what's said after what's typed, to correct before it's posted", async () => {
  const recordings: Array<File> = [];
  const posted: Array<string> = [];
  const { isMicrophoneOff } = plugInMicrophone();

  renderInBrowser(
    <IssueComposer
      onLink={vi.fn()}
      people={[]}
      writeDown={async (file) => {
        recordings.push(file);

        return await Promise.resolve("The hinge comes on Tuesday.");
      }}
      onSend={async (text) => {
        posted.push(text);

        return await Promise.resolve(true);
      }}
    />,
  );

  const update = page.getByRole("textbox", { name: "Update" });

  await update.fill("They called.");
  await page.getByRole("button", { name: "Say it" }).click();
  await expect.element(page.getByRole("timer")).toHaveTextContent("0:00");
  await expect.element(page.getByRole("button", { name: "Post update" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Stop and write it down" }).click();

  await expect.element(update).toHaveValue("They called. The hinge comes on Tuesday.");
  expect(posted).toEqual([]);
  expect(isMicrophoneOff()).toBe(true);
  // What the server checks before it sends a recording on.
  expect(isRecording(new Uint8Array(await recordings[0].arrayBuffer()))).toBe(true);

  await page.getByRole("button", { name: "Post update" }).click();
  await expect.poll(() => posted).toEqual(["They called. The hinge comes on Tuesday."]);
});

it("turns the microphone off and keeps what's typed when a recording is thrown away", async () => {
  const { isMicrophoneOff } = plugInMicrophone();
  const writeDown = vi.fn(async () => await Promise.resolve("Never"));

  renderInBrowser(
    <IssueComposer onLink={vi.fn()} people={[]} writeDown={writeDown} onSend={async () => true} />,
  );

  const update = page.getByRole("textbox", { name: "Update" });

  await update.fill("They called.");
  await page.getByRole("button", { name: "Say it" }).click();
  await expect.element(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "Discard the recording" }).click();

  await expect.element(update).toHaveValue("They called.");
  await expect.poll(isMicrophoneOff).toBe(true);
  expect(writeDown).not.toHaveBeenCalled();
});

it("says how to allow a blocked microphone, and gives the field back", async () => {
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockRejectedValue(
    new DOMException("Denied", "NotAllowedError"),
  );

  renderInBrowser(<IssueComposer onLink={vi.fn()} people={[]} onSend={async () => true} />);

  await page.getByRole("button", { name: "Say it" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent(
      "The microphone is blocked. Allow it for this site in your browser’s settings.",
    );
  await page.getByRole("button", { name: "Discard the recording" }).click();
  await expect.element(page.getByRole("textbox", { name: "Update" })).toBeVisible();
});

/** A tone in place of a microphone, recorded by the browser's own recorder. */
const plugInMicrophone = () => {
  const context = new AudioContext();
  const tone = context.createOscillator();
  const output = context.createMediaStreamDestination();

  tone.connect(output);
  tone.start();
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(output.stream);

  return {
    isMicrophoneOff: () =>
      output.stream.getTracks().every(({ readyState }) => readyState === "ended"),
  };
};

const holdAnswer = () => {
  const waiting: Array<(isPosted: boolean) => void> = [];

  return {
    promise: new Promise<boolean>((resolve) => {
      waiting.push(resolve);
    }),
    answer: (isPosted: boolean) => waiting.forEach((resolve) => resolve(isPosted)),
  };
};
