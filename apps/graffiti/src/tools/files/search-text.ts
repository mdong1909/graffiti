// Postgres can't index more than 1 MB of words, and short ones take about twice their length.
const MAX_SEARCH_TEXT_BYTES = 400_000;

/** Between two pages, so search can say which one has a word. To Postgres it's a space. */
export const PAGE_BREAK = "\f";

/** The words of a PDF's pages as one text, cut to what search can index. Empty when no page has any. */
export const buildSearchText = (pages: ReadonlyArray<string>) =>
  pages.every((page) => page.trim() === "")
    ? ""
    : cut(pages.map((page) => page.replaceAll(PAGE_BREAK, " ")).join(PAGE_BREAK));

/** What an uploader's browser sent as the PDF's words, or null when there are none. */
export const readSearchText = async (part: File | null): Promise<string | null> => {
  if (!part) {
    return null;
  }

  // Postgres refuses a null character.
  const text = (await part.slice(0, MAX_SEARCH_TEXT_BYTES).text()).replaceAll("\0", "").trimEnd();

  // Its start isn't trimmed: page breaks there say that the first pages have no words.
  return text === "" ? null : cut(text);
};

const cut = (text: string) => {
  const bytes = new TextEncoder().encode(text);

  return bytes.length <= MAX_SEARCH_TEXT_BYTES
    ? text
    : new TextDecoder().decode(bytes.subarray(0, MAX_SEARCH_TEXT_BYTES)).replace(/\uFFFD+$/, "");
};
