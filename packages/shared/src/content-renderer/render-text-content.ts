import Konva from "konva";

import { konvaTextFontFamily } from "../field-renderer/field-generic-items.ts";
import { KONVA_TRANSPARENT_FILL } from "../konva/constants.ts";
import { EnvelopeContentType } from "../types/envelope-content-meta.ts";
import {
  renderBoxContent,
  upsertContentGroupChild,
  upsertContentHitRect,
} from "./content-generic-items.ts";
import type { ContentToRender, RenderContentOptions } from "./content-renderer.ts";
import {
  assertContentMetaType,
  isContentEditorGuidesVisible,
  KONVA_CONTENT_GUIDE_STROKE_COLOR,
  KONVA_CONTENT_GUIDE_STROKE_WIDTH,
} from "./content-renderer.ts";

export const renderTextContentElement = (
  content: ContentToRender,
  options: RenderContentOptions,
): Konva.Group => {
  return renderBoxContent(content, options, ({ contentGroup, meta: boxMeta, geometry }) => {
    const meta = assertContentMetaType(boxMeta, EnvelopeContentType.TEXT);

    const contentText = upsertContentGroupChild(
      contentGroup,
      `${content.renderId}-text`,
      () =>
        new Konva.Text({
          name: "content-text",
          listening: false,
        }),
    );

    // Text contents are real document content, so there is no placeholder
    // state: empty text renders as nothing rather than a stand-in.
    const {
      text: textToRender,
      fontSize,
      textAlign,
      verticalAlign,
      lineHeight,
      letterSpacing,
      color,
    } = meta;

    contentText.setAttrs({
      visible: true,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
      width: geometry.width,
      height: geometry.height,
      wrap: "word",
      align: textAlign,
      verticalAlign,
      text: textToRender,
      fontSize,
      fontFamily: konvaTextFontFamily,
      lineHeight,
      letterSpacing,
      fill: color,
    } satisfies Partial<Konva.TextConfig>);

    upsertContentHitRect(contentGroup, content, geometry.width, geometry.height);

    // The text itself gives no indication of the box it is laid out within.
    const boundsRect = upsertContentGroupChild(
      contentGroup,
      `${content.renderId}-bounds-rect`,
      () =>
        new Konva.Rect({
          name: "content-bounds-rect",
          listening: false,
          dash: [6, 4],
          fill: KONVA_TRANSPARENT_FILL,
          strokeScaleEnabled: false,
        }),
    );

    boundsRect.setAttrs({
      visible: isContentEditorGuidesVisible(options),
      x: 0,
      y: 0,
      width: geometry.width,
      height: geometry.height,
      stroke: KONVA_CONTENT_GUIDE_STROKE_COLOR,
      strokeWidth: KONVA_CONTENT_GUIDE_STROKE_WIDTH,
    } satisfies Partial<Konva.RectConfig>);

    // Keep the text above the outline so the dashes never cross the glyphs.
    contentText.moveToTop();
  });
};
