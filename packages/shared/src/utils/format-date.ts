const DEFAULT_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

/**
 * "Jan 5, 2027", or as `format` says. The zone has to be given, because the server's own isn't the reader's: in a
 * component it's `useTimeClock().timeZone`, and for a day with no time it's "UTC".
 */
export const formatDate = (
  value: Date | string | number,
  { timeZone, ...format }: Intl.DateTimeFormatOptions & { timeZone: string },
) => {
  const date = value instanceof Date ? value : new Date(value);
  const parts = Object.keys(format).length > 0 ? format : DEFAULT_DATE_FORMAT;

  return new Intl.DateTimeFormat("en-US", { ...parts, timeZone }).format(date);
};
