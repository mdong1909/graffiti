import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import { Form, FormControl, FormField, FormItem } from "@graffiti/ui/primitives/form/form";
import { Section } from "@graffiti/ui/primitives/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset } from "@mantine/core";
import { useForm } from "react-hook-form";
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
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <Fieldset
          variant="unstyled"
          className={classes.stackLg}
          disabled={form.formState.isSubmitting}
        >
          <Section title="Downloads" card>
            <FormField
              control={form.control}
              name="includeSigningCertificate"
              render={({ field }) => (
                <FormRow
                  label="Include the signing certificate in the document"
                  description="Controls whether the signing certificate will be included in the document when it is downloaded. The signing certificate can still be downloaded from the logs page separately."
                >
                  {({ labelId, descriptionId }) => (
                    <FormItem>
                      <FormControl>
                        <Select
                          {...field}
                          value={field.value.toString()}
                          onValueChange={(value) => field.onChange(value === "true")}
                        >
                          <SelectTrigger
                            data-testid="include-signing-certificate-trigger"
                            aria-labelledby={labelId}
                            aria-describedby={descriptionId}
                          >
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="true">Yes</SelectItem>

                            <SelectItem value="false">No</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                    </FormItem>
                  )}
                </FormRow>
              )}
            />

            <FormField
              control={form.control}
              name="includeAuditLog"
              render={({ field }) => (
                <FormRow
                  label="Include the audit logs in the document"
                  description="Controls whether the audit logs will be included in the document when it is downloaded. The audit logs can still be downloaded from the logs page separately."
                >
                  {({ labelId, descriptionId }) => (
                    <FormItem>
                      <FormControl>
                        <Select
                          {...field}
                          value={field.value.toString()}
                          onValueChange={(value) => field.onChange(value === "true")}
                        >
                          <SelectTrigger
                            data-testid="include-audit-log-trigger"
                            aria-labelledby={labelId}
                            aria-describedby={descriptionId}
                          >
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="true">Yes</SelectItem>

                            <SelectItem value="false">No</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                    </FormItem>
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
    </Form>
  );
};
