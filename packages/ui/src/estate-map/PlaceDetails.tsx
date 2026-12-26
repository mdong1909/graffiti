import {
  countHomes,
  findFloorId,
  findMarkersAt,
  findPicked,
  getTypeColor,
  getUnitNumber,
  MARKER_KIND_ORDER,
  MARKER_KINDS,
} from "@graffiti/shared/estate-map/estate.ts";
import type { Picked, ShownMarker } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate, MarkerKind } from "@graffiti/shared/estate-map/map-file.ts";
import { Anchor, Button, Group, Text } from "@mantine/core";
import {
  BedIcon,
  BuildingsIcon,
  DoorIcon,
  MapPinIcon,
  NoteIcon,
  PencilSimpleIcon,
  PlusIcon,
  StackIcon,
  StairsIcon,
  ToolboxIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AppLink } from "../AppLink.tsx";
import { FactGrid } from "../FactGrid.tsx";
import type { FactGroup } from "../FactGrid.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import { PageFact } from "../PageFact.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { Sections } from "../Sections.tsx";
import { getPinIcon, PIN_ICONS } from "./MapShape.tsx";

import classes from "./estate-map.module.css";

type PlaceDetailsProps = {
  estate: Estate;
  markers: ReadonlyArray<ShownMarker>;
  picked: Picked;
  onPick: (id: string) => void;
  /** Leaves out Edit. */
  onEdit?: ((id: string) => void) | undefined;
  /** Starts a note at what's picked. Leaves out Add note. */
  onAddNote?: (() => void) | undefined;
  /** What else is known about it, as sections. */
  children?: ReactNode;
};

/** What's known about a stack, tower, place or marker, and what is going on there. */
export const PlaceDetails = ({
  estate,
  markers,
  picked,
  onPick,
  onEdit,
  onAddNote,
  children,
}: PlaceDetailsProps) => {
  const markersHere = findMarkersAt(markers, picked);

  return (
    <Sections>
      {picked.kind === "marker" && picked.marker.kind === "note" && (
        <Text className={classes.note}>{picked.marker.note}</Text>
      )}
      {picked.kind === "marker" && picked.marker.kind === "equipment" && picked.marker.summary && (
        <Text size="sm" c="dimmed">
          {picked.marker.summary}
        </Text>
      )}

      <FactGrid groups={[getFacts(estate, picked, onPick)]} />

      {picked.kind === "marker" && (onEdit || picked.marker.href) && (
        <Group gap="xs">
          {picked.marker.href && (
            <Button
              component={AppLink}
              href={picked.marker.href}
              variant="default"
              size="xs"
              leftSection={<ToolboxIcon size={14} />}
            >
              Open in Equipment
            </Button>
          )}
          {onEdit && (
            <Button
              variant="default"
              size="xs"
              leftSection={<PencilSimpleIcon size={14} />}
              onClick={() => onEdit(picked.id)}
            >
              Edit
            </Button>
          )}
        </Group>
      )}

      {picked.kind !== "marker" && onAddNote && (
        <Button
          variant="default"
          size="xs"
          leftSection={<PlusIcon size={14} />}
          onClick={onAddNote}
          w="fit-content"
        >
          Add note
        </Button>
      )}

      {children}

      {MARKER_KIND_ORDER.map((kind) => {
        const ofKind = markersHere.filter((marker) => marker.kind === kind);

        return (
          ofKind.length > 0 && (
            <Section key={kind} title={MARKER_KINDS[kind].plural}>
              <RowList bordered>
                {ofKind.map(({ id, label, summary, icon }) => (
                  <ListRow
                    key={id}
                    mark={
                      <Mark
                        size="sm"
                        color={MARKER_COLORS[kind]}
                        icon={getPinIcon({ kind, icon })}
                      />
                    }
                    title={label}
                    summary={summary}
                    onClick={() => onPick(id)}
                  />
                ))}
              </RowList>
            </Section>
          )
        );
      })}

      {picked.kind === "tower" && (
        <Section title="Stacks">
          <RowList bordered>
            {picked.tower.stacks.map(({ id, number, typeId }) => (
              <ListRow
                key={id}
                title={`Stack ${number}`}
                time={getTypeName(estate, typeId)}
                onClick={() => onPick(id)}
              />
            ))}
          </RowList>
        </Section>
      )}
    </Sections>
  );
};

type EstateSummaryProps = {
  estate: Estate;
  kinds: ReadonlyArray<MarkerKind>;
  markers: ReadonlyArray<ShownMarker>;
};

/** What an estate has, with what the colours of its homes mean. */
export const EstateSummary = ({ estate, kinds, markers }: EstateSummaryProps) => {
  const stacks = estate.towers.flatMap((tower) => tower.stacks);
  const countKind = (kind: MarkerKind) => markers.filter((marker) => marker.kind === kind).length;

  return (
    <Sections>
      <FactGrid
        groups={[
          [
            {
              label: "Towers",
              value: <PageFact icon={BuildingsIcon}>{estate.towers.length}</PageFact>,
            },
            { label: "Stacks", value: <PageFact icon={StackIcon}>{stacks.length}</PageFact> },
            { label: "Homes", value: <PageFact icon={DoorIcon}>{countHomes(stacks)}</PageFact> },
            {
              label: "Places",
              value: <PageFact icon={MapPinIcon}>{estate.places.length}</PageFact>,
            },
            ...kinds.map((kind) => ({
              label: MARKER_KINDS[kind].plural,
              value: <PageFact icon={PIN_ICONS[kind]}>{countKind(kind)}</PageFact>,
            })),
          ],
        ]}
      />
      <Section title="Homes by color">
        <Group gap="xs">
          {estate.homeTypes.map(({ id, name }) => (
            <Group key={id} gap={6} miw={104}>
              <span className={classes.swatch} data-type={getTypeColor(estate, id)} />
              <Text size="sm">{name}</Text>
            </Group>
          ))}
        </Group>
      </Section>
    </Sections>
  );
};

const getTypeName = ({ homeTypes }: Estate, typeId: string) =>
  homeTypes.find(({ id }) => id === typeId)?.name;

const getFacts = (estate: Estate, picked: Picked, onPick: (id: string) => void): FactGroup => {
  const floor = estate.floors.find(({ id }) => id === findFloorId(estate, picked));

  const linkTo = (id: string, name: string) => (
    <Anchor component="button" type="button" size="sm" onClick={() => onPick(id)}>
      {name}
    </Anchor>
  );

  switch (picked.kind) {
    case "stack": {
      const { stack, tower } = picked;

      return [
        {
          label: "Tower",
          value: <PageFact icon={BuildingsIcon}>{linkTo(tower.id, tower.name)}</PageFact>,
        },
        {
          label: "Type",
          value: <PageFact icon={BedIcon}>{getTypeName(estate, stack.typeId)}</PageFact>,
        },
        {
          label: "Homes",
          value: <PageFact icon={DoorIcon}>{countHomes([stack])}</PageFact>,
        },
        {
          label: "Units",
          value: (
            <PageFact icon={StairsIcon}>
              {getUnitNumber(stack, stack.firstLevel)} to {getUnitNumber(stack, stack.lastLevel)}
            </PageFact>
          ),
        },
      ];
    }
    case "tower":
      return [
        { label: "Levels", value: <PageFact icon={StairsIcon}>{picked.tower.levels}</PageFact> },
        {
          label: "Homes",
          value: <PageFact icon={DoorIcon}>{countHomes(picked.tower.stacks)}</PageFact>,
        },
      ];
    case "place": {
      const { area, level, levels } = picked.place;

      return [
        area && { label: "Area", value: <PageFact icon={MapPinIcon}>{area}</PageFact> },
        {
          label: "Floor",
          value: (
            <PageFact icon={StairsIcon}>
              {level === undefined ? floor?.name : `Level ${level}`}
            </PageFact>
          ),
        },
        levels !== undefined && {
          label: "Levels",
          value: <PageFact icon={BuildingsIcon}>{levels}</PageFact>,
        },
      ];
    }
    case "marker": {
      const { kind, level, note, placeId } = picked.marker;
      const place = findPicked(estate, [], placeId);

      return [
        kind !== "note" && {
          label: "Type",
          value: <PageFact icon={PIN_ICONS[kind]}>{MARKER_KINDS[kind].name}</PageFact>,
        },
        place && {
          label: "At",
          value: <PageFact icon={MapPinIcon}>{linkTo(place.id, place.name)}</PageFact>,
        },
        {
          label: "Floor",
          value: (
            <PageFact icon={StairsIcon}>
              {level === undefined ? floor?.name : `Level ${level}`}
            </PageFact>
          ),
        },
        kind === "camera" &&
          note && { label: "Note", value: <PageFact icon={NoteIcon}>{note}</PageFact> },
      ];
    }
  }
};

const MARKER_COLORS = {
  camera: "blue",
  equipment: "orange",
  note: "violet",
} as const;
