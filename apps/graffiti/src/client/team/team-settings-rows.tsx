import { DATE_FORMATS } from "@graffiti/shared/constants/date-formats.ts";
import { DOCUMENT_SIGNATURE_TYPES } from "@graffiti/shared/constants/document.ts";
import { TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS } from "@graffiti/shared/types/document-email.ts";
import { recipientAbbreviation } from "@graffiti/shared/utils/recipient-formatter.ts";
import { FormRow } from "@graffiti/ui/FormRow";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Input, MultiSelect, Paper, Select, Stack, Switch, Text, TextInput } from "@mantine/core";
import type { ReactNode } from "react";
import { Controller } from "react-hook-form";
import type { Control } from "react-hook-form";

import { DefaultRecipientsMultiSelectCombobox } from "~/client/settings/default-recipients-multiselect-combobox";
import { DocumentEmailCheckboxes } from "~/client/settings/document-email-checkboxes";
import { DocumentSignatureSettingsTooltip } from "~/client/settings/document-signature-settings-tooltip";
import { ExpirationPeriodPicker } from "~/client/settings/expiration-period-picker";
import { RecipientRoleSelect } from "~/client/settings/recipient-role-select";
import { ReminderSettingsPicker } from "~/client/settings/reminder-settings-picker";
import { AvatarWithText } from "~/client/ui/avatar-with-text";

import { sortSignatureTypes } from "./team-settings-form";
import type { TTeamSettingsForm, TTeamSettingsFormInput } from "./team-settings-form";

import formClasses from "../ui/form.module.css";
import classes from "./team-settings-rows.module.css";

type RowsProps = {
  control: Control<TTeamSettingsFormInput, unknown, TTeamSettingsForm>;
};

export const DocumentRows = ({
  control,
  teamId,
  hasAiFeatures,
}: RowsProps & { teamId: number; hasAiFeatures: boolean }) => (
  <>
    <Controller
      control={control}
      name="documentDateFormat"
      render={({ field, fieldState }) => (
        <FormRow label="Date format" error={fieldState.error?.message}>
          {({ labelId }) => (
            <Select
              className={classes.select}
              aria-labelledby={labelId}
              data={DATE_FORMATS.map(({ value, label }) => ({ value, label }))}
              allowDeselect={false}
              value={field.value}
              onChange={field.onChange}
              data-testid="document-date-format-trigger"
            />
          )}
        </FormRow>
      )}
    />

    <Controller
      control={control}
      name="documentTimezone"
      render={({ field, fieldState }) => (
        <FormRow label="Time zone" error={fieldState.error?.message}>
          {({ labelId }) => (
            <Select
              className={classes.select}
              aria-labelledby={labelId}
              data={TIME_ZONES}
              searchable
              clearable
              nothingFoundMessage="No time zones found"
              placeholder="The signer’s own"
              value={field.value}
              onChange={field.onChange}
              data-testid="document-timezone-trigger"
            />
          )}
        </FormRow>
      )}
    />

    <SwitchRow
      control={control}
      name="delegateDocumentOwnership"
      label="Delegate ownership"
      description="Lets the team’s API tokens hand a document to another member."
    />

    <Controller
      control={control}
      name="signatureTypes"
      render={({ field, fieldState }) => (
        <FormRow
          label="Signature types"
          extra={<DocumentSignatureSettingsTooltip />}
          description="How a recipient may sign."
          error={fieldState.error?.message}
        >
          {({ labelId, descriptionId }) => (
            <MultiSelect
              className={classes.select}
              aria-labelledby={labelId}
              aria-describedby={descriptionId}
              data={Object.values(DOCUMENT_SIGNATURE_TYPES).map(({ label, value }) => ({
                label,
                value,
              }))}
              placeholder={field.value.length > 0 ? undefined : "Pick at least one"}
              value={field.value}
              onChange={(types) => field.onChange(sortSignatureTypes(types))}
              data-testid="signature-types-trigger"
            />
          )}
        </FormRow>
      )}
    />

    <SwitchRow
      control={control}
      name="allowDocumentRejection"
      label="Rejecting a document"
      description="Lets a recipient turn a document down instead of signing it."
    />

    <Controller
      control={control}
      name="defaultRecipients"
      render={({ field }) => (
        <SettingsRow
          label="Default recipients"
          description="Added to every new document."
          panel={false}
          value={
            <Stack gap="sm">
              <DefaultRecipientsMultiSelectCombobox
                listValues={field.value}
                onChange={field.onChange}
                teamId={teamId}
              />
              {field.value.map((recipient) => (
                <Paper
                  key={recipient.email}
                  withBorder
                  radius="lg"
                  p="sm"
                  className={formClasses.recipientRow}
                >
                  <AvatarWithText
                    className={formClasses.grow}
                    avatarFallback={recipientAbbreviation(recipient)}
                    primaryText={
                      <Text span size="sm" fw={500}>
                        {recipient.name || recipient.email}
                      </Text>
                    }
                    secondaryText={
                      recipient.name ? (
                        <Text span size="xs" c="dimmed">
                          {recipient.email}
                        </Text>
                      ) : undefined
                    }
                  />
                  <RecipientRoleSelect
                    value={recipient.role}
                    onValueChange={(role) =>
                      field.onChange(
                        field.value.map((other) =>
                          other.email === recipient.email ? { ...other, role } : other,
                        ),
                      )
                    }
                  />
                </Paper>
              ))}
            </Stack>
          }
        />
      )}
    />

    {hasAiFeatures && (
      <SwitchRow
        control={control}
        name="aiFeaturesEnabled"
        label="AI features"
        description="Finds recipients and fields for you. Turned on, a document’s content is sent to an AI provider. We only use ones that don’t keep it for training, in Europe where possible."
      />
    )}
  </>
);

export const EmailRows = ({ control }: RowsProps) => (
  <>
    <Controller
      control={control}
      name="emailReplyTo"
      render={({ field, fieldState }) => (
        <SettingsRow
          label="Reply-to address"
          description="Where a recipient’s reply goes."
          panel={false}
          value={
            <TextInput
              aria-label="Reply-to address"
              type="email"
              placeholder="office@example.com"
              error={fieldState.error?.message}
              {...field}
              value={field.value ?? ""}
              onChange={(event) => field.onChange(event.currentTarget.value || null)}
            />
          }
        />
      )}
    />

    <SwitchRow
      control={control}
      name="includeSenderDetails"
      label="Sender’s name"
      description="Shows who sent it beside the team’s name in an invitation to sign."
    />

    <Controller
      control={control}
      name="emailDocumentSettings"
      render={({ field }) => (
        <SettingsRow
          label="Emails sent"
          description="For new documents and templates. Existing ones keep what they have."
          panel={false}
          value={
            <DocumentEmailCheckboxes
              value={{ ...DEFAULT_DOCUMENT_EMAIL_SETTINGS, ...field.value }}
              onChange={field.onChange}
            />
          }
        />
      )}
    />
  </>
);

export const ReminderRows = ({ control }: RowsProps) => (
  <>
    <Controller
      control={control}
      name="envelopeExpirationPeriod"
      render={({ field, fieldState }) => (
        <PickerRow
          label="Time to sign"
          description="After this a recipient can no longer sign, and the owner is told."
          error={fieldState.error?.message}
        >
          <ExpirationPeriodPicker value={field.value} onChange={field.onChange} />
        </PickerRow>
      )}
    />

    <Controller
      control={control}
      name="reminderSettings"
      render={({ field, fieldState }) => (
        <PickerRow
          label="Reminders to sign"
          description="Emailed to recipients who haven’t signed yet."
          error={fieldState.error?.message}
        >
          <ReminderSettingsPicker value={field.value} onChange={field.onChange} />
        </PickerRow>
      )}
    />
  </>
);

export const CertificateRows = ({ control }: RowsProps) => (
  <>
    <SwitchRow
      control={control}
      name="includeSigningCertificate"
      label="Signing certificate"
      description="Added to the end of the completed PDF. It can always be downloaded alone."
    />
    <SwitchRow
      control={control}
      name="includeAuditLog"
      label="Audit log"
      description="Every event on the document, added to the completed PDF. It can always be downloaded alone."
    />
  </>
);

type SwitchRowProps = RowsProps & {
  name:
    | "delegateDocumentOwnership"
    | "allowDocumentRejection"
    | "aiFeaturesEnabled"
    | "includeSenderDetails"
    | "includeSigningCertificate"
    | "includeAuditLog";
  label: string;
  description: string;
};

const SwitchRow = ({ control, name, label, description }: SwitchRowProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field }) => (
      <FormRow label={label} description={description}>
        {({ labelId, descriptionId }) => (
          <Switch
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            checked={field.value}
            onChange={(event) => field.onChange(event.currentTarget.checked)}
          />
        )}
      </FormRow>
    )}
  />
);

type PickerRowProps = {
  label: string;
  description: string;
  error: string | undefined;
  children: ReactNode;
};

/** A choice that opens more fields under it, below its name so the name stays at the top. */
const PickerRow = ({ label, description, error, children }: PickerRowProps) => (
  <SettingsRow
    label={label}
    description={description}
    panel={false}
    value={
      <div className={classes.select}>
        {children}
        {error && <Input.Error mt="xs">{error}</Input.Error>}
      </div>
    }
  />
);
