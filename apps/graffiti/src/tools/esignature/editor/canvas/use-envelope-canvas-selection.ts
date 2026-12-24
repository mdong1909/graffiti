import { useLatestRef } from "@graffiti/client/hooks/use-latest-ref.ts";
import { boundTransformerBoxToPage } from "@graffiti/shared/konva/transformer.ts";
import { getRecipientCanvasColors } from "@graffiti/shared/recipient-colors.ts";
import Konva from "konva";
import type { Transformer } from "konva/lib/shapes/Transformer";
import { useRef, useState } from "react";

import { FIELD_GROUP_NAME } from "./envelope-canvas-types";

// Stable, so clearing an empty selection renders nothing again.
const NO_GROUPS: Array<Konva.Group> = [];

const TRANSFORMER_ANCHOR_HIT_STROKE_PX = 24;

type UseEnvelopeCanvasSelectionOptions = {
  onChange: (selectedGroups: Array<Konva.Group>) => void;
};

/**
 * The exposed functions are stable and read their options through refs, so
 * they are safe to call from Konva handlers bound once at stage creation.
 */
export const useEnvelopeCanvasSelection = ({ onChange }: UseEnvelopeCanvasSelectionOptions) => {
  const transformerRef = useRef<Transformer | null>(null);

  const [selectedGroups, setSelectedGroups] = useState(NO_GROUPS);

  const [isTransforming, setIsTransforming] = useState(false);

  const onChangeRef = useLatestRef(onChange);

  const selectedGroupsRef = useLatestRef(selectedGroups);

  /**
   * The handles straddle the selected field's edges, so any field stacked above
   * the transformer hides part of them and takes their clicks. Rendering
   * appends new fields on top, so each reconcile calls this afterwards.
   */
  const refreshTransformer = () => {
    const transformer = transformerRef.current;

    if (!transformer) {
      return;
    }

    transformer.moveToTop();
    transformer.forceUpdate();
  };

  const applySelection = (groups: Array<Konva.Group>) => {
    const transformer = transformerRef.current;

    transformer?.nodes(groups);

    if (groups.length === 1) {
      groups[0].moveToTop();
    }

    // Above the field just raised, so its handles stay visible and clickable.
    transformer?.moveToTop();

    setSelectedGroups(groups);
    onChangeRef.current(groups);
  };

  const select = (nodes: Array<Konva.Node>) => {
    const groups = nodes.filter(
      (node): node is Konva.Group =>
        node instanceof Konva.Group &&
        node.hasName(FIELD_GROUP_NAME) &&
        Boolean(node.getStage()) &&
        Boolean(node.getParent()),
    );

    applySelection(groups.length > 0 ? groups : NO_GROUPS);
  };

  const toggle = (node: Konva.Node) => {
    const currentNodes = transformerRef.current?.nodes() ?? [];
    const isAlreadySelected = currentNodes.includes(node);

    select(
      isAlreadySelected
        ? currentNodes.filter((current) => current !== node)
        : [...currentNodes, node],
    );
  };

  const clear = () => {
    applySelection(NO_GROUPS);
  };

  const isSelected = (node: Konva.Node) => {
    return (transformerRef.current?.nodes() ?? []).includes(node);
  };

  /**
   * The stage is destroyed and rebuilt whenever the page is rescaled (e.g.
   * zooming), which leaves the selection holding detached nodes: the handles
   * disappear, the action bar positions itself from an empty rect, and the
   * next reconcile drops the selection altogether. Groups keep their render
   * ID across the rebuild, so the equivalent new groups are selected instead.
   */
  const reattachSelection = (layer: Konva.Layer) => {
    const selectedIds = new Set(selectedGroupsRef.current.map((group) => group.id()));

    if (selectedIds.size === 0) {
      return;
    }

    select(layer.find(`.${FIELD_GROUP_NAME}`).filter((group) => selectedIds.has(group.id())));
  };

  const attach = (layer: Konva.Layer) => {
    const selectionColor = getRecipientCanvasColors("green").baseRing;

    const transformer = new Konva.Transformer({
      rotateEnabled: false,
      keepRatio: false,
      borderStroke: selectionColor,
      anchorStroke: selectionColor,
      ignoreStroke: true,
      flipEnabled: false,
      anchorStyleFunc: (anchor) => {
        // The stage is scaled to the page, so the hit area is divided by that
        // scale to stay a constant size on screen.
        const stageScale = layer.getStage()?.scaleX() ?? 1;

        anchor.hitStrokeWidth(TRANSFORMER_ANCHOR_HIT_STROKE_PX / stageScale);
      },
      boundBoxFunc: (oldBox, newBox) => {
        // Boxes are in absolute stage coordinates and the stage is the page.
        const stage = layer.getStage();

        if (!stage) {
          return newBox;
        }

        const page = { width: stage.width(), height: stage.height() };

        const bounded = boundTransformerBoxToPage(newBox, page);

        if (bounded.width < 30 || bounded.height < 20) {
          return oldBox;
        }

        return bounded;
      },
    });

    layer.add(transformer);

    // Konva fires transform events directly on the transformer and its nodes
    // without bubbling, so they cannot be observed on the stage.
    transformer.on("transformstart", () => setIsTransforming(true));
    transformer.on("transformend", () => setIsTransforming(false));

    transformerRef.current = transformer;

    return transformer;
  };

  return {
    selectedGroups,
    isTransforming,
    setIsTransforming,
    attach,
    reattachSelection,
    select,
    toggle,
    clear,
    isSelected,
    refreshTransformer,
  };
};

export type EnvelopeCanvasSelectionApi = ReturnType<typeof useEnvelopeCanvasSelection>;
