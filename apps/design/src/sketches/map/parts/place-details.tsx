import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FactGrid } from "@graffiti/ui/FactGrid";
import type { FactGroup } from "@graffiti/ui/FactGrid";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { PageFact } from "@graffiti/ui/PageFact";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Anchor, Button, Group, Text } from "@mantine/core";
import {
  BedIcon,
  BuildingsIcon,
  CheckCircleIcon,
  DoorIcon,
  MapPinIcon,
  NoteIcon,
  PencilSimpleIcon,
  PlusIcon,
  StackIcon,
  StairsIcon,
} from "@phosphor-icons/react";

import { formatShortDay } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { STATUS_NAMES } from "../../issues/parts/use-issues";
import { formatEventDay, getEventBadge } from "../../maintenance/parts/estate-equipment";
import { EventRows } from "../../maintenance/parts/event-rows";
import {
  countHomes,
  findFloorId,
  findMarkersAt,
  findPicked,
  getTypeColor,
  getUnitNumber,
  MARKER_KINDS,
} from "./estate";
import type { EstateRecords, Picked, ShownMarker } from "./estate";
import { findEquipment } from "./map-equipment";
import type { Estate, MarkerKind } from "./map-file";
import { PIN_ICONS } from "./map-shape";

import classes from "./estate-map.module.css";

type PlaceDetailsProps = {
  estate: Estate;
  markers: ReadonlyArray<ShownMarker>;
  records: EstateRecords;
  picked: Picked;
  onPick: (id: string) => void;
  onEdit: (id: string) => void;
  /** Starts a note at what's picked. */
  onAddNote: () => void;
};

/** What's known about a stack, tower, place or marker, and what is going on there. */
export const PlaceDetails = ({
  estate,
  markers,
  records,
  picked,
  onPick,
  onEdit,
  onAddNote,
}: PlaceDetailsProps) => {
  const { issues = [], files = [] } = records[picked.id] ?? {};
  const markersHere = findMarkersAt(markers, picked);
  const equipment = picked.kind === "marker" ? findEquipment(picked.marker.equipmentId) : null;

  return (
    <Sections>
      {picked.kind === "marker" && picked.marker.kind === "note" && (
        <Text className={classes.note}>{picked.marker.note}</Text>
      )}

      <FactGrid groups={[getFacts(estate, picked, onPick)]} />

      {picked.kind === "marker" ? (
        <Button
          variant="default"
          size="xs"
          leftSection={<PencilSimpleIcon size={14} />}
          onClick={() => onEdit(picked.id)}
          w="fit-content"
        >
          Edit
        </Button>
      ) : (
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

      {equipment && equipment.next.length > 0 && (
        <Section title="Next">
          <EventRows about="day" events={equipment.next} />
        </Section>
      )}

      {equipment && (
        <Section title="Open issues">
          {equipment.problems.length === 0 ? (
            NO_ISSUES
          ) : (
            <RowList bordered>
              {equipment.problems.map(({ number, title, status }) => (
                <ListRow
                  key={number}
                  title={title}
                  summary={`Issue ${number}, ${STATUS_NAMES[status].toLowerCase()}`}
                />
              ))}
            </RowList>
          )}
        </Section>
      )}

      {picked.kind !== "marker" && (
        <Section title="Open issues">
          {issues.length === 0 ? (
            NO_ISSUES
          ) : (
            <RowList bordered>
              {issues.map(({ id, title, note }) => (
                <ListRow key={id} title={title} summary={`Issue ${id}, ${note}`} />
              ))}
            </RowList>
          )}
        </Section>
      )}

      {KINDS.map((kind) => {
        const ofKind = markersHere.filter((marker) => marker.kind === kind);

        return (
          ofKind.length > 0 && (
            <Section key={kind} title={MARKER_KINDS[kind].plural}>
              <RowList bordered>
                {ofKind.map(({ id, label, note, equipmentId }) => (
                  <ListRow
                    key={id}
                    mark={<Mark size="sm" color={MARKER_COLORS[kind]} icon={PIN_ICONS[kind]} />}
                    title={label}
                    summary={kind === "camera" ? note : describeNext(equipmentId)}
                    onClick={() => onPick(id)}
                  />
                ))}
              </RowList>
            </Section>
          )
        );
      })}

      {files.length > 0 && (
        <Section title="Files">
          <RowList bordered>
            {files.map((name) => (
              <ListRow key={name} title={name} />
            ))}
          </RowList>
        </Section>
      )}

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
  markers: ReadonlyArray<ShownMarker>;
};

/** What an estate has, with what the colours of its homes mean. */
export const EstateSummary = ({ estate, markers }: EstateSummaryProps) => {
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
            ...KINDS.map((kind) => ({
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

/** When an item is next due, or nothing for one Maintenance doesn't have. */
const describeNext = (equipmentId: string | undefined) => {
  const next = findEquipment(equipmentId)?.next.find(({ state }) => state !== "ends");

  if (!next) {
    return undefined;
  }

  return getEventBadge(next)?.label ?? formatEventDay(next);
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
      const { kind, level, note, placeId, equipmentId } = picked.marker;
      const equipment = findEquipment(equipmentId);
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
        equipment?.lastDone && {
          label: "Last done",
          value: (
            <PageFact icon={CheckCircleIcon}>
              {formatShortDay(equipment.lastDone.on, TODAY)}
            </PageFact>
          ),
        },
        equipment?.vendor && {
          label: "Vendor",
          value: <PageFact icon={BuildingsIcon}>{equipment.vendor}</PageFact>,
        },
        kind === "camera" &&
          note && { label: "Note", value: <PageFact icon={NoteIcon}>{note}</PageFact> },
      ];
    }
  }
};

const KINDS: ReadonlyArray<MarkerKind> = ["note", "equipment", "camera"];

const MARKER_COLORS = {
  camera: "blue",
  equipment: "orange",
  note: "violet",
} as const;

const NO_ISSUES = (
  <EmptyNote bordered icon={CheckCircleIcon} color="positive">
    Nothing is open here
  </EmptyNote>
);
