import { clsx } from "clsx";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useEffect, useEffectEvent } from "react";

import { useCurrentEnvelopeRender } from "~/tools/esignature/viewer/envelope-render-provider";
import type { PageRenderData } from "~/tools/esignature/viewer/envelope-render-provider";
import { usePageRenderer } from "~/tools/esignature/viewer/use-page-renderer";

import { EnvelopeCanvasActionBar } from "./canvas/envelope-canvas-action-bar";
import { EnvelopeCanvasFieldActionButtons } from "./canvas/envelope-canvas-field-action-buttons";
import { EnvelopeCanvasPendingFieldMenu } from "./canvas/envelope-canvas-pending-field-menu";
import { FIELD_GROUP_NAME } from "./canvas/envelope-canvas-types";
import type { EnvelopeCanvas } from "./canvas/envelope-canvas-types";
import { useEnvelopeCanvasFieldsLayer } from "./canvas/use-envelope-canvas-fields-layer";
import { useEnvelopeCanvasMarquee } from "./canvas/use-envelope-canvas-marquee";
import { useEnvelopeCanvasSelection } from "./canvas/use-envelope-canvas-selection";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

import classes from "../viewer/envelope-page-renderer.module.css";

export const EnvelopeEditorFieldsPageRenderer = ({ pageData }: { pageData: PageRenderData }) => {
  const { editorFields, isPlacingItem } = useCurrentEnvelopeEditor();
  const { currentEnvelopeItem } = useCurrentEnvelopeRender();

  const { scale, pageNumber } = pageData;

  const {
    stage,
    pageLayer,
    konvaContainer,
    scaledViewport,
    unscaledViewport,
    areFieldsVisible,
    applyFieldsVisibility,
  } = usePageRenderer(({ stage, pageLayer }) => createPageCanvas(stage, pageLayer), pageData);

  const canvas: EnvelopeCanvas = {
    stage,
    pageLayer,
    scale,
    pageNumber,
    unscaledViewport,
    scaledViewport,
  };

  const selection = useEnvelopeCanvasSelection({
    onChange: (groups) =>
      editorFields.setSelectedField(groups.length === 1 ? groups[0].id() : null),
  });

  const fields = useEnvelopeCanvasFieldsLayer({
    canvas,
    selection,
    areFieldsVisible,
    applyFieldsVisibility,
  });

  const marquee = useEnvelopeCanvasMarquee({
    onSelect: fields.selectInBox,
    onEmptyClick: selection.clear,
  });

  // The action bar and pending menus are DOM elements above the canvas, so a
  // placement click landing on one would press its button as well as placing the
  // item, and by then the button acts on the item just placed (e.g. removing it).
  const clearForPlacement = useEffectEvent(() => {
    if (!isPlacingItem) {
      return;
    }

    fields.clearPending();
    selection.clear();

    pageLayer.current?.batchDraw();
  });

  useEffect(() => {
    clearForPlacement();
  }, [isPlacingItem]);

  function createPageCanvas(currentStage: Konva.Stage, currentPageLayer: Konva.Layer) {
    selection.attach(currentPageLayer);

    fields.renderAll();

    // The stage is rebuilt on zoom, so anything selected beforehand is now
    // pointing at the nodes which were just thrown away.
    selection.reattachSelection(currentPageLayer);

    marquee.bind(currentStage, currentPageLayer);

    currentStage.on("mousedown", (e) => {
      fields.clearPending();

      if (e.target === currentStage) {
        selection.clear();
        currentPageLayer.batchDraw();
      }
    });

    // When an item is dragged, select it automatically.
    const onDragStartOrEnd = (e: KonvaEventObject<Event>) => {
      fields.clearPending();

      if (!e.target.hasName(FIELD_GROUP_NAME)) {
        return;
      }

      selection.setIsTransforming(e.type === "dragstart");

      // Do nothing and allow the transformer to handle it.
      // Required so when multiple items are selected, this won't deselect them.
      if (selection.isSelected(e.target)) {
        return;
      }

      selection.select([e.target]);
    };

    currentStage.on("dragstart", onDragStartOrEnd);
    currentStage.on("dragend", onDragStartOrEnd);

    currentPageLayer.batchDraw();
  }

  if (!currentEnvelopeItem) {
    return null;
  }

  const { selectedGroups, isTransforming } = selection;

  return (
    <>
      {selectedGroups.length > 0 && (
        <EnvelopeCanvasActionBar nodes={selectedGroups} hidden={isTransforming}>
          <EnvelopeCanvasFieldActionButtons
            selectedFieldFormIds={selectedGroups.map((group) => group.id())}
            onDuplicate={fields.duplicateSelected}
            onDuplicateOnAllPages={fields.duplicateSelectedOnAllPages}
            onDelete={fields.deleteSelected}
            onChangeRecipient={fields.changeSelectedRecipient}
            onChangeFieldType={fields.changeSelectedType}
          />
        </EnvelopeCanvasActionBar>
      )}

      {fields.pendingCreation && (
        <EnvelopeCanvasActionBar nodes={[fields.pendingCreation]}>
          <EnvelopeCanvasPendingFieldMenu onSelectType={fields.createFromPending} />
        </EnvelopeCanvasActionBar>
      )}

      {/* The element Konva will inject it's canvas into. */}
      <div className={clsx("konva-container", classes.konvaContainer)} ref={konvaContainer} />
    </>
  );
};
