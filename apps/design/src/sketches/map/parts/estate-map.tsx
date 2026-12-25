import { downloadFile } from "@graffiti/client/download-file.ts";
import { usePhone } from "@graffiti/client/phone.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { Notice } from "@graffiti/ui/Notice";
import { PhoneSheet } from "@graffiti/ui/PhoneSheet";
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

import { findFloorId, findPicked, findSpot, MARKER_KINDS } from "./estate";
import type { EstateRecords, ShownMarker } from "./estate";
import { describeMarker } from "./map-equipment";
import type { Estate, Marker, MarkerKind } from "./map-file";
import { MapPlan } from "./map-plan";
import { PIN_ICONS } from "./map-shape";
import { MarkerForm } from "./marker-form";
import type { MarkerDraft } from "./marker-form";
import { EstateSummary, PlaceDetails } from "./place-details";
import { getInsidePoint, getPinPoint } from "./shapes";
import type { Point } from "./shapes";

import classes from "./estate-map.module.css";

type EstateMapProps = {
  estate: Estate;
  /** What the other tools know about its places. */
  records: EstateRecords;
};

/** The estate's plan, a floor at a time, with the notes, equipment and cameras people put on it. */
export const EstateMap = ({ estate, records }: EstateMapProps) => {
  const isPhone = usePhone() === true;
  const [floorId, setFloorId] = useState(estate.floors[0]?.id);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [markers, setMarkers] = useState<ReadonlyArray<Marker>>(estate.markers);
  const [draft, setDraft] = useState<MarkerDraft | null>(null);
  const [shownKinds, setShownKinds] = useState<Array<string>>([...KINDS]);
  const [isRemoving, setIsRemoving] = useState(false);

  const floor = estate.floors.find(({ id }) => id === floorId) ?? estate.floors[0];

  if (!floor) {
    return null;
  }

  const named = markers.map(describeMarker);
  const picked = findPicked(estate, named, pickedId);
  const isNew = draft !== null && !markers.some(({ id }) => id === draft.id);

  const shownMarkers = [
    ...named.filter(({ id, kind }) => id !== draft?.id && shownKinds.includes(kind)),
    ...(draft?.at ? [describeMarker({ ...draft, at: draft.at })] : []),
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
      setShownKinds([...new Set([...shownKinds, next.marker.kind])]);
    }
  };

  const onAdd = (kind: MarkerKind) => {
    setPickedId(null);
    setDraft({
      id: crypto.randomUUID(),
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
      id: crypto.randomUUID(),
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

  const onSave = () => {
    if (!draft?.at) {
      return;
    }

    const saved: Marker = {
      ...draft,
      at: draft.at,
      name: draft.name?.trim(),
      note: draft.note?.trim() || undefined,
    };

    setMarkers([...markers.filter(({ id }) => id !== saved.id), saved]);
    setShownKinds([...new Set([...shownKinds, saved.kind])]);
    setPickedId(saved.id);
    setDraft(null);
  };

  const onRemove = async () => {
    setMarkers(markers.filter(({ id }) => id !== draft?.id));
    setPickedId(null);
    setDraft(null);
    setIsRemoving(false);
  };

  const onDownload = () => {
    const file = JSON.stringify({ ...estate, markers }, null, 2);

    downloadFile({
      filename: `${estate.name} map.json`,
      data: new Blob([file], { type: "application/json" }),
    });
  };

  const getPanel = () => {
    if (draft?.at) {
      const kindName = MARKER_KINDS[draft.kind].name.toLowerCase();

      return {
        title: isNew ? `Add ${kindName}` : `Edit ${kindName}`,
        onClose: () => setDraft(null),
        content: (
          <MarkerForm
            estate={estate}
            markers={markers}
            draft={draft}
            isNew={isNew}
            onChange={(changes) => setDraft({ ...draft, ...changes })}
            onSave={onSave}
            onCancel={() => setDraft(null)}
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
            records={records}
            picked={picked}
            onPick={onPick}
            onEdit={onEdit}
            onAddNote={onAddNote}
          />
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
            data={listPickable(estate, named)}
            value={pickedId}
            onChange={onPick}
            flex={{ base: 1, xs: "none" }}
            w={{ xs: 240 }}
          />
          <Menu position="bottom-end">
            <Menu.Target>
              <Button leftSection={<PlusIcon size={16} />} disabled={draft !== null} flex="none">
                Add
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {KINDS.map((kind) => {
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
        </Group>
      </Group>

      {draft && !draft.at && (
        <Notice
          tone="info"
          action={
            <Anchor component="button" type="button" size="sm" onClick={() => setDraft(null)}>
              Cancel
            </Anchor>
          }
        >
          Press the map where the {draft.kind} {draft.kind === "note" ? "goes" : "is"}.
        </Notice>
      )}

      <div className={classes.body}>
        <Stack gap="xs" miw={0}>
          <div className={classes.map}>
            <MapPlan
              estate={estate}
              floor={floor}
              markers={shownMarkers}
              pickedId={draft?.id ?? pickedId}
              onPick={onPick}
              onPlace={draft ? onPlace : undefined}
            />
          </div>
          <Group justify="space-between" gap="sm">
            <Checkbox.Group
              value={shownKinds}
              onChange={setShownKinds}
              aria-label="Shown on the map"
            >
              <Group gap="md">
                {KINDS.map((kind) => (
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
              <EstateSummary estate={estate} markers={named} />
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
        onConfirm={onRemove}
      >
        {draft?.kind === "equipment"
          ? "It stays in Maintenance, with its history."
          : "It’s gone for everyone."}
      </ConfirmModal>
    </Stack>
  );
};

const KINDS: ReadonlyArray<MarkerKind> = ["note", "equipment", "camera"];

/** Everything that can be found by name, under the floor or tower it's in. */
const listPickable = (estate: Estate, markers: ReadonlyArray<ShownMarker>) =>
  [
    ...estate.floors.map(({ id: floorId, name }) => ({
      group: name,
      items: estate.places.flatMap((place) =>
        place.floorId === floorId ? [{ value: place.id, label: place.name }] : [],
      ),
    })),
    ...KINDS.map((kind) => ({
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
