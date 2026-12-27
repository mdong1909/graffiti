import { settleAction } from "@graffiti/client/loading/usePendingAction.ts";
import { getOnlyItem } from "@graffiti/shared/equipment/equipment.ts";
import type { Equipment, EquipmentCategory } from "@graffiti/shared/equipment/equipment.ts";
import {
  changeCount,
  isListed,
  readEquipmentForm,
  toCreateInput,
  toUpdateInput,
  ZEquipmentFormSchema,
} from "@graffiti/shared/equipment/forms.ts";
import type { EquipmentFormValues } from "@graffiti/shared/equipment/forms.ts";
import { MAX_COUNT, MAX_ITEMS_AT_ONCE } from "@graffiti/shared/equipment/inputs.ts";
import { createFormDraft } from "@graffiti/shared/formDraft.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  MultiSelect,
  NumberInput,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { FormSection } from "../FormSection.tsx";
import { OverlayFooter } from "../OverlayFooter.tsx";
import { SidePanel, SidePanelForm, SidePanelSubmit } from "../SidePanel.tsx";
import { TagSuggestions } from "../TagSuggestions.tsx";
import { VendorField } from "../vendors/VendorField.tsx";
import { SAVE_FAILURE } from "./equipmentActions.ts";
import type { EquipmentActions } from "./equipmentActions.ts";
import { IconChoice } from "./IconChoice.tsx";
import { ItemEntryList } from "./ItemEntryList.tsx";

type EquipmentFormProps = {
  /** The tile to change. A new one when left out. */
  equipment?: Equipment | undefined;
  /** The vendors there are, to pick from. */
  vendors: ReadonlyArray<string>;
  /** The estate's own list. */
  categories: ReadonlyArray<EquipmentCategory>;
  actions: Pick<EquipmentActions, "create" | "update">;
  onClose: () => void;
};

/** What a tile says about itself, for a new one or to change one. */
export const EquipmentForm = ({
  equipment,
  vendors,
  categories,
  actions,
  onClose,
}: EquipmentFormProps) => {
  const isNew = equipment === undefined;
  const [draft] = useState(() => (isNew ? NEW_EQUIPMENT.read() : undefined));
  const [before] = useState(() => draft ?? readEquipmentForm(equipment));
  const form = useForm<EquipmentFormValues>({
    resolver: zodResolver(ZEquipmentFormSchema),
    defaultValues: before,
  });
  const { control, setValue } = form;
  const { isDirty, isSubmitting, errors } = form.formState;
  const [name, count, tellsApart, items] = useWatch({
    control,
    name: ["name", "count", "tellsApart", "items"],
  });

  const tagFields = useWatch({ control, name: ["name", "location", "model", "notes"] });
  const hasTyped = isDirty || draft !== undefined;

  const isSeveral = isNew && (count ?? 1) > 1;
  const canTellApart = (count ?? 1) <= MAX_ITEMS_AT_ONCE;
  const isSingle = isNew ? !isSeveral : getOnlyItem(equipment) !== null;
  const asksHowMany = isNew || equipment.count !== null;

  const changeItems = (next: Pick<EquipmentFormValues, "count" | "items">) => {
    setValue("count", next.count, { shouldDirty: true });
    setValue("items", next.items, { shouldDirty: true });
  };

  const save = form.handleSubmit(async (values) => {
    const problem = await settleAction(
      async () =>
        await (isNew
          ? actions.create(toCreateInput(values))
          : actions.update(toUpdateInput(equipment, values))),
      SAVE_FAILURE,
    );

    if (problem) {
      form.setError("root", { message: problem });

      return;
    }

    if (isNew) {
      NEW_EQUIPMENT.clear();
    }

    onClose();
  });

  const closeAndKeep = () => {
    if (isNew && hasTyped) {
      NEW_EQUIPMENT.keep(form.getValues());
    }

    onClose();
  };

  const cancel = () => {
    if (isNew) {
      NEW_EQUIPMENT.clear();
    }

    onClose();
  };

  return (
    <SidePanel
      title={isNew ? "Add equipment" : `Edit ${equipment.name}`}
      isModal
      isHeld={hasTyped}
      closesOnEscape={isNew && !isSubmitting}
      onClose={closeAndKeep}
    >
      <SidePanelForm
        onSubmit={() => void save()}
        isSaving={isSubmitting}
        footer={
          <OverlayFooter error={errors.root?.message}>
            <Button variant="default" onClick={cancel}>
              Cancel
            </Button>
            <SidePanelSubmit loading={isSubmitting} loadingLabel={isNew ? "Adding…" : "Saving…"}>
              {isNew ? "Add equipment" : "Save"}
            </SidePanelSubmit>
          </OverlayFooter>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState }) => (
                <TextInput
                  {...field}
                  label="Name"
                  placeholder="Treadmills"
                  data-autofocus
                  withAsterisk
                  maxLength={255}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="icon"
              render={({ field }) => <IconChoice value={field.value} onChange={field.onChange} />}
            />
            <Controller
              control={control}
              name="location"
              render={({ field, fieldState }) => (
                <TextInput
                  {...field}
                  label="Where"
                  placeholder="Gym"
                  maxLength={255}
                  error={fieldState.error?.message}
                />
              )}
            />
            {categories.length > 0 && (
              <Controller
                control={control}
                name="categoryIds"
                render={({ field }) => (
                  <Stack gap={4}>
                    <MultiSelect
                      {...field}
                      label="Tags"
                      placeholder={field.value.length > 0 ? undefined : "What it’s part of"}
                      searchable
                      comboboxProps={{ withinPortal: false }}
                      data={categories.map(({ id, name }) => ({ value: id, label: name }))}
                    />
                    <TagSuggestions
                      tags={categories}
                      fields={tagFields}
                      picked={field.value}
                      onChange={field.onChange}
                    />
                  </Stack>
                )}
              />
            )}
            {asksHowMany && (
              <Controller
                control={control}
                name="count"
                render={({ field, fieldState }) => (
                  <NumberInput
                    {...field}
                    label="How many"
                    withAsterisk
                    min={1}
                    max={MAX_COUNT}
                    allowDecimal={false}
                    value={field.value ?? ""}
                    onChange={(value) =>
                      changeItems(changeCount(items, typeof value === "number" ? value : null))
                    }
                    error={fieldState.error?.message}
                  />
                )}
              />
            )}
            {isSeveral && (
              <Controller
                control={control}
                name="tellsApart"
                render={({ field: { value, ...field } }) => (
                  <Switch
                    {...field}
                    label="Tell them apart"
                    description={
                      canTellApart
                        ? "Each one gets its own place, serial number and files. Otherwise they’re only a number."
                        : `Up to ${MAX_ITEMS_AT_ONCE} at once. Add the rest after.`
                    }
                    disabled={!canTellApart}
                    checked={canTellApart && value}
                  />
                )}
              />
            )}
          </Stack>
        </FormSection>

        {isNew && isListed({ count, tellsApart }) && (
          <FormSection title="Each one">
            <ItemEntryList
              tileName={name}
              count={count}
              items={items}
              errors={errors.items}
              onChange={changeItems}
            />
          </FormSection>
        )}

        <FormSection title="Details">
          <Stack gap="md">
            <Controller
              control={control}
              name="vendor"
              render={({ field, fieldState }) => (
                <VendorField
                  {...field}
                  label="Vendor"
                  placeholder="Who looks after it"
                  vendors={vendors}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="model"
              render={({ field, fieldState }) => (
                <TextInput
                  {...field}
                  label="Model"
                  maxLength={255}
                  error={fieldState.error?.message}
                />
              )}
            />
            {isSingle && (
              <Controller
                control={control}
                name="items.0.serialNumber"
                render={({ field, fieldState }) => (
                  <TextInput
                    {...field}
                    label="Serial number"
                    maxLength={255}
                    error={fieldState.error?.message}
                  />
                )}
              />
            )}
            <Controller
              control={control}
              name="notes"
              render={({ field, fieldState }) => (
                <Textarea
                  {...field}
                  label="Notes"
                  autosize
                  minRows={3}
                  maxLength={2000}
                  error={fieldState.error?.message}
                />
              )}
            />
          </Stack>
        </FormSection>
      </SidePanelForm>
    </SidePanel>
  );
};

const NEW_EQUIPMENT = createFormDraft<EquipmentFormValues>();
