import { downloadFile } from "@graffiti/client/download-file.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePhone } from "@graffiti/client/phone.ts";
import {
  describeMarker,
  findFloorId,
  findPicked,
  findSpot,
  listEquipmentToAdd,
  MARKER_KIND_ORDER,
  MARKER_KINDS,
} from "@graffiti/shared/estate-map/estate.ts";
import type { EquipmentItem, Picked, ShownMarker } from "@graffiti/shared/estate-map/estate.ts";
import { writeMapFile } from "@graffiti/shared/estate-map/map-file.ts";
import type { Estate, Marker, MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import { getInsidePoint, getPinPoint } from "@graffiti/shared/estate-map/shapes.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import {
  Anchor,
  Box,
  Button,
  Checkbox,
  CloseButton,
  Group,
  Menu,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { DownloadSimpleIcon, MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { ConfirmModal } from "../ConfirmModal.tsx";
import { Notice } from "../Notice.tsx";
import { PhoneSheet } from "../PhoneSheet.tsx";
import { MapPlan } from "./MapPlan.tsx";
import { PIN_ICONS } from "./MapShape.tsx";
import { MarkerForm } from "./MarkerForm.tsx";
import type { MarkerDraft } from "./MarkerForm.tsx";
import { EstateSummary, PlaceDetails } from "./PlaceDetails.tsx";

import classes from "./estate-map.module.css";

type EstateMapProps = {
  /** With what's on it now. */
  estate: Estate;
  /** Items people can put on the map, for an app that keeps some. Without it there's no equipment. */
  equipment?: ReadonlyArray<EquipmentItem> | undefined;
  /**
   * What it opens on: something on the map, or a piece of equipment. One that isn't there yet starts being put on it.
   */
  openOn?: string | null | undefined;
  /** What else is known about what's picked, as sections. */
  renderDetails?: ((picked: Picked) => ReactNode) | undefined;
  /** Leaves out adding and changing what's on it. */
  isReadOnly?: boolean | undefined;
  /** Saves a marker, and resolves to why it didn't work once `estate` has it, or nothing when it did. */
  onSave: (marker: Marker, isNew: boolean) => Promise<PendingActionOutcome>;
  onRemove: (id: string) => Promise<PendingActionOutcome>;
};

/** The estate's plan, a floor at a time, with the notes, equipment and cameras people put on it. */
export const EstateMap = ({
  estate,
  equipment,
  openOn = null,
  renderDetails,
  isReadOnly = false,
  onSave,
  onRemove,
}: EstateMapProps) => {
  const isPhone = usePhone() === true;
  const [start] = useState(() => getStart(estate, { equipment, openOn, canAdd: !isReadOnly }));
  const [floorId, setFloorId] = useState(start.floorId);
  const [pickedId, setPickedId] = useState(start.pickedId);
  const [draft, setDraft] = useState(start.draft);
  const [hiddenKinds, setHiddenKinds] = useState<ReadonlyArray<string>>([]);
  const [isRemoving, setIsRemoving] = useState(false);

  const { markers } = estate;
  const kinds = MARKER_KIND_ORDER.filter((kind) => kind !== "equipment" || equipment);

  const isNew = draft !== null && !markers.some(({ id }) => id === draft.id);

  const save = usePendingAction(async () => {
    if (!draft?.at) {
      return;
    }

    const saved: Marker = {
      ...draft,
      at: draft.at,
      name: draft.name?.trim(),
      note: draft.note?.trim() || undefined,
    };

    const problem = await onSave(saved, isNew);

    if (problem) {
      return problem;
    }

    showKind(saved.kind);
    setPickedId(saved.id);
    setDraft(null);
  });

  const showKind = (kind: MarkerKind) =>
    setHiddenKinds(hiddenKinds.filter((each) => each !== kind));

  const stopEditing = () => {
    save.clearError();
    setDraft(null);
  };

  const floor = estate.floors.find(({ id }) => id === floorId) ?? estate.floors[0];

  if (!floor) {
    return null;
  }

  const named = markers.map((marker) => describeMarker(marker, equipment));
  const picked = findPicked(estate, named, pickedId);

  const shownMarkers = [
    ...named.filter(({ id, kind }) => id !== draft?.id && !hiddenKinds.includes(kind)),
    ...(draft?.at ? [describeMarker({ ...draft, at: draft.at }, equipment)] : []),
  ];

  const onPlace = (at: Point) => {
    if (!draft) {
      return;
    }

    setDraft({
      ...draft,
      ...findSpot(estate, draft, floor.id, at),
      at,
      floorId: floor.id,
    });
  };

  const onPick = (id: string | null) => {
    const next = findPicked(estate, named, id);

    // The keyboard can't point at a spot, so it puts a marker in the middle of what it presses.
    if (draft) {
      const outline =
        next?.kind === "place"
          ? next.place.outline
          : next?.kind === "stack"
            ? next.stack.outline
            : null;

      if (outline) {
        onPlace(getInsidePoint(outline));
      }

      return;
    }

    setPickedId(id);

    if (next) {
      setFloorId(findFloorId(estate, next));
    }

    if (next?.kind === "marker") {
      showKind(next.marker.kind);
    }
  };

  const onAdd = (kind: MarkerKind) => {
    setPickedId(null);
    setDraft({
      id: generateDatabaseId("map_pin"),
      kind,
      floorId: floor.id,
      at: null,
      ...(kind === "camera" ? { facing: 0 } : null),
    });
  };

  const onAddNote = () => {
    if (!picked || picked.kind === "marker") {
      return;
    }

    const outline =
      picked.kind === "tower"
        ? picked.tower.stacks[0]?.outline
        : picked.kind === "stack"
          ? picked.stack.outline
          : picked.place.outline;

    setDraft({
      id: generateDatabaseId("map_pin"),
      kind: "note",
      floorId: findFloorId(estate, picked) ?? floor.id,
      at: outline ? getPinPoint(outline) : null,
      placeId: picked.id,
    });
  };

  const onEdit = (id: string) => {
    const marker = markers.find((each) => each.id === id);

    if (marker) {
      setFloorId(marker.floorId);
      setDraft(marker);
    }
  };

  const onRemoveDraft = async () => {
    const problem = draft && (await onRemove(draft.id));

    if (problem) {
      return problem;
    }

    setPickedId(null);
    stopEditing();
  };

  const onDownload = () => {
    downloadFile({
      filename: `${estate.name} map.json`,
      data: new Blob([writeMapFile(estate)], { type: "application/json" }),
    });
  };

  const getPanel = () => {
    if (draft?.at) {
      const kindName = MARKER_KINDS[draft.kind].name.toLowerCase();

      return {
        title: isNew ? `Add ${kindName}` : `Edit ${kindName}`,
        onClose: stopEditing,
        content: (
          <MarkerForm
            estate={estate}
            markers={markers}
            draft={draft}
            isNew={isNew}
            onChange={(changes) => setDraft({ ...draft, ...changes })}
            equipment={equipment ?? []}
            isSaving={save.pending}
            error={save.error}
            onSave={() => void save.run()}
            onCancel={stopEditing}
            onRemove={() => setIsRemoving(true)}
          />
        ),
      };
    }

    if (picked && !draft) {
      return {
        title: picked.kind === "marker" && picked.marker.kind === "note" ? "Note" : picked.name,
        onClose: () => setPickedId(null),
        content: (
          <PlaceDetails
            estate={estate}
            markers={named}
            picked={picked}
            onPick={onPick}
            onEdit={isReadOnly ? undefined : onEdit}
            onAddNote={isReadOnly ? undefined : onAddNote}
          >
            {renderDetails?.(picked)}
          </PlaceDetails>
        ),
      };
    }

    return null;
  };

  const panel = getPanel();

  return (
    <Stack gap="md">
      <Group justify="space-between" gap="sm">
        {estate.floors.length > 1 && (
          <SegmentedControl
            aria-label="Floor"
            value={floor.id}
            onChange={setFloorId}
            data={estate.floors.map(({ id, name }) => ({ value: id, label: name }))}
          />
        )}
        <Group gap="xs" wrap="nowrap" w={{ base: "100%", xs: "auto" }}>
          <Select
            aria-label="Find on the map"
            placeholder="Find on the map"
            leftSection={<MagnifyingGlassIcon size={16} />}
            searchable
            clearable
            disabled={draft !== null}
            nothingFoundMessage="Nothing by that name"
            data={listPickable(estate, kinds, named)}
            value={pickedId}
            onChange={onPick}
            flex={{ base: 1, xs: "none" }}
            w={{ xs: 240 }}
          />
          {!isReadOnly && (
            <Menu position="bottom-end">
              <Menu.Target>
                <Button leftSection={<PlusIcon size={16} />} disabled={draft !== null} flex="none">
                  Add
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                {kinds.map((kind) => {
                  const KindIcon = PIN_ICONS[kind];

                  return (
                    <Menu.Item
                      key={kind}
                      leftSection={<KindIcon size={14} />}
                      onClick={() => onAdd(kind)}
                    >
                      {MARKER_KINDS[kind].name}
                    </Menu.Item>
                  );
                })}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Group>

      {draft && !draft.at && (
        <Notice
          tone="info"
          action={
            <Anchor component="button" type="button" size="sm" onClick={stopEditing}>
              Cancel
            </Anchor>
          }
        >
          Press the map where {nameDraft(draft, equipment)} {draft.kind === "note" ? "goes" : "is"}.
        </Notice>
      )}

      <div className={classes.body}>
        <Stack gap="xs" miw={0}>
          <MapPlan
            estate={estate}
            floor={floor}
            markers={shownMarkers}
            pickedId={draft?.id ?? pickedId}
            onPick={onPick}
            onPlace={draft ? onPlace : undefined}
          />
          <Group justify="space-between" gap="sm">
            <Checkbox.Group
              value={kinds.filter((kind) => !hiddenKinds.includes(kind))}
              onChange={(shown) => setHiddenKinds(kinds.filter((kind) => !shown.includes(kind)))}
              aria-label="Shown on the map"
            >
              <Group gap="md">
                {kinds.map((kind) => (
                  <Checkbox key={kind} size="xs" value={kind} label={MARKER_KINDS[kind].plural} />
                ))}
              </Group>
            </Checkbox.Group>
            <Button
              variant="subtle"
              size="xs"
              leftSection={<DownloadSimpleIcon size={14} />}
              onClick={onDownload}
            >
              Download map file
            </Button>
          </Group>
        </Stack>

        <aside aria-live="polite">
          {panel && !isPhone ? (
            <Stack gap="md">
              <Group justify="space-between" wrap="nowrap">
                <Title order={2}>{panel.title}</Title>
                <CloseButton aria-label="Close" onClick={panel.onClose} />
              </Group>
              {panel.content}
            </Stack>
          ) : (
            <Stack gap="md">
              <Text size="sm" c="dimmed">
                Pick a stack, a tower, a place or a pin to see what’s there.
              </Text>
              <EstateSummary estate={estate} kinds={kinds} markers={named} />
            </Stack>
          )}
        </aside>
      </div>

      {isPhone && panel && (
        <PhoneSheet opened onClose={panel.onClose} title={panel.title}>
          <Box px="sm" pb="md">
            {panel.content}
          </Box>
        </PhoneSheet>
      )}

      <ConfirmModal
        opened={isRemoving}
        onClose={() => setIsRemoving(false)}
        title={`Remove this ${draft ? MARKER_KINDS[draft.kind].name.toLowerCase() : "pin"} from the map?`}
        action="Remove"
        loadingLabel="Removing…"
        onConfirm={onRemoveDraft}
      >
        {draft?.kind === "equipment" ? "It only comes off the map." : "It’s gone for everyone."}
      </ConfirmModal>
    </Stack>
  );
};

const nameDraft = ({ kind, equipmentId }: MarkerDraft, equipment: EstateMapProps["equipment"]) =>
  equipment?.find(({ id }) => id === equipmentId)?.name ?? `the ${kind}`;

type StartOptions = Pick<EstateMapProps, "equipment" | "openOn"> & {
  canAdd: boolean;
};

type Start = {
  floorId: string | undefined;
  pickedId: string | null;
  draft: MarkerDraft | null;
};

/** What shows first. */
const getStart = (estate: Estate, { equipment = [], openOn, canAdd }: StartOptions): Start => {
  const named = estate.markers.map((marker) => describeMarker(marker, equipment));
  const markerId = named.find(({ equipmentId }) => equipmentId === openOn)?.id;
  const picked = openOn ? findPicked(estate, named, markerId ?? openOn) : null;
  const floorId = estate.floors[0]?.id;

  if (picked) {
    return { floorId: findFloorId(estate, picked), pickedId: picked.id, draft: null };
  }

  const item = listEquipmentToAdd(equipment, estate.markers, undefined).find(
    ({ id }) => id === openOn,
  );

  return {
    floorId,
    pickedId: null,
    draft:
      item && canAdd && floorId
        ? {
            id: generateDatabaseId("map_pin"),
            kind: "equipment",
            equipmentId: item.id,
            floorId,
            at: null,
          }
        : null,
  };
};

/** Everything that can be found by name, under the floor or tower it's in. */
const listPickable = (
  estate: Estate,
  kinds: ReadonlyArray<MarkerKind>,
  markers: ReadonlyArray<ShownMarker>,
) =>
  [
    ...estate.floors.map(({ id: floorId, name }) => ({
      group: name,
      items: estate.places.flatMap((place) =>
        place.floorId === floorId ? [{ value: place.id, label: place.name }] : [],
      ),
    })),
    ...kinds.map((kind) => ({
      group: MARKER_KINDS[kind].plural,
      items: markers.flatMap((marker) =>
        marker.kind === kind ? [{ value: marker.id, label: marker.label }] : [],
      ),
    })),
    ...estate.towers.map(({ id, name, stacks }) => ({
      group: name,
      items: [
        { value: id, label: name },
        ...stacks.map((stack) => ({ value: stack.id, label: `Stack ${stack.number}` })),
      ],
    })),
  ].filter(({ items }) => items.length > 0);
