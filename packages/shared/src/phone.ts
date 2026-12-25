type PhoneCountry = {
  /** ISO 3166, which tells countries that share a code apart. */
  id: string;
  name: string;
  code: string;
  /** How its longest number is spaced. */
  groups: ReadonlyArray<number>;
  /** The fewest digits a number can have, when that's not its longest. */
  minDigits?: number;
};

export type Phone = {
  countryId: string;
  number: string;
};

const SINGAPORE: PhoneCountry = { id: "SG", name: "Singapore", code: "65", groups: [4, 4] };

/** Singapore first, as the default, then by name. */
export const PHONE_COUNTRIES: ReadonlyArray<PhoneCountry> = [
  SINGAPORE,
  { id: "AU", name: "Australia", code: "61", groups: [3, 3, 3] },
  { id: "CN", name: "China", code: "86", groups: [3, 4, 4], minDigits: 10 },
  { id: "HK", name: "Hong Kong", code: "852", groups: [4, 4] },
  { id: "IN", name: "India", code: "91", groups: [5, 5] },
  { id: "ID", name: "Indonesia", code: "62", groups: [3, 4, 5], minDigits: 8 },
  { id: "JP", name: "Japan", code: "81", groups: [2, 4, 4], minDigits: 9 },
  { id: "MY", name: "Malaysia", code: "60", groups: [2, 4, 4], minDigits: 8 },
  { id: "PH", name: "Philippines", code: "63", groups: [3, 3, 4], minDigits: 8 },
  { id: "KR", name: "South Korea", code: "82", groups: [2, 4, 4], minDigits: 8 },
  { id: "TW", name: "Taiwan", code: "886", groups: [3, 3, 3], minDigits: 8 },
  { id: "TH", name: "Thailand", code: "66", groups: [2, 3, 4], minDigits: 8 },
  { id: "GB", name: "United Kingdom", code: "44", groups: [4, 6], minDigits: 9 },
  { id: "US", name: "United States", code: "1", groups: [3, 3, 4] },
  { id: "VN", name: "Vietnam", code: "84", groups: [3, 3, 4], minDigits: 9 },
];

export const getPhoneCountry = (id: string) =>
  PHONE_COUNTRIES.find((country) => country.id === id) ?? SINGAPORE;

/** What was typed or pasted, spaced for its country. A number with its own code picks the country. */
export const parsePhone = (text: string, countryId: string): Phone => {
  const digits = text.replace("(0)", "").replaceAll(/\D/g, "");
  const written = text.trim().startsWith("+")
    ? PHONE_COUNTRIES.find((country) => digits.startsWith(country.code))
    : undefined;

  const country = written ?? getPhoneCountry(countryId);
  // The 0 dialled inside a country is left out after its code.
  const local = digits.slice(written?.code.length ?? 0).replace(/^0(?=[1-9])/, "");

  return { countryId: country.id, number: spaceDigits(local, country.groups) };
};

/** A number as it's stored, without spaces: "+6500000001". Only the code when nothing is typed yet. */
export const formatPhone = ({ countryId, number }: Phone) =>
  `+${getPhoneCountry(countryId).code}${number.replaceAll(" ", "")}`;

/** A stored number, or nothing yet, for a field to edit. */
export const readPhone = (stored: string) => parsePhone(stored, SINGAPORE.id);

/** A stored number spaced to read: "+65 0000 0001". */
export const formatPhoneText = (stored: string) => {
  const { countryId, number } = readPhone(stored);

  return `+${getPhoneCountry(countryId).code} ${number}`;
};

/** What's wrong with a number. An empty one isn't wrong yet. */
export const getPhoneError = ({ countryId, number }: Phone) => {
  const { name, groups, minDigits } = getPhoneCountry(countryId);
  const count = number.replaceAll(" ", "").length;
  const most = getMostDigits(groups);

  if (count === 0 || count >= (minDigits ?? most)) {
    return undefined;
  }

  return minDigits === undefined
    ? `${count} of ${most} digits`
    : `Too short for a number in ${name}`;
};

const getMostDigits = (groups: ReadonlyArray<number>) =>
  groups.reduce((total, size) => total + size, 0);

const spaceDigits = (digits: string, groups: ReadonlyArray<number>) => {
  const parts: Array<string> = [];
  let start = 0;

  for (const size of groups) {
    parts.push(digits.slice(start, start + size));
    start += size;
  }

  return parts.filter((part) => part !== "").join(" ");
};
