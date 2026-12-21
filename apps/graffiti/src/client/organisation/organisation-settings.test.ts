import { describe, expect, it } from 'vite-plus/test';

import { parseCssWarnings, toOrganisationGlobalSettings } from './organisation-settings';

const settings = {
  id: 'settings_1',
  documentVisibility: 'EVERYONE' as const,
  documentLanguage: 'en',
  includeSenderDetails: true,
  includeSigningCertificate: true,
  includeAuditLog: false,
  documentTimezone: null,
  documentDateFormat: 'yyyy-MM-dd',
  delegateDocumentOwnership: false,
  allowDocumentRejection: true,
  typedSignatureEnabled: true,
  uploadSignatureEnabled: true,
  drawSignatureEnabled: true,
  defaultRecipients: JSON.stringify([
    {
      email: 'cc@example.com',
      name: 'Copy',
      role: 'CC',
    },
  ]),
  emailReplyTo: null,
  emailDocumentSettings: JSON.stringify({
    recipientSigned: false,
  }),
  brandingEnabled: false,
  brandingLogo: '',
  brandingUrl: '',
  brandingCompanyDetails: '',
  brandingColors: 'null',
  brandingCss: '',
  envelopeExpirationPeriod: 'null',
  reminderSettings: 'null',
  aiFeaturesEnabled: false,
};

describe('toOrganisationGlobalSettings', () => {
  it('parses the JSON columns back and fills email settings left out with their defaults', () => {
    const result = toOrganisationGlobalSettings(settings);

    expect(result.defaultRecipients).toEqual([
      {
        email: 'cc@example.com',
        name: 'Copy',
        role: 'CC',
      },
    ]);
    expect(result.emailDocumentSettings.recipientSigned).toBe(false);
    expect(result.emailDocumentSettings.recipientSigningRequest).toBe(true);
    expect(result.brandingColors).toBeNull();
    expect(result.documentDateFormat).toBe('yyyy-MM-dd');
  });

  it('refuses a JSON column that does not match its schema', () => {
    expect(() =>
      toOrganisationGlobalSettings({
        ...settings,
        defaultRecipients: JSON.stringify([
          {
            email: 42,
          },
        ]),
      }),
    ).toThrow();
  });
});

describe('parseCssWarnings', () => {
  it('reads the dropped rules', () => {
    expect(parseCssWarnings(JSON.stringify([{ kind: 'at-rule', detail: 'Dropped @import', line: 3 }]))).toEqual([
      {
        kind: 'at-rule',
        detail: 'Dropped @import',
        line: 3,
      },
    ]);
  });
});
