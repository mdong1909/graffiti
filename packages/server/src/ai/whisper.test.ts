import { describe, expect, it } from "vite-plus/test";

import { askWhisper, setWhisper } from "./whisper.ts";

const answerWith = (reply: string) => {
  const sent: Array<Parameters<Parameters<typeof setWhisper>[0]["run"]>[0]> = [];

  setWhisper({
    isOn: () => true,
    run: async (request) => {
      sent.push(request);

      return await Promise.resolve(reply);
    },
  });

  return sent;
};

describe("askWhisper", () => {
  it("sends the recording as base64 with the names to spell, and trims what comes back", async () => {
    const sent = answerWith('{"text":" The gate sticks. "}');

    expect(
      await askWhisper({ audio: new Uint8Array([1, 2, 3]), names: ["Fix the gate", "Lift 2"] }),
    ).toBe("The gate sticks.");
    expect(sent).toMatchObject([
      { audio: "AQID", initial_prompt: "Fix the gate. Lift 2", vad_filter: true },
    ]);
  });

  it("refuses an answer without words in it", async () => {
    answerWith('{"error":"busy"}');

    await expect(askWhisper({ audio: new Uint8Array([1]), names: [] })).rejects.toThrow();
  });
});
