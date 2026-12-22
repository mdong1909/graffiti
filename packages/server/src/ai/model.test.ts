import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import {
  buildGeminiRequest,
  extractModelText,
  generateStructured,
  parseGeminiResponse,
} from "./model.ts";

const ZAnswerSchema = z.object({
  names: z.array(z.string()),
  role: z.enum(["SIGNER", "CC"]).optional().default("SIGNER"),
});

const geminiReply = (text: string) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

describe("buildGeminiRequest", () => {
  it("sends images as base64 inline data and asks for JSON matching the schema", () => {
    const request = buildGeminiRequest({
      system: "be brief",
      schema: ZAnswerSchema,
      temperature: 0.5,
      messages: [
        {
          role: "user",
          parts: [
            { type: "text", text: "read this" },
            { type: "image", mimeType: "image/jpeg", data: new Uint8Array([104, 105]) },
          ],
        },
      ],
    });

    expect(request.systemInstruction).toEqual({ parts: [{ text: "be brief" }] });
    expect(request.contents).toEqual([
      {
        role: "user",
        parts: [{ text: "read this" }, { inlineData: { mimeType: "image/jpeg", data: "aGk=" } }],
      },
    ]);
    expect(request.generationConfig.responseMimeType).toBe("application/json");
    expect(request.generationConfig.responseJsonSchema).toMatchObject({
      type: "object",
      required: ["names"],
    });
  });
});

describe("extractModelText", () => {
  it("joins the text parts of the first candidate", () => {
    const response = parseGeminiResponse({
      candidates: [{ content: { parts: [{ text: '{"a"' }, { text: ":1}" }] } }],
    });

    expect(extractModelText(response)).toBe('{"a":1}');
  });
});

describe("parseGeminiResponse", () => {
  it("rejects a reply with no candidates, as a blocked prompt returns", () => {
    expect(() => parseGeminiResponse({ candidates: [] })).toThrow("no answer");
    expect(() => parseGeminiResponse("nope")).toThrow("no answer");
  });
});

const run = (reply: unknown) =>
  generateStructured({
    runModel: async () => await Promise.resolve(parseGeminiResponse(reply)),
    system: "x",
    schema: ZAnswerSchema,
    temperature: 0,
    messages: [{ role: "user", parts: [{ type: "text", text: "hi" }] }],
  });

describe("generateStructured", () => {
  it("parses the answer with the schema and applies its defaults", async () => {
    await expect(run(geminiReply('{"names":["Ann"]}'))).resolves.toEqual({
      names: ["Ann"],
      role: "SIGNER",
    });
  });

  it("rejects an answer that does not match the schema", async () => {
    await expect(run(geminiReply('{"names":"Ann"}'))).rejects.toThrow("invalid answer");
  });

  it("rejects an answer that is not JSON", async () => {
    await expect(run(geminiReply("Sure! Here you go"))).rejects.toThrow("invalid answer");
  });
});
