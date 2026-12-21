import type { TeamGlobalSettings } from '@graffiti/db/types';
import { DOCUMENT_VISIBILITY } from '@graffiti/lib/constants/document-visibility';
import { ZDocumentEmailSettingsSchema } from '@graffiti/lib/types/document-email';
import type { TDocumentEmailSettings } from '@graffiti/lib/types/document-email';

import { DetailsCard, DetailsValue } from '~/components/general/admin-details';

const EMAIL_SETTINGS_LABELS: Record<keyof TDocumentEmailSettings, string> = {
  recipientSigningRequest: 'Recipient signing request',
  recipientRemoved: 'Recipient removed',
  recipientSigned: 'Recipient signed',
  documentPending: 'Document pending',
  documentCompleted: 'Document completed',
  documentDeleted: 'Document deleted',
  ownerDocumentCompleted: 'Owner document completed',
  ownerRecipientExpired: 'Owner recipient expired',
  ownerDocumentCreated: 'Owner document created',
};

const emailSettingsKeys = ZDocumentEmailSettingsSchema.removeCatch().keyof().options;

type AdminGlobalSettingsSectionProps = {
  settings: TeamGlobalSettings;
};

const notSet = <>Not set</>;

const booleanLabel = (value: boolean) => (value ? <>Enabled</> : <>Disabled</>);

const textValue = (value: string | null) => (value && value.trim() !== '' ? value : notSet);

const visibilityValue = (value: string) => DOCUMENT_VISIBILITY[value]?.value ?? notSet;

export const AdminGlobalSettingsSection = ({ settings }: AdminGlobalSettingsSectionProps) => {
  const parsedEmailSettings = ZDocumentEmailSettingsSchema.safeParse(settings.emailDocumentSettings);

  return (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <DetailsCard label="Document visibility">
        <DetailsValue>{visibilityValue(settings.documentVisibility)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Document timezone">
        <DetailsValue>{textValue(settings.documentTimezone)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Date format">
        <DetailsValue>{textValue(settings.documentDateFormat)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include sender details">
        <DetailsValue>{booleanLabel(settings.includeSenderDetails)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include signing certificate">
        <DetailsValue>{booleanLabel(settings.includeSigningCertificate)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include audit log">
        <DetailsValue>{booleanLabel(settings.includeAuditLog)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Delegate document ownership">
        <DetailsValue>{booleanLabel(settings.delegateDocumentOwnership)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Allow document rejection">
        <DetailsValue>{booleanLabel(settings.allowDocumentRejection)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Typed signature">
        <DetailsValue>{booleanLabel(settings.typedSignatureEnabled)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Upload signature">
        <DetailsValue>{booleanLabel(settings.uploadSignatureEnabled)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Draw signature">
        <DetailsValue>{booleanLabel(settings.drawSignatureEnabled)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding">
        <DetailsValue>{booleanLabel(settings.brandingEnabled)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding logo">
        <DetailsValue>{textValue(settings.brandingLogo)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding URL">
        <DetailsValue>{textValue(settings.brandingUrl)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding company details">
        <DetailsValue>{textValue(settings.brandingCompanyDetails)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Email reply-to">
        <DetailsValue>{textValue(settings.emailReplyTo)}</DetailsValue>
      </DetailsCard>

      {parsedEmailSettings.success && (
        <DetailsCard label="Email document settings">
          <div className="mt-1 space-y-1 pr-3 pb-2 text-xs">
            {emailSettingsKeys.map((key) => (
              <div key={key} className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{EMAIL_SETTINGS_LABELS[key]}</span>
                <span>{parsedEmailSettings.data[key] ? <>On</> : <>Off</>}</span>
              </div>
            ))}
          </div>
        </DetailsCard>
      )}

      <DetailsCard label="AI features">
        <DetailsValue>{booleanLabel(settings.aiFeaturesEnabled)}</DetailsValue>
      </DetailsCard>
    </div>
  );
};
