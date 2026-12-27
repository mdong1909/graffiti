import { settleAction } from "@graffiti/client/loading/usePendingAction.ts";
import { createFormDraft } from "@graffiti/shared/formDraft.ts";
import { MAX_CONTACTS, toVendorInput, ZVendorFormSchema } from "@graffiti/shared/vendors/inputs.ts";
import type { ContactEntry, VendorFormValues } from "@graffiti/shared/vendors/inputs.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { EntryList } from "@graffiti/ui/forms/EntryList";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanel, SidePanelForm, SidePanelSubmit } from "@graffiti/ui/SidePanel";
import { TagSuggestions } from "@graffiti/ui/TagSuggestions";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, MultiSelect, Stack, TextInput } from "@mantine/core";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import type { VendorActions } from "./use-vendor-actions";
import { VendorFormActions } from "./vendor-form-actions";
import { VendorLogoField } from "./vendor-logo-field";

type VendorFormProps = {
  /** The one to change. A new one when left out. */
  vendor: Vendor | undefined;
  categories: ReadonlyArray<{ id: string; name: string }>;
  actions: VendorActions;
  /** Left out for someone who can't merge vendors, or when there is no other. */
  onMerge?: (() => void) | undefined;
  onClose: () => void;
};

/** What a vendor is called, what it does and who to reach there. */
export const VendorForm = ({ vendor, categories, actions, onMerge, onClose }: VendorFormProps) => {
  const isNew = vendor === undefined;
  const [draft] = useState(() => (isNew ? NEW_VENDOR.read() : undefined));
  const [before] = useState(() => draft ?? readVendorForm(vendor));
  const form = useForm<VendorFormValues>({
    resolver: zodResolver(ZVendorFormSchema),
    defaultValues: before,
  });
  const { control } = form;
  const { isDirty, isSubmitting, errors } = form.formState;
  const tagFields = useWatch({ control, name: ["name"] });
  const hasTyped = isDirty || draft !== undefined;

  const save = form.handleSubmit(async (values) => {
    const input = toVendorInput(values);
    const problem = await settleAction(
      async () =>
        await (isNew ? actions.create(input) : actions.update({ id: vendor.id, ...input })),
      "Couldn’t save it. Try again.",
    );

    if (problem) {
      form.setError("root", { message: problem });

      return;
    }

    if (isNew) {
      NEW_VENDOR.clear();
    }

    onClose();
  });

  const closeAndKeep = () => {
    if (isNew && hasTyped) {
      NEW_VENDOR.keep(form.getValues());
    }

    onClose();
  };

  const cancel = () => {
    if (isNew) {
      NEW_VENDOR.clear();
    }

    onClose();
  };

  return (
    <SidePanel
      title={isNew ? "Add vendor" : `Edit ${vendor.name}`}
      isModal
      isHeld={hasTyped}
      closesOnEscape={isNew && !isSubmitting}
      onClose={closeAndKeep}
    >
      <SidePanelForm
        onSubmit={() => void save()}
        isSaving={isSubmitting}
        footer={
          <OverlayFooter error={errors.root?.message ?? errors.contacts?.root?.message}>
            <Button variant="default" onClick={cancel}>
              Cancel
            </Button>
            <SidePanelSubmit loading={isSubmitting} loadingLabel={isNew ? "Adding…" : "Saving…"}>
              {isNew ? "Add vendor" : "Save"}
            </SidePanelSubmit>
          </OverlayFooter>
        }
      >
        {vendor && <VendorLogoField vendor={vendor} onSave={actions.setLogo} />}
        <FormSection>
          <Stack gap="md">
            <Controller
              control={control}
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
              control={control}
              name="uen"
              render={({ field, fieldState }) => (
                <TextInput
                  {...field}
                  label="UEN"
                  description="Its registration number with ACRA, if you know it"
                  placeholder="201912345K"
                  maxLength={20}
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
                      placeholder={field.value.length > 0 ? undefined : "The work it does"}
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
          </Stack>
        </FormSection>
        <FormSection title="Contacts">
          <Controller
            control={control}
            name="contacts"
            render={({ field: { value, onChange } }) => (
              <EntryList
                noun="contact"
                entries={value}
                onChange={onChange}
                onAdd={() => onChange([...value, newContact()])}
                min={0}
                max={MAX_CONTACTS}
                columns="1fr 1fr"
                isUnordered
              >
                {(entry, index) =>
                  CONTACT_FIELDS.map(({ part, label, type, maxLength }) => (
                    <TextInput
                      key={part}
                      type={type}
                      aria-label={`Contact ${index + 1} ${label.toLowerCase()}`}
                      placeholder={label}
                      maxLength={maxLength}
                      value={entry[part]}
                      error={errors.contacts?.[index]?.[part]?.message}
                      onChange={(event) => {
                        const changed = { ...entry, [part]: event.currentTarget.value };

                        onChange(value.map((each) => (each.id === entry.id ? changed : each)));
                      }}
                    />
                  ))
                }
              </EntryList>
            )}
          />
        </FormSection>
        {vendor && (
          <VendorFormActions
            vendor={vendor}
            actions={actions}
            hasChanges={isDirty}
            onMerge={onMerge}
            onClose={onClose}
          />
        )}
      </SidePanelForm>
    </SidePanel>
  );
};

const CONTACT_FIELDS = [
  { part: "name", label: "Name", type: "text", maxLength: 255 },
  { part: "role", label: "Role", type: "text", maxLength: 255 },
  { part: "email", label: "Email", type: "email", maxLength: 254 },
  { part: "phone", label: "Phone", type: "tel", maxLength: 50 },
] as const;

const newContact = (): ContactEntry => ({
  id: crypto.randomUUID(),
  name: "",
  role: "",
  email: "",
  phone: "",
});

const readVendorForm = (vendor: Vendor | undefined): VendorFormValues => ({
  name: vendor?.name ?? "",
  uen: vendor?.uen ?? "",
  categoryIds: vendor?.categories.map(({ id }) => id) ?? [],
  contacts: vendor ? [...vendor.contacts] : [newContact()],
});

const NEW_VENDOR = createFormDraft<VendorFormValues>();
