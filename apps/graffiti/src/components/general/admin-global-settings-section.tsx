import type { TeamGlobalSettings } from "@graffiti/db/types";
import { DOCUMENT_VISIBILITY } from "@graffiti/lib/constants/document-visibility";
import { ZDocumentEmailSettingsSchema } from "@graffiti/lib/types/document-email";
import type { TDocumentEmailSettings } from "@graffiti/lib/types/document-email";
import { FactGrid } from "@graffiti/ui/primitives/fact-grid";

const EMAIL_SETTINGS_LABELS: Record<keyof TDocumentEmailSettings, string> = {
  recipientSigningRequest: "Recipient signing request",
  recipientRemoved: "Recipient removed",
  recipientSigned: "Recipient signed",
  documentPending: "Document pending",
  documentCompleted: "Document completed",
  documentDeleted: "Document deleted",
  ownerDocumentCompleted: "Owner document completed",
  ownerRecipientExpired: "Owner recipient expired",
  ownerDocumentCreated: "Owner document created",
};

const emailSettingsKeys = ZDocumentEmailSettingsSchema.removeCatch().keyof().options;

type AdminGlobalSettingsSectionProps = {
  settings: TeamGlobalSettings;
};

const notSet = "Not set";

const booleanLabel = (value: boolean) => (value ? "Enabled" : "Disabled");

const textValue = (value: string | null) => (value && value.trim() !== "" ? value : notSet);

const visibilityValue = (value: string) => DOCUMENT_VISIBILITY[value]?.value ?? notSet;

export const AdminGlobalSettingsSection = ({ settings }: AdminGlobalSettingsSectionProps) => {
  const parsedEmailSettings = ZDocumentEmailSettingsSchema.safeParse(
    settings.emailDocumentSettings,
  );

  return (
    <FactGrid
      groups={[
        [
          {
            label: "Document visibility",
            value: visibilityValue(settings.documentVisibility),
          },
          {
            label: "Document timezone",
            value: textValue(settings.documentTimezone),
          },
          {
            label: "Date format",
            value: textValue(settings.documentDateFormat),
          },
        ],
        [
          {
            label: "Include sender details",
            value: booleanLabel(settings.includeSenderDetails),
          },
          {
            label: "Include signing certificate",
            value: booleanLabel(settings.includeSigningCertificate),
          },
          {
            label: "Include audit log",
            value: booleanLabel(settings.includeAuditLog),
          },
          {
            label: "Delegate document ownership",
            value: booleanLabel(settings.delegateDocumentOwnership),
          },
          {
            label: "Allow document rejection",
            value: booleanLabel(settings.allowDocumentRejection),
          },
        ],
        [
          {
            label: "Typed signature",
            value: booleanLabel(settings.typedSignatureEnabled),
          },
          {
            label: "Upload signature",
            value: booleanLabel(settings.uploadSignatureEnabled),
          },
          {
            label: "Draw signature",
            value: booleanLabel(settings.drawSignatureEnabled),
          },
        ],
        [
          {
            label: "Branding",
            value: booleanLabel(settings.brandingEnabled),
          },
          {
            label: "Branding logo",
            value: textValue(settings.brandingLogo),
          },
          {
            label: "Branding URL",
            value: textValue(settings.brandingUrl),
          },
          {
            label: "Branding company details",
            value: textValue(settings.brandingCompanyDetails),
          },
        ],
        [
          {
            label: "Email reply-to",
            value: textValue(settings.emailReplyTo),
          },
        ],
        parsedEmailSettings.success
          ? emailSettingsKeys.map((key) => ({
              label: `${EMAIL_SETTINGS_LABELS[key]} email`,
              value: parsedEmailSettings.data[key] ? "On" : "Off",
            }))
          : [],
        [
          {
            label: "AI features",
            value: booleanLabel(settings.aiFeaturesEnabled),
          },
        ],
      ]}
    />
  );
};
