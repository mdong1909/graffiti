import { z } from 'zod';

export const fromCheckboxValue = (customText: string): Array<string> => {
  if (!customText) {
    return [];
  }

  try {
    return z.array(z.string()).parse(JSON.parse(customText));
  } catch {
    return customText.split(',').filter(Boolean);
  }
};

export const toCheckboxValue = (values: Array<string>): string => {
  return JSON.stringify(values);
};
