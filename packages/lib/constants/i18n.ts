import { SUPPORTED_LANGUAGE_CODES } from './locales';
import type { SupportedLanguageCodes } from './locales';

export * from './locales';

export type I18nLocaleData = {
  /**
   * The supported language extracted from the locale.
   */
  lang: SupportedLanguageCodes;

  /**
   * The preferred locales.
   */
  locales: Array<string>;
};

type SupportedLanguage = {
  short: string;
  full: string;
};

export const SUPPORTED_LANGUAGES: Record<string, SupportedLanguage> = {
  de: {
    short: 'de',
    full: 'German',
  },
  en: {
    short: 'en',
    full: 'English',
  },
  fr: {
    short: 'fr',
    full: 'French',
  },
  es: {
    short: 'es',
    full: 'Spanish',
  },
  it: {
    short: 'it',
    full: 'Italian',
  },
  nl: {
    short: 'nl',
    full: 'Dutch',
  },
  pl: {
    short: 'pl',
    full: 'Polish',
  },
  'pt-BR': {
    short: 'pt-BR',
    full: 'Portuguese (Brazil)',
  },
  ja: {
    short: 'ja',
    full: 'Japanese',
  },
  ko: {
    short: 'ko',
    full: 'Korean',
  },
  zh: {
    short: 'zh',
    full: 'Chinese',
  },
} satisfies Record<SupportedLanguageCodes, SupportedLanguage>;

export const isValidLanguageCode = (code: unknown): code is SupportedLanguageCodes =>
  SUPPORTED_LANGUAGE_CODES.some((supportedCode) => supportedCode === code);
