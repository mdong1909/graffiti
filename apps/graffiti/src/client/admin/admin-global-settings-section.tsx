import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { FactGrid } from "@graffiti/ui/FactGrid";

type AdminGlobalSettingsSectionProps = {
  settings: TeamGlobalSettings;
};

const notSet = "Not set";

const booleanLabel = (value: boolean) => (value ? "Enabled" : "Disabled");

const textValue = (value: string | null) => (value && value.trim() !== "" ? value : notSet);

export const AdminGlobalSettingsSection = ({ settings }: AdminGlobalSettingsSectionProps) => {
  return (
    <FactGrid
      groups={[
        [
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
        ],
      ]}
    />
  );
};
