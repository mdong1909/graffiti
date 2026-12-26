import { settleAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { getCurrentUnit, getOnlyItem } from "@graffiti/shared/equipment/equipment.ts";
import type { EquipmentItem, FoundEquipment } from "@graffiti/shared/equipment/equipment.ts";
import { ZLinkFileFormSchema } from "@graffiti/shared/equipment/forms.ts";
import { ZItemInputSchema, ZReplaceUnitInputSchema } from "@graffiti/shared/equipment/inputs.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Checkbox, Fieldset, Select, Stack, TextInput } from "@mantine/core";
import { ArrowsClockwiseIcon, FilePdfIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import type { FieldValues, UseFormReturn } from "react-hook-form";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { SAVE_FAILURE } from "./equipmentActions.ts";
import type { EquipmentActions } from "./equipmentActions.ts";

type EditItemDialogProps = {
  equipmentId: string;
  item: EquipmentItem;
  onSave: EquipmentActions["updateItem"];
  onClose: () => void;
};

export const EditItemDialog = ({ equipmentId, item, onSave, onClose }: EditItemDialogProps) => {
  const form = useForm({
    resolver: zodResolver(ZItemInputSchema),
    defaultValues: {
      name: item.name,
      location: item.location,
      serialNumber: getCurrentUnit(item)?.serialNumber ?? "",
    },
  });

  return (
    <FormDialog
      form={form}
      icon={PencilSimpleIcon}
      title={`Edit ${item.name}`}
      submit="Save"
      loadingLabel="Saving…"
      onSave={async (values) => await onSave({ ...values, id: equipmentId, itemId: item.id })}
      onClose={onClose}
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            label="Name"
            data-autofocus
            withAsterisk
            maxLength={255}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="location"
        render={({ field, fieldState }) => (
          <TextInput {...field} label="Where" maxLength={255} error={fieldState.error?.message} />
        )}
      />
      <Controller
        control={form.control}
        name="serialNumber"
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            label="Serial number"
            description="To correct it. If it’s a different one now, use Replace."
            maxLength={255}
            error={fieldState.error?.message}
          />
        )}
      />
    </FormDialog>
  );
};

type ReplaceDialogProps = {
  equipmentId: string;
  item: EquipmentItem;
  title: string;
  /** Today in the estate, as `YYYY-MM-DD`. */
  today: string;
  onSave: EquipmentActions["replaceUnit"];
  onClose: () => void;
};

export const ReplaceDialog = ({
  equipmentId,
  item,
  title,
  today,
  onSave,
  onClose,
}: ReplaceDialogProps) => {
  const form = useForm({
    resolver: zodResolver(ZReplaceFormSchema),
    defaultValues: {
      serialNumber: "",
      replacedOn: today,
    },
  });

  return (
    <FormDialog
      form={form}
      icon={ArrowsClockwiseIcon}
      title={title}
      description="The old one keeps its serial number and warranty."
      submit="Replace"
      loadingLabel="Replacing…"
      onSave={async (values) => await onSave({ ...values, id: equipmentId, itemId: item.id })}
      onClose={onClose}
    >
      <Controller
        control={form.control}
        name="replacedOn"
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            label="Replaced on"
            type="date"
            withAsterisk
            min={getCurrentUnit(item)?.installedOn ?? undefined}
            max={today}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="serialNumber"
        render={({ field, fieldState }) => (
          <TextInput
            {...field}
            label="New serial number"
            data-autofocus
            maxLength={255}
            error={fieldState.error?.message}
          />
        )}
      />
    </FormDialog>
  );
};

const ZReplaceFormSchema = ZReplaceUnitInputSchema.pick({
  serialNumber: true,
  replacedOn: true,
});

export type LinkableFile = { id: string; name: string };

type LinkFileDialogProps = {
  found: FoundEquipment;
  files: ReadonlyArray<LinkableFile>;
  onSave: EquipmentActions["linkFile"];
  onClose: () => void;
};

export const LinkFileDialog = ({ found, files, onSave, onClose }: LinkFileDialogProps) => {
  const { equipment, item } = found;
  // Only one that can be replaced has files that go with it when it is.
  const replaceable = item ?? getOnlyItem(equipment);
  const form = useForm({
    resolver: zodResolver(ZLinkFileFormSchema),
    defaultValues: {
      fileId: "",
      isOnlyThisUnit: false,
    },
  });

  return (
    <FormDialog
      form={form}
      icon={FilePdfIcon}
      title="Link a file"
      description={`About ${item?.name ?? equipment.name}`}
      submit="Link file"
      loadingLabel="Linking…"
      onSave={async ({ fileId, isOnlyThisUnit }) =>
        await onSave({
          id: equipment.id,
          itemId: isOnlyThisUnit && replaceable ? replaceable.id : (item?.id ?? null),
          isOnlyThisUnit,
          fileId,
        })
      }
      onClose={onClose}
    >
      <Controller
        control={form.control}
        name="fileId"
        render={({ field, fieldState }) => (
          <Select
            {...field}
            label="File"
            description="One that isn’t here yet is uploaded in Files first."
            placeholder="Its name"
            withAsterisk
            searchable
            limit={50}
            nothingFoundMessage="No file by that name"
            data={files.map(({ id, name }) => ({ value: id, label: name }))}
            value={field.value || null}
            onChange={(id) => field.onChange(id ?? "")}
            error={fieldState.error?.message}
          />
        )}
      />
      {replaceable && (
        <Controller
          control={form.control}
          name="isOnlyThisUnit"
          render={({ field: { value, ...field } }) => (
            <Checkbox
              {...field}
              label="Only about the one there now"
              description="It stays with that one once it’s replaced, as a warranty does."
              checked={value}
            />
          )}
        />
      )}
    </FormDialog>
  );
};

type FormDialogProps<Input extends FieldValues, Values> = {
  form: UseFormReturn<Input, unknown, Values>;
  icon: Icon;
  title: string;
  description?: string;
  /** The main button's label. */
  submit: string;
  /** What it says while it saves. */
  loadingLabel: string;
  onSave: (values: Values) => Promise<PendingActionOutcome>;
  onClose: () => void;
  children: ReactNode;
};

/** A short form that closes once it's saved. */
const FormDialog = <Input extends FieldValues, Values>({
  form,
  icon,
  title,
  description,
  submit,
  loadingLabel,
  onSave,
  onClose,
  children,
}: FormDialogProps<Input, Values>) => {
  const { isSubmitting, errors } = form.formState;

  const save = form.handleSubmit(async (values) => {
    const problem = await settleAction(async () => await onSave(values), SAVE_FAILURE);

    if (problem) {
      form.setError("root", { message: problem });

      return;
    }

    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={icon}
      title={title}
      description={description}
      error={errors.root?.message}
      onSubmit={save}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={isSubmitting} loadingLabel={loadingLabel}>
            {submit}
          </LoadingButton>
        </>
      }
    >
      <FormSection>
        <Fieldset variant="unstyled" disabled={isSubmitting}>
          <Stack gap="md">{children}</Stack>
        </Fieldset>
      </FormSection>
    </Dialog>
  );
};
