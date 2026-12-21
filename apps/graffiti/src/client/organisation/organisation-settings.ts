import type { OrganisationGlobalSettings } from '@graffiti/db/types';
import { ZEnvelopeExpirationPeriod } from '@graffiti/lib/constants/envelope-expiration';
import { ZEnvelopeReminderSettings } from '@graffiti/lib/constants/envelope-reminder';
import { ZCssVarsSchema } from '@graffiti/lib/types/css-vars';
import { ZDefaultRecipientsSchema } from '@graffiti/lib/types/default-recipients';
import { ZDocumentEmailSettingsSchema } from '@graffiti/lib/types/document-email';
import { ZSanitizeBrandingCssWarningSchema } from '@graffiti/lib/utils/sanitize-branding-css';
import type { SanitizeBrandingCssWarning } from '@graffiti/lib/utils/sanitize-branding-css';
import type { z } from 'zod';

import type { OrganisationSettings } from '../../server/fate/server';

type OrganisationSettingsData = Omit<OrganisationSettings, '__typename'>;

/**
 * The settings as the forms take them, with the JSON columns fate sends as JSON text parsed back through the
 * schemas their writes are checked with.
 */
export const toOrganisationGlobalSettings = (settings: OrganisationSettingsData): OrganisationGlobalSettings => ({
  ...settings,
  defaultRecipients: parseJson(ZDefaultRecipientsSchema.nullable(), settings.defaultRecipients),
  emailDocumentSettings: parseJson(ZDocumentEmailSettingsSchema, settings.emailDocumentSettings),
  brandingColors: parseJson(ZCssVarsSchema.nullable(), settings.brandingColors),
  envelopeExpirationPeriod: parseJson(ZEnvelopeExpirationPeriod.nullable(), settings.envelopeExpirationPeriod),
  reminderSettings: parseJson(ZEnvelopeReminderSettings.nullable(), settings.reminderSettings),
});

/**
 * The CSS rules the sanitiser dropped when the settings were saved.
 */
export const parseCssWarnings = (cssWarnings: string): Array<SanitizeBrandingCssWarning> =>
  parseJson(ZSanitizeBrandingCssWarningSchema.array(), cssWarnings);

const parseJson = <Schema extends z.ZodType>(schema: Schema, text: string): z.infer<Schema> => {
  const value: unknown = JSON.parse(text);

  return schema.parse(value);
};
