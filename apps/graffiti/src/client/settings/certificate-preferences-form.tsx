import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { FormRow } from "@graffiti/ui/FormRow";
import { Section } from "@graffiti/ui/Section";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Select } from "@mantine/core";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";

import classes from "../ui/form.module.css";

const ZCertificatePreferencesFormSchema = z.object({
  includeSigningCertificate: z.boolean(),
  includeAuditLog: z.boolean(),
});

export type TCertificatePreferencesFormSchema = z.infer<typeof ZCertificatePreferencesFormSchema>;

type SettingsSubset = Pick<TeamGlobalSettings, "includeSigningCertificate" | "includeAuditLog">;

export type CertificatePreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TCertificatePreferencesFormSchema) => Promise<void>;
};

export const CertificatePreferencesForm = ({
  settings,
  onFormSubmit,
}: CertificatePreferencesFormProps) => {
  const form = useForm<TCertificatePreferencesFormSchema>({
    defaultValues: {
      includeSigningCertificate: settings.includeSigningCertificate,
      includeAuditLog: settings.includeAuditLog,
    },
    resolver: zodResolver(ZCertificatePreferencesFormSchema),
  });

  const handleFormSubmit = form.handleSubmit(async (data) => {
    try {
      await onFormSubmit(data);
    } catch {
      // The page handler shows its own error. Keep the form dirty so
      // the save bar stays visible and the user can retry.
      return;
    }

    form.reset(data);
  });

  return (
    <form onSubmit={handleFormSubmit}>
      <Fieldset
        variant="unstyled"
        className={classes.stackLg}
        disabled={form.formState.isSubmitting}
      >
        <Section title="Downloads" card>
          <Controller
            control={form.control}
            name="includeSigningCertificate"
            render={({ field }) => (
              <FormRow
                label="Include the signing certificate in the document"
                description="Controls whether the signing certificate will be included in the document when it is downloaded. The signing certificate can still be downloaded from the logs page separately."
              >
                {({ labelId, descriptionId }) => (
                  <Select
                    allowDeselect={false}
                    data={[
                      { value: "true", label: "Yes" },
                      { value: "false", label: "No" },
                    ]}
                    {...field}
                    value={field.value.toString()}
                    onChange={(value) => {
                      if (value !== null) {
                        field.onChange(value === "true");
                      }
                    }}
                    data-testid="include-signing-certificate-trigger"
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                  />
                )}
              </FormRow>
            )}
          />

          <Controller
            control={form.control}
            name="includeAuditLog"
            render={({ field }) => (
              <FormRow
                label="Include the audit logs in the document"
                description="Controls whether the audit logs will be included in the document when it is downloaded. The audit logs can still be downloaded from the logs page separately."
              >
                {({ labelId, descriptionId }) => (
                  <Select
                    allowDeselect={false}
                    data={[
                      { value: "true", label: "Yes" },
                      { value: "false", label: "No" },
                    ]}
                    {...field}
                    value={field.value.toString()}
                    onChange={(value) => {
                      if (value !== null) {
                        field.onChange(value === "true");
                      }
                    }}
                    data-testid="include-audit-log-trigger"
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                  />
                )}
              </FormRow>
            )}
          />
        </Section>

        <FormStickySaveBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => form.reset()}
        />
      </Fieldset>
    </form>
  );
};
