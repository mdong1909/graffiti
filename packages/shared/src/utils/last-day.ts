/**
 * The last day of a term of `months` from `start`, both as `YYYY-MM-DD`: a year from Jan 1 ends on Dec 31.
 * A term that would end on a day its month doesn't have ends on that month's last day.
 */
export const getLastDay = (start: string, months: number) => {
  const date = new Date(`${start}T00:00:00Z`);
  const startDay = date.getUTCDate();

  date.setUTCMonth(date.getUTCMonth() + months);
  date.setUTCDate(date.getUTCDate() === startDay ? startDay - 1 : 0);

  return date.toISOString().slice(0, 10);
};
