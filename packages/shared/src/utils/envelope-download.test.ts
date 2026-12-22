import { afterEach, describe, expect, it } from "vite-plus/test";

import { setConfigSource } from "./config.ts";
import {
  getDataContentImageUrl,
  getDocumentDataUrl,
  getEnvelopeItemPdfUrl,
} from "./envelope-download.ts";

const envelopeItem = {
  id: "envelope_item_1",
  envelopeId: "envelope_1",
};

afterEach(() => {
  setConfigSource(() => ({}));
});

describe("getDocumentDataUrl", () => {
  it("returns a path on the page origin, not the APP_URL host", () => {
    setConfigSource(() => ({ APP_URL: "http://localhost:3000" }));

    expect(
      getDocumentDataUrl({
        envelopeId: "envelope_1",
        envelopeItemId: "envelope_item_1",
        documentDataId: "data_1",
        token: undefined,
        version: "current",
      }),
    ).toBe(
      "/api/files/envelope/envelope_1/envelopeItem/envelope_item_1/dataId/data_1/current/item.pdf",
    );
  });

  it("keeps the sub-path the app is served under", () => {
    setConfigSource(() => ({ APP_URL: "https://example.com/ESign" }));

    expect(
      getDocumentDataUrl({
        envelopeId: "envelope_1",
        envelopeItemId: "envelope_item_1",
        documentDataId: "data_1",
        token: "recipient_token",
        version: "current",
      }),
    ).toBe(
      "/ESign/api/files/token/recipient_token/envelope/envelope_1/envelopeItem/envelope_item_1/dataId/data_1/current/item.pdf",
    );
  });
});

describe("getEnvelopeItemPdfUrl", () => {
  it("returns paths on the page origin for views and downloads", () => {
    setConfigSource(() => ({ APP_URL: "http://localhost:3000" }));

    expect(getEnvelopeItemPdfUrl({ type: "view", envelopeItem, token: undefined })).toBe(
      "/api/files/envelope/envelope_1/envelopeItem/envelope_item_1",
    );
    expect(
      getEnvelopeItemPdfUrl({
        type: "download",
        envelopeItem,
        token: "recipient_token",
        version: "signed",
      }),
    ).toBe("/api/files/token/recipient_token/envelopeItem/envelope_item_1/download/signed");
  });
});

describe("getDataContentImageUrl", () => {
  it("returns a path on the page origin", () => {
    setConfigSource(() => ({ APP_URL: "http://localhost:3000" }));

    expect(
      getDataContentImageUrl({
        envelopeId: "envelope_1",
        dataContentId: "content_1",
        token: undefined,
      }),
    ).toBe("/api/files/envelope/envelope_1/dataContent/content_1/image");
  });
});
