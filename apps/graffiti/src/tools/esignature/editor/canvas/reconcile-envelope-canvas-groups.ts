import Konva from "konva";

import { FIELD_GROUP_NAME } from "./envelope-canvas-types";

type ReconcileEnvelopeCanvasGroupsOptions<T> = {
  layer: Konva.Layer;
  items: Array<T>;
  getRenderId: (item: T) => string;
  render: (item: T) => void;
};

export const reconcileEnvelopeCanvasGroups = <T>({
  layer,
  items,
  getRenderId,
  render,
}: ReconcileEnvelopeCanvasGroupsOptions<T>) => {
  const renderIds = new Set(items.map(getRenderId));

  layer.find("Group").forEach((group) => {
    if (group.name() === FIELD_GROUP_NAME && !renderIds.has(group.id())) {
      group.destroy();
    }
  });

  for (const item of items) {
    render(item);
  }
};

export const getLiveEnvelopeCanvasGroups = (
  groups: Array<Konva.Group>,
  isOnPage: (renderId: string) => boolean,
) => {
  return groups.filter(
    (group) => Boolean(group.getStage()) && Boolean(group.getParent()) && isOnPage(group.id()),
  );
};

type SyncEditorSelectionToCanvasOptions = {
  layer: Konva.Layer;

  editorFormId: string | null;
  isOnPage: (renderId: string) => boolean;

  selectedGroups: Array<Konva.Group>;

  select: (nodes: Array<Konva.Node>) => void;
  clear: () => void;
};

/**
 * Creating an item marks it as selected within the editor, so this makes a
 * newly placed item show its transformer immediately without a second click.
 *
 * Must run after the groups have been rendered so the item's group exists.
 */
export const syncEditorSelectionToCanvas = ({
  layer,
  editorFormId,
  isOnPage,
  selectedGroups,
  select,
  clear,
}: SyncEditorSelectionToCanvasOptions) => {
  const isSingleSelection = selectedGroups.length === 1;

  if (editorFormId && isOnPage(editorFormId)) {
    const isAlreadySelected = isSingleSelection && selectedGroups[0].id() === editorFormId;

    if (isAlreadySelected) {
      return;
    }

    const groupToSelect = layer.findOne(`#${editorFormId}`);

    if (groupToSelect instanceof Konva.Group) {
      select([groupToSelect]);
    }

    return;
  }

  if (editorFormId === null && isSingleSelection) {
    clear();
  }
};
