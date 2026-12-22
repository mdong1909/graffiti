import type Konva from "konva";

import type { FieldRenderMode } from "../field-renderer/field-renderer.ts";
import type { EnvelopeContent } from "../records/rows.ts";
import { sortContentsForRender } from "../utils/envelope-content.ts";
import type { ContentImageMap } from "./content-renderer.ts";
import { renderContent } from "./render-content.ts";

type RenderStaticContentsOptions = {
  contents: Array<Pick<EnvelopeContent, "id" | "contentMeta" | "dataContentId">>;
  pageLayer: Konva.Layer;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  mode: FieldRenderMode;

  images?: ContentImageMap;
};

export const renderStaticContents = ({
  contents,
  pageLayer,
  pageWidth,
  pageHeight,
  scale,
  mode,
  images,
}: RenderStaticContentsOptions) => {
  // Rendered in stacking order so the last one is on top. The whole band is
  // then sent beneath the fields, in reverse so the order is preserved.
  const sortedContents = sortContentsForRender(contents, (content) => content.contentMeta.zIndex);
  const contentGroups: Array<Konva.Group> = [];

  for (const content of sortedContents) {
    const { contentGroup } = renderContent(
      {
        renderId: content.id,
        contentMeta: content.contentMeta,
        dataContentId: content.dataContentId,
      },
      {
        pageLayer,
        pageWidth,
        pageHeight,
        scale,
        mode,
        editable: false,
        images,
      },
    );

    // Contents are part of the document, so they never intercept events.
    contentGroup.listening(false);
    contentGroups.push(contentGroup);
  }

  // Contents always sit beneath fields.
  for (const contentGroup of [...contentGroups].reverse()) {
    contentGroup.moveToBottom();
  }
};
