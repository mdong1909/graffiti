import { FateRequestError } from "@nkzw/fate";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { useEnvelopeAutosave } from "./use-envelope-autosave.ts";

type Autosave = ReturnType<typeof useEnvelopeAutosave<string>>;

/** The hook, drawn once. Its functions work from then on, without the effects a browser would run. */
const drawAutosave = (
  save: (data: string) => Promise<void>,
  options?: Parameters<typeof useEnvelopeAutosave<string>>[1],
) => {
  let drawn: Autosave | undefined;

  const Editor = () => {
    drawn = useEnvelopeAutosave(save, options);

    return null;
  };

  renderToStaticMarkup(createElement(Editor));

  if (!drawn) {
    throw new Error("The hook wasn't drawn");
  }

  return drawn;
};

/** A server that answers with what's in `answers`, one per save, and accepts everything after them. */
const makeServer = (answers: Array<Error | Promise<void>> = []) => {
  const sent: Array<string> = [];

  return {
    sent,
    save: async (data: string) => {
      const answer = answers[sent.length];

      sent.push(data);

      if (answer instanceof Error) {
        throw answer;
      }

      await answer;
    },
  };
};

const offline = () => new TypeError("Failed to fetch");

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useEnvelopeAutosave", () => {
  it("sends an edit again when its save failed, without another edit", async () => {
    const { sent, save } = makeServer([offline()]);

    drawAutosave(save).triggerSave("moved");
    await vi.advanceTimersByTimeAsync(10_000);

    expect(sent).toEqual(["moved", "moved"]);
  });

  it("waits longer after each failure, up to a minute", async () => {
    const sentAt: Array<number> = [];
    const startedAt = Date.now();

    const autosave = drawAutosave(async () => {
      sentAt.push((Date.now() - startedAt) / 1000);
      throw offline();
    });

    autosave.triggerSave("moved");
    await vi.advanceTimersByTimeAsync(250_000);

    expect(sentAt).toEqual([1, 3, 7, 15, 31, 63, 123, 183, 243]);
  });

  it("replaces the edit that's waiting with a newer one", async () => {
    const { sent, save } = makeServer([offline()]);
    const autosave = drawAutosave(save);

    autosave.triggerSave("first");
    await vi.advanceTimersByTimeAsync(1500);
    autosave.triggerSave("second");
    await vi.advanceTimersByTimeAsync(60_000);

    expect(sent).toEqual(["first", "second"]);
  });

  it("adds a newer edit to the one that failed when each holds only what changed", async () => {
    const { sent, save } = makeServer([offline()]);
    const autosave = drawAutosave(save, { merge: (waiting, next) => `${waiting}+${next}` });

    autosave.triggerSave("title");
    await vi.advanceTimersByTimeAsync(1500);
    autosave.triggerSave("order");
    await vi.advanceTimersByTimeAsync(60_000);

    expect(sent).toEqual(["title", "title+order"]);
  });

  it("sends an edit made during a save only once that one is answered, even when it fails", async () => {
    let lose: (() => void) | undefined;

    const { sent, save } = makeServer([
      new Promise<void>((_, reject) => {
        lose = () => reject(offline());
      }),
    ]);

    const autosave = drawAutosave(save);

    autosave.triggerSave("first");
    await vi.advanceTimersByTimeAsync(1000);
    autosave.triggerSave("second");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sent).toEqual(["first"]);

    lose?.();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sent).toEqual(["first", "second"]);
  });

  it("stops when the server refused it, until the next edit", async () => {
    const { sent, save } = makeServer([new FateRequestError("VALIDATION_ERROR", "Not valid")]);
    const autosave = drawAutosave(save);

    autosave.triggerSave("not valid");
    await vi.advanceTimersByTimeAsync(600_000);
    expect(sent).toEqual(["not valid"]);

    autosave.triggerSave("valid");
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toEqual(["not valid", "valid"]);
  });

  it("rejects a flush while the edit isn't saved, and sends it again at the next", async () => {
    const { sent, save } = makeServer([offline(), offline()]);
    const autosave = drawAutosave(save);

    autosave.triggerSave("moved");
    await vi.advanceTimersByTimeAsync(1000);

    await expect(autosave.flush()).rejects.toThrow("Failed to fetch");
    await expect(autosave.flush()).resolves.toBeUndefined();
    await expect(autosave.flush()).resolves.toBeUndefined();
    expect(sent).toEqual(["moved", "moved", "moved"]);
  });
});
