import { describe, expect, it } from "vite-plus/test";

import type { TEnvelopeContentMeta } from "../types/envelope-content-meta.ts";
import {
  EnvelopeContentType,
  ZContentTextMetaSchema,
  ZEnvelopeContentMetaSchema,
} from "../types/envelope-content-meta.ts";
import { diffContentChanges } from "./document-audit-logs.ts";

const text = (
  overrides: Record<string, string | number> = {},
  dataContentId: string | null = null,
) => ({
  contentMeta: ZContentTextMetaSchema.parse({
    type: EnvelopeContentType.TEXT,
    page: 1,
    positionX: 10,
    positionY: 20,
    width: 30,
    height: 40,
    text: "Approved",
    color: "#000000",
    ...overrides,
  }),
  dataContentId,
});

const image = (dataContentId: string | null) => ({
  contentMeta: ZEnvelopeContentMetaSchema.parse({
    type: EnvelopeContentType.IMAGE,
    page: 1,
    positionX: 10,
    positionY: 20,
    width: 30,
    height: 40,
  }),
  dataContentId,
});

describe("diffContentChanges", () => {
  it("reports a property which was removed as cleared", () => {
    const { color: _color, ...contentMetaWithoutColour } = text().contentMeta;
    const withoutColour = {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- A row stored before `color` had a default has no colour, which the parsed type can't describe.
      contentMeta: contentMetaWithoutColour as TEnvelopeContentMeta,
      dataContentId: null,
    };

    expect(diffContentChanges(text(), withoutColour)).toEqual([
      { type: "PROPERTY", key: "color", from: "#000000", to: null },
    ]);
  });

  /**
   * The attached image lives alongside the content meta rather than within it, so
   * it is diffed separately to every other property.
   */
  it("reports an attached image", () => {
    expect(diffContentChanges(image(null), image("data_one"))).toEqual([
      { type: "PROPERTY", key: "dataContentId", from: null, to: "data_one" },
    ]);
  });

  it("reports every change in a stable order", () => {
    expect(
      diffContentChanges(text(), text({ positionY: 25, height: 45, text: "Rejected" })),
    ).toEqual([
      { type: "PROPERTY", key: "height", from: 40, to: 45 },
      { type: "PROPERTY", key: "positionY", from: 20, to: 25 },
      { type: "PROPERTY", key: "text", from: "Approved", to: "Rejected" },
    ]);
  });
});
