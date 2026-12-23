export type NumberSeparators = "comma" | "dot" | "space";
export type NumberDigits = {
  max?: number | undefined;
  min?: number | undefined;
};
export type NumberFormats = {
  /**
   * A number with its thousands
   * grouped: "1,234.5", "1.234,5", or "1 234,5".
   */
  number: (value: number, digits?: NumberDigits) => string;
  /**
   * `count` of a thing, its
   * word plural when it isn't one: "1 change", "1,204 changes", "3 people".
   */
  count: (count: number, one: string, many?: string) => string;
  /**
   * A count shortened past a thousand, to one decimal:
   * "999", "84.3K", "1.5M".
   */
  compact: (count: number) => string;
  /**
   * Dollars to the cent: "$0.42", "$1,234.50".
   */
  dollars: (amount: number) => string;
  /**
   * A size for a chip, a caption, or a limit, each
   * unit 1024 of the one before: "512 bytes", "38 kB", "14.2 MB", "1.4 GB" (kilobytes whole, then
   * one place).
   */
  fileSize: (bytes: number) => string;
  /**
   * How much of a file is sent, in
   * the total's unit: "4.1 of 14.2 MB", "120 of 400 kB".
   */
  fileProgress: (sent: number, total: number) => string;
};
export type ListPart<Item> =
  | {
      item: Item;
      index: number;
    }
  | {
      text: string;
    };
/**
 * How the reader writes numbers, from their region: `numberFormats(clock.region).count(3,
 * "change")`. Read the region from `useTimeClock()` in a component, or use `SERVER_CLOCK`'s
 * (`@graffiti/shared/time`) for text written with no reader.
 *
 * @param {{ numbers: NumberSeparators }} region
 * @returns {NumberFormats}
 */
export declare function numberFormats(region: { numbers: NumberSeparators }): NumberFormats;
/**
 * @deprecated Use `numberFormats(clock.region).compact(count)`, which follows the reader's region.
 * @param {number} count
 * @returns {string}
 */
export declare function compactNumber(count: number): string;
/**
 * @deprecated Use `numberFormats(clock.region).dollars(amount)`, which follows the reader's region.
 * @param {number} amount
 * @returns {string}
 */
export declare function dollars(amount: number): string;
/**
 * Items in a sentence: "Ana", "Ana and Ben", "Ana, Ben, and Chris"; `"or"` joins with "or".
 *
 * @param {Iterable<string>} items
 * @param {"and" | "or"} [join]
 * @returns {string}
 */
export declare function listText(items: Iterable<string>, join?: "and" | "or"): string;
/**
 * `listText` in pieces, for items that aren't plain text (a person's name with their card): the
 * items in turn with ", ", " and ", or ", and " between them.
 *
 * @template Item
 * @param {ReadonlyArray<Item>} items
 * @returns {Array<ListPart<Item>>}
 */
export declare function listParts<Item>(items: ReadonlyArray<Item>): Array<ListPart<Item>>;
/**
 * The characters a reader sees in `text`, each emoji and accented letter one: "👋🏽a" → ["👋🏽", "a"].
 *
 * @param {string} text
 * @returns {Array<string>}
 */
export declare function graphemes(text: string): Array<string>;
/**
 * A country's English name from its ISO 3166 code: "JP" → "Japan"; `short` gives "US", "UK".
 *
 * @param {string} code
 * @param {"long" | "short"} [style]
 * @returns {string}
 */
export declare function countryName(code: string, style?: "long" | "short"): string;
/**
 * The ISO 3166 code for a country's English name, any case: "Portugal" → "PT"; `null` if none.
 *
 * @param {string} name
 * @returns {string | null}
 */
export declare function countryCode(name: string): string | null;
