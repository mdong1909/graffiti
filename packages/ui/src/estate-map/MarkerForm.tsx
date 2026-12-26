import {
  findPicked,
  listEquipmentToAdd,
  MARKER_KINDS,
} from "@graffiti/shared/estate-map/estate.ts";
import type { EquipmentItem } from "@graffiti/shared/estate-map/estate.ts";
import type { Estate, Marker } from "@graffiti/shared/estate-map/map-file.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import {
  Button,
  Group,
  Input,
  NumberInput,
  Select,
  Slider,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import type { ComboboxParsedItem } from "@mantine/core";

import { LoadingButton } from "../LoadingButton.tsx";
import { Notice } from "../Notice.tsx";

/** A marker being added or changed, which has no spot until the map is pressed. */
export type MarkerDraft = Omit<Marker, "at"> & { at: Point | null };

type MarkerFormProps = {
  estate: Estate;
  /** The ones on the map, whose equipment can't be added twice. */
  markers: ReadonlyArray<Marker>;
  draft: MarkerDraft;
  isNew: boolean;
  /** What there is to choose from. */
  equipment: ReadonlyArray<EquipmentItem>;
  isSaving: boolean;
  /** Why it couldn't be saved. */
  error: string | null;
  onChange: (changes: Partial<MarkerDraft>) => void;
  onSave: () => void;
  onCancel: () => void;
  onRemove: () => void;
};

export const MarkerForm = ({
  estate,
  markers,
  draft,
  isNew,
  equipment,
  isSaving,
  error,
  onChange,
  onSave,
  onCancel,
  onRemove,
}: MarkerFormProps) => {
  const isGround = draft.floorId === estate.floors[0]?.id;
  const at = findPicked(estate, [], draft.placeId);
  const tower = at?.kind === "stack" || at?.kind === "tower" ? at.tower : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <Stack gap="md">
        {draft.kind === "camera" && (
          <TextInput
            label="Name"
            placeholder="Lobby camera"
            required
            maxLength={120}
            data-autofocus
            value={draft.name ?? ""}
            onChange={(event) => onChange({ name: event.currentTarget.value })}
          />
        )}

        {draft.kind === "equipment" && (
          <Select
            label="Equipment"
            placeholder="Pick what’s here"
            required
            searchable
            data-autofocus
            nothingFoundMessage="Nothing by that name is left to add"
            data={listEquipmentToAdd(equipment, markers, draft.equipmentId).map(({ id, name }) => ({
              value: id,
              label: name,
            }))}
            filter={({ options, search }) => findEquipmentOptions(options, equipment, search)}
            renderOption={({ option }) => (
              <Stack gap={0}>
                <Text size="sm">{option.label}</Text>
                <Text size="xs" c="dimmed">
                  {equipment.find(({ id }) => id === option.value)?.summary}
                </Text>
              </Stack>
            )}
            value={draft.equipmentId ?? null}
            onChange={(equipmentId) => onChange({ equipmentId: equipmentId ?? undefined })}
          />
        )}

        {draft.kind !== "equipment" && (
          <Textarea
            label="Note"
            placeholder={draft.kind === "note" ? "What should people know here?" : undefined}
            required={draft.kind === "note"}
            data-autofocus={draft.kind === "note" || undefined}
            autosize
            minRows={2}
            maxLength={500}
            value={draft.note ?? ""}
            onChange={(event) => onChange({ note: event.currentTarget.value || undefined })}
          />
        )}

        <Select
          label="Belongs to"
          placeholder="Nowhere in particular"
          searchable
          clearable
          data={[
            ...estate.places
              .filter(({ floorId }) => floorId === draft.floorId)
              .map(({ id, name }) => ({ value: id, label: name })),
            ...(isGround
              ? estate.towers.flatMap(({ id, name, stacks }) => [
                  { value: id, label: name },
                  ...stacks.map((stack) => ({ value: stack.id, label: `Stack ${stack.number}` })),
                ])
              : []),
          ]}
          value={draft.placeId ?? null}
          onChange={(placeId) => onChange({ placeId: placeId ?? undefined, level: undefined })}
        />

        {tower && (
          <NumberInput
            label="Level"
            min={1}
            max={tower.levels}
            allowDecimal={false}
            value={draft.level ?? ""}
            onChange={(level) => onChange({ level: typeof level === "number" ? level : undefined })}
          />
        )}

        {draft.kind === "camera" && (
          <Input.Wrapper label="Faces">
            <Slider
              thumbLabel="Which way the camera faces"
              min={0}
              max={345}
              step={15}
              label={(degrees) => `${degrees}°`}
              value={draft.facing ?? 0}
              onChange={(facing) => onChange({ facing })}
            />
          </Input.Wrapper>
        )}

        {error !== null && <Notice tone="danger">{error}</Notice>}

        <Group gap="xs">
          <LoadingButton
            type="submit"
            size="xs"
            disabled={!isComplete(draft)}
            loading={isSaving}
            loadingLabel={isNew ? "Adding…" : "Saving…"}
          >
            {isNew ? `Add ${MARKER_KINDS[draft.kind].name.toLowerCase()}` : "Save"}
          </LoadingButton>
          <Button variant="default" size="xs" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="default"
            size="xs"
            onClick={() => onChange({ at: null })}
            disabled={isSaving}
          >
            Move
          </Button>
          {!isNew && (
            <Button variant="subtle" color="red" size="xs" onClick={onRemove} disabled={isSaving}>
              Remove
            </Button>
          )}
        </Group>
      </Stack>
    </form>
  );
};

/** By its name or where it is, since "Lift 1" says little. */
const findEquipmentOptions = (
  options: ReadonlyArray<ComboboxParsedItem>,
  equipment: ReadonlyArray<EquipmentItem>,
  search: string,
) => {
  const words = search.toLowerCase().split(/\s+/);
  const matching = new Set(
    equipment.flatMap(({ id, name, summary = "" }) => {
      const text = `${name} ${summary}`.toLowerCase();

      return words.every((word) => text.includes(word)) ? [id] : [];
    }),
  );

  return options.filter((option) => "value" in option && matching.has(`${option.value}`));
};

const isComplete = ({ kind, name = "", equipmentId, note = "" }: MarkerDraft) => {
  switch (kind) {
    case "camera":
      return name.trim() !== "";
    case "equipment":
      return equipmentId !== undefined;
    case "note":
      return note.trim() !== "";
  }
};
