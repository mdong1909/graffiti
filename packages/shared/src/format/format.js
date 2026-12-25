// @ts-check
// Plain JS with JSDoc types: a host that runs outside Vite (a plain Node server) imports these,
// and Node won't strip types from files under node_modules. Import nothing from the package's
// `.ts` files.

/**
 * Numbers, lists, and names in words for a reader. Every app writes counts, compact counts,
 * money, file sizes, lists, and country names through these, so two places never write the same
 * thing two ways, and with `@graffiti/shared/time/time.ts` they're the only code that calls `Intl` (a lint
 * rule, `graffiti/no-intl`, fails it anywhere else).
 *
 * Numbers follow the reader's region (`RegionFormats.numbers`, read from their clock with
 * `numberFormats(clock.region)`), which comes from the saved appearance, so the server's render
 * and the browser's agree. The words stay English, the language the copy is written in.
 */

/**
 * How a region writes numbers, `RegionFormats.numbers` in `@graffiti/shared/theme/appearance.ts`:
 * "1,234.5" (`comma`), "1.234,5" (`dot`), or "1 234,5" (`space`).
 *
 * @typedef {"comma" | "dot" | "space"} NumberSeparators
 */

/**
 * How many decimal places a number keeps: at most `max` (default 3), at least `min` (default 0).
 *
 * @typedef {{ max?: number | undefined; min?: number | undefined }} NumberDigits
 */

/**
 * Everything a reader's numbers are written with, from `numberFormats(region)`.
 *
 * @typedef {object} NumberFormats
 * @property {(value: number, digits?: NumberDigits) => string} number A number with its thousands
 *   grouped: "1,234.5", "1.234,5", or "1 234,5".
 * @property {(count: number, one: string, many?: string) => string} count `count` of a thing, its
 *   word plural when it isn't one: "1 change", "1,204 changes", "3 people".
 * @property {(count: number) => string} compact A count shortened past a thousand, to one decimal:
 *   "999", "84.3K", "1.5M".
 * @property {(amount: number) => string} dollars Dollars to the cent: "$0.42", "$1,234.50".
 * @property {(bytes: number) => string} fileSize A size for a chip, a caption, or a limit, each
 *   unit 1024 of the one before: "512 bytes", "38 kB", "14.2 MB", "1.4 GB" (kilobytes whole, then
 *   one place).
 * @property {(sent: number, total: number) => string} fileProgress How much of a file is sent, in
 *   the total's unit, or its own while it's smaller: "4.1 of 14.2 MB", "25 MB of 1.5 GB".
 */

/**
 * A piece of a list in a sentence: one of its items, or the words between them.
 *
 * @template Item
 * @typedef {{ item: Item; index: number } | { text: string }} ListPart
 */

/**
 * The region's numbers when there's no reader: the default appearance's. `format.test.ts` keeps
 * it in step with `DEFAULT_APPEARANCE`.
 *
 * @type {NumberSeparators}
 */
const DEFAULT_SEPARATORS = "comma";

/**
 * The decimal mark and the thousands separator each `numbers` choice writes.
 *
 * @type {Record<NumberSeparators, { decimal: string; group: string }>}
 */
const SEPARATORS = {
  comma: { decimal: ".", group: "," },
  dot: { decimal: ",", group: "." },
  // A narrow no-break space, so a number never wraps between its groups.
  space: { decimal: ",", group: "\u202f" },
};

/**
 * `text` as Intl wrote it for en-US, with the region's separators. Swapping them by hand rather
 * than formatting for another locale keeps every other character (the units, the dollar sign) as
 * the copy writes it, and the same in every runtime.
 *
 * @param {string} text
 * @param {NumberSeparators} numbers
 * @returns {string}
 */
function withSeparators(text, numbers) {
  if (numbers === "comma") {
    return text;
  }
  const { decimal, group } = SEPARATORS[numbers];
  return text.replaceAll(/[,.]/g, (mark) => (mark === "," ? group : decimal));
}

const LOCALE = "en-US";

/** @type {Map<string, Intl.NumberFormat>} */
const numberCache = new Map();

/**
 * One formatter per set of options, made once: Intl's are slow to build.
 *
 * @param {Intl.NumberFormatOptions} options
 * @returns {Intl.NumberFormat}
 */
function numberFormat(options) {
  const key = JSON.stringify(options);
  let format = numberCache.get(key);
  if (!format) {
    format = new Intl.NumberFormat(LOCALE, options);
    numberCache.set(key, format);
  }
  return format;
}

const KIBI = 1024;

/** Intl's units, from bytes to gigabytes, each 1024 of the one before. */
const SIZE_UNITS = /** @type {const} */ (["byte", "kilobyte", "megabyte", "gigabyte"]);

/**
 * The largest unit `bytes` fills at least one of.
 *
 * @param {number} bytes
 * @returns {number}
 */
function sizeUnitOf(bytes) {
  let unit = 0;
  while (unit < SIZE_UNITS.length - 1 && bytes >= KIBI ** (unit + 1)) {
    unit += 1;
  }
  return unit;
}

/**
 * Bytes and kilobytes whole, megabytes and gigabytes to one place.
 *
 * @param {number} unit
 * @returns {number}
 */
function sizeDigitsOf(unit) {
  return unit < 2 ? 0 : 1;
}

/**
 * @param {number} bytes
 * @param {number} unit
 * @returns {string}
 */
function sizeText(bytes, unit) {
  return numberFormat({
    style: "unit",
    unit: SIZE_UNITS[unit],
    // Intl's short byte unit is "byte" whatever the count, so bytes are spelled out.
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: sizeDigitsOf(unit),
  }).format(bytes / KIBI ** unit);
}

/**
 * @param {NumberSeparators} numbers
 * @returns {NumberFormats}
 */
function makeNumberFormats(numbers) {
  /** @param {string} text */
  const write = (text) => withSeparators(text, numbers);
  /**
   * @param {number} value
   * @param {NumberDigits} [digits]
   */
  const number = (value, digits) =>
    write(
      numberFormat({
        maximumFractionDigits: digits?.max ?? 3,
        minimumFractionDigits: digits?.min ?? 0,
      }).format(value),
    );
  return {
    number,
    count: (count, one, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`,
    compact: (count) =>
      write(numberFormat({ notation: "compact", maximumFractionDigits: 1 }).format(count)),
    dollars: (amount) => write(numberFormat({ style: "currency", currency: "USD" }).format(amount)),
    fileSize: (bytes) => write(sizeText(bytes, sizeUnitOf(bytes))),
    fileProgress: (sent, total) => {
      const unit = sizeUnitOf(total);
      // A small part of something large would read as 0 of it.
      if (sent > 0 && sizeUnitOf(sent) !== unit) {
        return `${write(sizeText(sent, sizeUnitOf(sent)))} of ${write(sizeText(total, unit))}`;
      }
      const part = number(sent / KIBI ** unit, { max: sizeDigitsOf(unit) });
      return `${part} of ${write(sizeText(total, unit))}`;
    },
  };
}

/** @type {Map<NumberSeparators, NumberFormats>} */
const formatsByChoice = new Map();

/**
 * How the reader writes numbers, from their region: `numberFormats(clock.region).count(3,
 * "change")`. Read the region from `useTimeClock()` in a component, or use `SERVER_CLOCK`'s
 * (`@graffiti/shared/time/time.ts`) for text written with no reader.
 *
 * @param {{ numbers: NumberSeparators }} region
 * @returns {NumberFormats}
 */
export function numberFormats(region) {
  let formats = formatsByChoice.get(region.numbers);
  if (!formats) {
    formats = makeNumberFormats(region.numbers);
    formatsByChoice.set(region.numbers, formats);
  }
  return formats;
}

const DEFAULT_NUMBERS = numberFormats({ numbers: DEFAULT_SEPARATORS });

/**
 * @deprecated Use `numberFormats(clock.region).compact(count)`, which follows the reader's region.
 * @param {number} count
 * @returns {string}
 */
export function compactNumber(count) {
  return DEFAULT_NUMBERS.compact(count);
}

/**
 * @deprecated Use `numberFormats(clock.region).dollars(amount)`, which follows the reader's region.
 * @param {number} amount
 * @returns {string}
 */
export function dollars(amount) {
  return DEFAULT_NUMBERS.dollars(amount);
}

const conjunction = new Intl.ListFormat("en", { type: "conjunction" });
const disjunction = new Intl.ListFormat("en", { type: "disjunction" });

/**
 * Items in a sentence: "Ana", "Ana and Ben", "Ana, Ben, and Chris"; `"or"` joins with "or".
 *
 * @param {Iterable<string>} items
 * @param {"and" | "or"} [join]
 * @returns {string}
 */
export function listText(items, join = "and") {
  return (join === "or" ? disjunction : conjunction).format(items);
}

/**
 * `listText` in pieces, for items that aren't plain text (a person's name with their card): the
 * items in turn with ", ", " and ", or ", and " between them.
 *
 * @template Item
 * @param {ReadonlyArray<Item>} items
 * @returns {Array<ListPart<Item>>}
 */
export function listParts(items) {
  return conjunction.formatToParts(items.map((_, index) => String(index))).map((part) => {
    const index = Number(part.value);
    const item = items[index];
    return part.type === "element" && item !== undefined ? { item, index } : { text: part.value };
  });
}

const order = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * Compares two names for sorting, the same on the server and in every browser: accents and case
 * don't count, and "file 9" comes before "file 10".
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareText(a, b) {
  return order.compare(a, b);
}

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

/**
 * The characters a reader sees in `text`, each emoji and accented letter one: "👋🏽a" → ["👋🏽", "a"].
 *
 * @param {string} text
 * @returns {Array<string>}
 */
export function graphemes(text) {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

const countryNames = {
  long: new Intl.DisplayNames("en", { type: "region" }),
  short: new Intl.DisplayNames("en", { type: "region", style: "short" }),
};

/**
 * A country's English name from its ISO 3166 code: "JP" → "Japan"; `short` gives "US", "UK".
 *
 * @param {string} code
 * @param {"long" | "short"} [style]
 * @returns {string}
 */
export function countryName(code, style = "long") {
  return countryNames[style].of(code) ?? code;
}

/** @type {Map<string, string> | null} */
let countryCodes = null;

/**
 * Every country name the runtime knows, lowercased, to its ISO code. Built once.
 *
 * @returns {Map<string, string>}
 */
function countryCodesByName() {
  if (!countryCodes) {
    countryCodes = new Map();
    const names = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
    for (let first = 65; first <= 90; first++) {
      for (let second = 65; second <= 90; second++) {
        const code = String.fromCharCode(first, second);
        const name = names.of(code);
        // Retired codes still have names ("UK", "FX", "SU" for the United Kingdom, France,
        // Russia) and come later in the alphabet than the current ones, so they'd win.
        if (name && new Intl.Locale(`und-${code}`).region === code) {
          countryCodes.set(name.toLowerCase(), code);
        }
      }
    }
  }
  return countryCodes;
}

/**
 * The ISO 3166 code for a country's English name, any case: "Portugal" → "PT"; `null` if none.
 *
 * @param {string} name
 * @returns {string | null}
 */
export function countryCode(name) {
  return countryCodesByName().get(name.trim().toLowerCase()) ?? null;
}
