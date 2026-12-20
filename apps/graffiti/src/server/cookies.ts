import { Theme } from 'remix-themes';

import { parseUserPreferences } from '../shared/user-preferences';
import type { TUserPreferences } from '../shared/user-preferences';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const readCookie = (cookieHeader: string | null | undefined, name: string) => {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');

    if (part.slice(0, separator).trim() !== name) {
      continue;
    }

    // Middleware reads these on every request, so a malformed value must count as absent rather
    // than fail every page until the cookie is cleared.
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
};

export const readTheme = (cookieHeader: string | null | undefined): Theme | null => {
  const value = readCookie(cookieHeader, 'theme');

  if (value === Theme.LIGHT || value === Theme.DARK) {
    return value;
  }

  return null;
};

export const readUserPreferences = (cookieHeader: string | null | undefined): TUserPreferences => {
  const value = readCookie(cookieHeader, 'user-preferences');

  if (!value) {
    return {};
  }

  try {
    return parseUserPreferences(JSON.parse(value));
  } catch {
    return {};
  }
};

export const isAnimationsDisabled = (cookieHeader: string | null | undefined) =>
  readCookie(cookieHeader, '__disable_animations') === 'true';

type CookieOptions = {
  isSecure: boolean;
  httpOnly?: boolean;
};

export const serializeCookie = (name: string, value: string | null, options: CookieOptions) => {
  const attributes = [
    `${name}=${value === null ? '' : encodeURIComponent(value)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${value === null ? 0 : ONE_YEAR_SECONDS}`,
  ];

  if (options.httpOnly ?? true) {
    attributes.push('HttpOnly');
  }

  if (options.isSecure) {
    attributes.push('Secure');
  }

  return attributes.join('; ');
};
