import type { I18n, Messages } from '@lingui/core';
import { setupI18n } from '@lingui/core';

import { APP_I18N_OPTIONS, isValidLanguageCode, SUPPORTED_LANGUAGE_CODES } from '../../constants/i18n';
import { env } from '../../utils/env';
import { isMessagesModule } from '../../utils/i18n';
import { remember } from '../../utils/remember';

type SupportedLanguages = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export async function loadCatalog(lang: SupportedLanguages): Promise<{
  [k: string]: Messages;
}> {
  const extension = env('NODE_ENV') === 'development' ? 'po' : 'mjs';

  const translationModule: unknown = await import(`../../translations/${lang}/web.${extension}`);

  if (!isMessagesModule(translationModule)) {
    throw new Error(`Translations for ${lang} have no messages export`);
  }

  return {
    [lang]: translationModule.messages,
  };
}

const catalogs = Promise.all(SUPPORTED_LANGUAGE_CODES.map(loadCatalog));

// transform array of catalogs into a single object
const allMessages = async () => {
  const merged: Record<string, Messages> = {};

  for (const catalog of await catalogs) {
    Object.assign(merged, catalog);
  }

  return merged;
};

type AllI18nInstances = { [K in SupportedLanguages]: I18n };

export const allI18nInstances = remember('i18n.allI18nInstances', async () => {
  const loadedMessages = await allMessages();

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Built from SUPPORTED_LANGUAGE_CODES, so every language is present.
  return Object.fromEntries(
    SUPPORTED_LANGUAGE_CODES.map((lang) => [
      lang,
      setupI18n({
        locale: lang,
        messages: { [lang]: loadedMessages[lang] ?? {} },
      }),
    ]),
  ) as AllI18nInstances;
});

export const getI18nInstance = async (lang?: SupportedLanguages | (string & {})) => {
  const instances = await allI18nInstances;

  if (!isValidLanguageCode(lang)) {
    return instances[APP_I18N_OPTIONS.sourceLang];
  }

  return instances[lang] ?? instances[APP_I18N_OPTIONS.sourceLang];
};
