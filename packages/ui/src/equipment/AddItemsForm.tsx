import { settleAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { Equipment } from "@graffiti/shared/equipment/equipment.ts";
import { changeCount, toItems, ZAddItemsFormSchema } from "@graffiti/shared/equipment/forms.ts";
import type { ItemEntries } from "@graffiti/shared/equipment/forms.ts";
import { MAX_ITEMS_AT_ONCE } from "@graffiti/shared/equipment/inputs.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, NumberInput } from "@mantine/core";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { OverlayFooter } from "../OverlayFooter.tsx";
import { SidePanel, SidePanelForm } from "../SidePanel.tsx";
import { SAVE_FAILURE } from "./equipmentActions.ts";
import type { EquipmentActions } from "./equipmentActions.ts";
import { ItemEntryList } from "./ItemEntryList.tsx";

type AddItemsFormProps = {
  equipment: Equipment;
  onAdd: EquipmentActions["addItems"];
  onClose: () => void;
};

/** More of the same, several at once. For a tile that's only a number, each of the ones it counts. */
export const AddItemsForm = ({ equipment, onAdd, onClose }: AddItemsFormProps) => {
  const { id, name, count: counted, items: listed } = equipment;
  const startsAt = listed.length + 1;
  const [before] = useState(() => changeCount([], Math.min(counted ?? 1, MAX_ITEMS_AT_ONCE)));
  const form = useForm<ItemEntries>({
    resolver: zodResolver(ZAddItemsFormSchema),
    defaultValues: before,
  });
  const { control, setValue } = form;
  const { isDirty, isSubmitting, errors } = form.formState;
  const [count, items] = useWatch({ control, name: ["count", "items"] });

  const change = (next: ItemEntries) => {
    setValue("count", next.count, { shouldDirty: true });
    setValue("items", next.items, { shouldDirty: true });
  };

  const add = form.handleSubmit(async (values) => {
    const problem = await settleAction(
      async () => await onAdd({ id, items: toItems(values, { tileName: name, startsAt }) }),
      SAVE_FAILURE,
    );

    if (problem) {
      form.setError("root", { message: problem });

      return;
    }

    onClose();
  });

  return (
    <SidePanel
      title={counted === null ? `Add to ${name}` : `Tell ${name} apart`}
      isModal
      isHeld={isDirty}
      onClose={onClose}
    >
      <SidePanelForm
        onSubmit={() => void add()}
        isSaving={isSubmitting}
        footer={
          <OverlayFooter
            note={counted !== null && "How many there are is then how many are listed."}
            error={errors.root?.message}
          >
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              loading={isSubmitting}
              loadingLabel={counted === null ? "Adding…" : "Saving…"}
            >
              {counted === null ? "Add" : "Save"}
            </LoadingButton>
          </OverlayFooter>
        }
      >
        <FormSection>
          <Controller
            control={control}
            name="count"
            render={({ field, fieldState }) => (
              <NumberInput
                {...field}
                label="How many"
                data-autofocus
                withAsterisk
                min={1}
                max={MAX_ITEMS_AT_ONCE}
                allowDecimal={false}
                value={field.value ?? ""}
                onChange={(value) =>
                  change(changeCount(items, typeof value === "number" ? value : null))
                }
                error={fieldState.error?.message}
              />
            )}
          />
        </FormSection>
        <FormSection title="Each one">
          <ItemEntryList
            tileName={name}
            startsAt={startsAt}
            count={count}
            items={items}
            errors={errors.items}
            onChange={change}
          />
        </FormSection>
      </SidePanelForm>
    </SidePanel>
  );
};
