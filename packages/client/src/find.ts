/**
 * Each time `query` comes up in the text under `root`, ignoring case, in document order. Text
 * inside a shadow root (a diff, a code view) isn't searched, and neither is a match that runs
 * across two elements, like a word half in bold.
 */
export function findRanges(root: HTMLElement, query: string): Array<Range> {
  if (query === "") {
    return [];
  }
  const wanted = query.toLowerCase();
  const document = root.ownerDocument;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const ranges: Array<Range> = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent?.toLowerCase() ?? "";
    for (let at = text.indexOf(wanted); at !== -1; at = text.indexOf(wanted, at + wanted.length)) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      ranges.push(range);
    }
  }
  return ranges;
}

/** What the find bar says about its matches: blank before a query, then "2 of 5" or none. */
export function findCountLabel(query: string, count: number, at: number): string {
  if (query === "") {
    return "";
  }
  return count === 0 ? "No matches" : `${at + 1} of ${count}`;
}
