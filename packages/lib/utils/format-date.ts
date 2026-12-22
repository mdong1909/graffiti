const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

export const formatDate = (
  value: Date | string | number,
  format: Intl.DateTimeFormatOptions = DEFAULT_DATE_FORMAT,
) => {
  const date = value instanceof Date ? value : new Date(value);

  return new Intl.DateTimeFormat("en-US", format).format(date);
};
