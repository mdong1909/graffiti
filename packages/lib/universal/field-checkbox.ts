export const fromCheckboxValue = (customText: string): Array<string> => {
  if (!customText) {
    return [];
  }

  try {
    const parsed = JSON.parse(customText);

    if (!Array.isArray(parsed)) {
      throw new Error('Parsed checkbox values are not an array');
    }

    return parsed;
  } catch {
    return customText.split(',').filter(Boolean);
  }
};

export const toCheckboxValue = (values: Array<string>): string => {
  return JSON.stringify(values);
};
