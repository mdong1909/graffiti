import { describe, expect, it } from "vite-plus/test";

import { createFileUploads } from "./fileUploads.ts";

describe("createFileUploads", () => {
  it("gives files added together one batch, kept when one is sent again, and later ones another", async () => {
    const sent: Array<{ name: string; batchId: string }> = [];
    let isOnline = false;
    const uploads = createFileUploads({
      send: async ({ name }, { batchId }) => {
        sent.push({ name, batchId });

        return name === "b.pdf" && !isOnline ? "Offline" : null;
      },
    });

    await uploads.add([new File([], "a.pdf"), new File([], "b.pdf")]);
    await uploads.add([new File([], "c.pdf")]);
    isOnline = true;
    await uploads.retryFailed();

    const [a, b, c, again] = sent;

    expect(sent.map(({ name }) => name)).toEqual(["a.pdf", "b.pdf", "c.pdf", "b.pdf"]);
    expect(b.batchId).toBe(a.batchId);
    expect(again.batchId).toBe(a.batchId);
    expect(c.batchId).not.toBe(a.batchId);
  });
});
