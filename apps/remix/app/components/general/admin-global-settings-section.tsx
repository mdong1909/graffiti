import { DOCUMENT_VISIBILITY } from '@documenso/lib/constants/document-visibility';
import { ZDocumentEmailSettingsSchema } from '@documenso/lib/types/document-email';
import type { TDocumentEmailSettings } from '@documenso/lib/types/document-email';
import type { OrganisationGlobalSettings, TeamGlobalSettings } from '@prisma/client';
import type { ReactNode } from 'react';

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
  settings: TeamGlobalSettings | OrganisationGlobalSettings | null;
  isTeam?: boolean;
  /** When viewing a team, the parent organisation settings the team inherits from. */
  inheritedSettings?: OrganisationGlobalSettings | null;
};

const booleanLabel = (value: boolean) => (value ? <>Enabled</> : <>Disabled</>);

const visibilityLabel = (value: string | null | undefined) => {
  return value && DOCUMENT_VISIBILITY[value] ? DOCUMENT_VISIBILITY[value].value : null;
};

export const AdminGlobalSettingsSection = ({
  settings,
  isTeam = false,
  inheritedSettings,
}: AdminGlobalSettingsSectionProps) => {
  if (!settings) {
    return null;
  }

  const notSet = <>Not set</>;

  const inheritedValue = (value: ReactNode) => {
    if (!isTeam || value === null) {
      return notSet;
    }

    return (
      <span className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Inherited:</span>
        <span>{value}</span>
      </span>
    );
  };

  const textValue = (value: string | null | undefined, inherited?: string | null) => {
    if (value && value.trim() !== '') {
      return value;
    }

    if (inherited && inherited.trim() !== '') {
      return inheritedValue(inherited);
    }

    return notSet;
  };

  const booleanValue = (value: boolean | null | undefined, inherited?: boolean | null) => {
    if (value !== null && value !== undefined) {
      return booleanLabel(value);
    }

    return inherited !== null && inherited !== undefined ? inheritedValue(booleanLabel(inherited)) : notSet;
  };

  const visibilityValue = (value: string | null | undefined, inherited?: string | null) => {
    const label = visibilityLabel(value);

    if (label !== null) {
      return label;
    }

    return inheritedValue(visibilityLabel(inherited));
  };

  const parsedEmailSettings = ZDocumentEmailSettingsSchema.safeParse(settings.emailDocumentSettings);

  return (
    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <DetailsCard label="Document visibility">
        <DetailsValue>
          {visibilityValue(settings.documentVisibility, inheritedSettings?.documentVisibility)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Document language">
        <DetailsValue>{textValue(settings.documentLanguage, inheritedSettings?.documentLanguage)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Document timezone">
        <DetailsValue>{textValue(settings.documentTimezone, inheritedSettings?.documentTimezone)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Date format">
        <DetailsValue>{textValue(settings.documentDateFormat, inheritedSettings?.documentDateFormat)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include sender details">
        <DetailsValue>
          {booleanValue(settings.includeSenderDetails, inheritedSettings?.includeSenderDetails)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include signing certificate">
        <DetailsValue>
          {booleanValue(settings.includeSigningCertificate, inheritedSettings?.includeSigningCertificate)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Include audit log">
        <DetailsValue>{booleanValue(settings.includeAuditLog, inheritedSettings?.includeAuditLog)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Delegate document ownership">
        <DetailsValue>
          {booleanValue(settings.delegateDocumentOwnership, inheritedSettings?.delegateDocumentOwnership)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Allow document rejection">
        <DetailsValue>
          {booleanValue(settings.allowDocumentRejection, inheritedSettings?.allowDocumentRejection)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Typed signature">
        <DetailsValue>
          {booleanValue(settings.typedSignatureEnabled, inheritedSettings?.typedSignatureEnabled)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Upload signature">
        <DetailsValue>
          {booleanValue(settings.uploadSignatureEnabled, inheritedSettings?.uploadSignatureEnabled)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Draw signature">
        <DetailsValue>
          {booleanValue(settings.drawSignatureEnabled, inheritedSettings?.drawSignatureEnabled)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding">
        <DetailsValue>{booleanValue(settings.brandingEnabled, inheritedSettings?.brandingEnabled)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding logo">
        <DetailsValue>{textValue(settings.brandingLogo, inheritedSettings?.brandingLogo)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding URL">
        <DetailsValue>{textValue(settings.brandingUrl, inheritedSettings?.brandingUrl)}</DetailsValue>
      </DetailsCard>

      <DetailsCard label="Branding company details">
        <DetailsValue>
          {textValue(settings.brandingCompanyDetails, inheritedSettings?.brandingCompanyDetails)}
        </DetailsValue>
      </DetailsCard>

      <DetailsCard label="Email reply-to">
        <DetailsValue>{textValue(settings.emailReplyTo, inheritedSettings?.emailReplyTo)}</DetailsValue>
      </DetailsCard>

      {isTeam && parsedEmailSettings.success && (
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
        <DetailsValue>{booleanValue(settings.aiFeaturesEnabled, inheritedSettings?.aiFeaturesEnabled)}</DetailsValue>
      </DetailsCard>
    </div>
  );
};
