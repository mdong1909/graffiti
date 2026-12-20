import type { RenderOptions } from '@documenso/email/render';
import { renderWithI18N } from '@documenso/email/render';

import { getI18nInstance } from '../client-only/providers/i18n-server';
import { APP_I18N_OPTIONS, isValidLanguageCode } from '../constants/i18n';
import type { SupportedLanguageCodes } from '../constants/i18n';
import { logger } from './logger';

export const renderEmailWithI18N = async (
  component: React.ReactElement,
  options?: RenderOptions & {
    lang?: SupportedLanguageCodes | (string & {});
  },
) => {
  try {
    const { lang: providedLang, ...otherOptions } = options ?? {};

    const lang = isValidLanguageCode(providedLang) ? providedLang : APP_I18N_OPTIONS.sourceLang;

    const i18n = await getI18nInstance(lang);

    i18n.activate(lang);

    return await renderWithI18N(component, { i18n, ...otherOptions });
  } catch (error) {
    logger.error(error);
    throw new Error('Failed to render email', { cause: error });
  }
};
