import { DATE_FORMATS } from "@graffiti/shared/constants/date-formats.ts";
import { TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { FormRow } from "@graffiti/ui/FormRow";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { RecipientRoleSelect } from "@graffiti/ui/signing/RecipientRoleSelect";
import { Paper, Select, Stack, Switch, Text } from "@mantine/core";
import { Controller } from "react-hook-form";
import type { Control } from "react-hook-form";

import { DefaultRecipientsMultiSelectCombobox } from "~/client/settings/default-recipients-multiselect-combobox";
import { AvatarWithText } from "~/client/ui/avatar-with-text";

import type { TTeamSettingsForm, TTeamSettingsFormInput } from "./team-settings-form";

import formClasses from "../ui/form.module.css";
import classes from "./team-settings-rows.module.css";

type RowsProps = {
  control: Control<TTeamSettingsFormInput, unknown, TTeamSettingsForm>;
};

export const DocumentRows = ({ control, estateId }: RowsProps & { estateId: number }) => (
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
      description="Lets the estate’s API tokens hand a document to another member."
    />

    <Controller
      control={control}
      name="defaultRecipients"
      render={({ field }) => (
        <SettingsRow
          label="Default recipients"
          description="Added to every new document."
          value={
            <Stack gap="sm">
              <DefaultRecipientsMultiSelectCombobox
                listValues={field.value}
                onChange={field.onChange}
                estateId={estateId}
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
                    avatarName={recipient.name || recipient.email}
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
  </>
);

type EmailRowsProps = RowsProps & {
  /** Where files are emailed to. Null when the estate has no address yet. */
  filesEmail: string | null;
};

export const EmailRows = ({ control, filesEmail }: EmailRowsProps) => (
  <>
    <SettingsRow
      label="Files by email"
      description="Any member can forward an email here from the address they sign in with. Its PDFs and photos are added to Files."
      value={filesEmail ?? "No address yet"}
      actions={filesEmail && <CopyButton value={filesEmail} label="Copy address" />}
    />
    <SwitchRow
      control={control}
      name="includeSenderDetails"
      label="Sender’s name"
      description="Shows who sent it beside the estate’s name in an invitation to sign."
    />
  </>
);

export const CertificateRows = ({ control }: RowsProps) => (
  <SwitchRow
    control={control}
    name="includeSigningCertificate"
    label="Signing certificate"
    description="Who signed and everything that happened, added to the end of the completed PDF. It can always be downloaded alone."
  />
);

type IssueRowsProps = RowsProps & {
  candidates: ReadonlyArray<IssueOwnerOption>;
};

/** Without one picked, or once they have left, it goes to the agent who has been here the longest. */
export const IssueRows = ({ control, candidates }: IssueRowsProps) => (
  <Controller
    control={control}
    name="issueOwnerId"
    render={({ field, fieldState }) => (
      <FormRow
        label="New issues go to"
        description="The member who owns an issue until it’s given to someone else."
        error={fieldState.error?.message}
      >
        {({ labelId, descriptionId }) => (
          <Select
            className={classes.select}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            data={candidates.map(({ userId, name }) => ({ value: String(userId), label: name }))}
            allowDeselect={false}
            placeholder="The longest-serving agent"
            nothingFoundMessage="The estate has no members"
            value={
              candidates.some(({ userId }) => userId === field.value) ? String(field.value) : null
            }
            onChange={(value) => field.onChange(value === null ? null : Number(value))}
          />
        )}
      </FormRow>
    )}
  />
);

/** Someone new issues can go to. */
export type IssueOwnerOption = {
  userId: number;
  name: string;
};

type SwitchRowProps = RowsProps & {
  name: "delegateDocumentOwnership" | "includeSenderDetails" | "includeSigningCertificate";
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
