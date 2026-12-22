import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import {
  parseEnvelopeUploadForm,
  parseEnvelopeUploadPayload,
  parseUploadFile,
  readUploadForm,
} from "./upload-form.server";

const formOf = (entries: Record<string, string>) => {
  const form = new FormData();

  for (const [key, value] of Object.entries(entries)) {
    form.append(key, value);
  }

  return form;
};

const invalidBody = expect.objectContaining({
  code: AppErrorCode.INVALID_BODY,
});

describe("parseEnvelopeUploadForm", () => {
  it("refuses a body without a team", () => {
    expect(() => parseEnvelopeUploadForm(formOf({}))).toThrow(invalidBody);
    expect(() => parseEnvelopeUploadForm(formOf({ teamId: "abc" }))).toThrow(invalidBody);
  });
});

describe("parseEnvelopeUploadPayload", () => {
  const schema = z.object({
    title: z.string().min(1),
  });

  it("reads the JSON payload against the schema", () => {
    expect(parseEnvelopeUploadPayload(formOf({ payload: '{"title":"Contract"}' }), schema)).toEqual(
      {
        title: "Contract",
      },
    );
  });

  it("refuses a payload that is missing, not JSON or does not match", () => {
    expect(() => parseEnvelopeUploadPayload(formOf({}), schema)).toThrow(invalidBody);
    expect(() => parseEnvelopeUploadPayload(formOf({ payload: "{title" }), schema)).toThrow(
      invalidBody,
    );
    expect(() => parseEnvelopeUploadPayload(formOf({ payload: '{"title":""}' }), schema)).toThrow(
      invalidBody,
    );
  });
});

describe("parseUploadFile", () => {
  it("returns the file part when it fits", () => {
    const form = new FormData();
    form.append("file", new File(["abc"], "a.pdf"));

    expect(parseUploadFile(form, 3, "too large").name).toBe("a.pdf");
  });

  it("refuses a missing file, a text part and a file over the limit", () => {
    const tooLarge = new FormData();
    tooLarge.append("file", new File(["abcd"], "a.pdf"));

    expect(() => parseUploadFile(formOf({}), 3, "too large")).toThrow(invalidBody);
    expect(() => parseUploadFile(formOf({ file: "abc" }), 3, "too large")).toThrow(invalidBody);
    expect(() => parseUploadFile(tooLarge, 3, "too large")).toThrow(invalidBody);
  });
});

describe("readUploadForm", () => {
  it("refuses a body that is not multipart form data", async () => {
    const request = new Request("http://localhost/upload", {
      method: "POST",
      body: '{"teamId":1}',
      headers: {
        "content-type": "application/json",
      },
    });

    await expect(readUploadForm(request)).rejects.toThrow(invalidBody);
  });
});
