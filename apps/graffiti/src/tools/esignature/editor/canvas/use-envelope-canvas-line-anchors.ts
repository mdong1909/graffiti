import type { TLocalContent } from "@graffiti/client/hooks/use-editor-contents.ts";
import { resolveLineMetaFromPoints } from "@graffiti/shared/content-renderer/content-geometry.ts";
import {
  CONTENT_LINE_NODE_NAME,
  calculateContentLineGeometry,
} from "@graffiti/shared/content-renderer/content-renderer.ts";
import { getRecipientCanvasColors } from "@graffiti/shared/recipient-colors.ts";
import { EnvelopeContentType } from "@graffiti/shared/types/envelope-content-meta.ts";
import Konva from "konva";
import { useEffect, useMemo, useState } from "react";

import { useCurrentEnvelopeEditor } from "~/tools/esignature/editor/envelope-editor-provider";

import type { EnvelopeCanvas } from "./envelope-canvas-types";
import type { EnvelopeCanvasSelectionApi } from "./use-envelope-canvas-selection";

const LINE_ANCHOR_NODE_NAME = "content-line-anchor";

const LINE_ANCHOR_RADIUS = 5;

type UseEnvelopeCanvasLineAnchorsOptions = {
  canvas: EnvelopeCanvas;
  selection: EnvelopeCanvasSelectionApi;
  isEditable: boolean;
  localPageContents: Array<TLocalContent>;
};

/**
 * Lines are move-only within the shared transformer, so the endpoints are
 * edited through these custom anchors instead.
 */
export const useEnvelopeCanvasLineAnchors = ({
  canvas,
  selection,
  isEditable,
  localPageContents,
}: UseEnvelopeCanvasLineAnchorsOptions) => {
  const {
    editorContents: { updateContentByFormId },
  } = useCurrentEnvelopeEditor();

  const { pageLayer, scale, unscaledViewport, scaledViewport } = canvas;
  const { contentGroups: selectedGroups, isTransforming } = selection;

  /**
   * Tracked separately from the selection's `isTransforming` since that would
   * destroy the anchors mid drag (this effect depends on it), whereas this only
   * needs to hide the floating action bar.
   */
  const [isDragging, setIsDragging] = useState(false);

  const selectedLineContent = useMemo((): TLocalContent | null => {
    if (selectedGroups.length !== 1) {
      return null;
    }

    const selectedFormId = selectedGroups[0].id();
    const content = localPageContents.find(({ formId }) => formId === selectedFormId);

    return content?.contentMeta.type === EnvelopeContentType.LINE ? content : null;
  }, [selectedGroups, localPageContents]);

  useEffect(() => {
    const layer = pageLayer.current;

    if (!layer) {
      return;
    }

    const destroyAnchors = () => {
      for (const node of layer.find(`.${LINE_ANCHOR_NODE_NAME}`)) {
        node.destroy();
      }
    };

    destroyAnchors();

    const contentMeta = selectedLineContent?.contentMeta;

    if (
      !selectedLineContent ||
      contentMeta?.type !== EnvelopeContentType.LINE ||
      !isEditable ||
      isTransforming
    ) {
      layer.batchDraw();
      return;
    }

    const geometry = calculateContentLineGeometry(
      contentMeta,
      unscaledViewport.width,
      unscaledViewport.height,
    );

    const findLineNodes = () => {
      const lineGroup = layer.findOne(`#${selectedLineContent.formId}`);

      if (!(lineGroup instanceof Konva.Group)) {
        return null;
      }

      const contentLine = lineGroup.findOne(`.${CONTENT_LINE_NODE_NAME}`);

      if (!(contentLine instanceof Konva.Line)) {
        return null;
      }

      return { lineGroup, contentLine };
    };

    const endpoints = [
      { pointIndex: 0, x: geometry.x + geometry.points[0], y: geometry.y + geometry.points[1] },
      { pointIndex: 2, x: geometry.x + geometry.points[2], y: geometry.y + geometry.points[3] },
    ];

    for (const endpoint of endpoints) {
      const anchor = new Konva.Circle({
        name: LINE_ANCHOR_NODE_NAME,
        x: endpoint.x,
        y: endpoint.y,
        // Compensate for the stage scale so the anchors keep a constant
        // screen size, mirroring the transformer anchors.
        radius: LINE_ANCHOR_RADIUS / scale,
        fill: "#ffffff",
        stroke: getRecipientCanvasColors("green").baseRing,
        strokeWidth: 1.5,
        strokeScaleEnabled: false,
        draggable: true,
        dragBoundFunc: (pos) => ({
          x: Math.max(0, Math.min(scaledViewport.width, pos.x)),
          y: Math.max(0, Math.min(scaledViewport.height, pos.y)),
        }),
      });

      anchor.on("dragstart", () => setIsDragging(true));

      anchor.on("dragmove", () => {
        const lineNodes = findLineNodes();

        if (!lineNodes) {
          return;
        }

        const points = [...lineNodes.contentLine.points()];

        points[endpoint.pointIndex] = anchor.x() - lineNodes.lineGroup.x();
        points[endpoint.pointIndex + 1] = anchor.y() - lineNodes.lineGroup.y();

        lineNodes.contentLine.points(points);

        layer.batchDraw();
      });

      // The reconcile effect re-renders the normalized geometry and recreates
      // the anchors.
      anchor.on("dragend", () => {
        setIsDragging(false);

        const lineNodes = findLineNodes();

        if (!lineNodes) {
          return;
        }

        updateContentByFormId(selectedLineContent.formId, {
          contentMeta: resolveLineMetaFromPoints(
            contentMeta,
            lineNodes.lineGroup.x(),
            lineNodes.lineGroup.y(),
            lineNodes.contentLine.points(),
            unscaledViewport.width,
            unscaledViewport.height,
          ),
        });
      });

      layer.add(anchor);
      anchor.moveToTop();
    }

    layer.batchDraw();

    return () => {
      destroyAnchors();
    };
  }, [
    selectedLineContent,
    isEditable,
    isTransforming,
    localPageContents,
    scale,
    scaledViewport,
    unscaledViewport.width,
    unscaledViewport.height,
    pageLayer,
    updateContentByFormId,
  ]);

  return { isDragging };
};
