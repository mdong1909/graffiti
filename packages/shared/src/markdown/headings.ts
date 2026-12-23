/**
 * Heading ids for Markdown, shared by the server, which builds a page's outline, and the
 * Markdown renderer, which gives each heading the same id, so outline links land.
 */

/** A heading's id from its text: `Step 1 - Onboarding` → `step-1-onboarding`. */
export function headingId(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replaceAll(/[^\w\s-]/g, "")
      .trim()
      .replaceAll(/[\s_]+/g, "-")
      .replaceAll(/-+/g, "-") || "section"
  );
}

const TEXT_ENTITIES = new Map([
  ["&amp;", "&"],
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"'],
  ["&#39;", "'"],
]);

/**
 * The text a rendered heading is named by: its HTML with the tags stripped and the entities the
 * renderer writes decoded, `<h2>Q&amp;A <em>notes</em></h2>` → `Q&A notes`.
 */
export function renderedHeadingText(html: string): string {
  return html
    .replaceAll(/<[^>]*>/g, "")
    .replaceAll(/&(amp|lt|gt|quot|#39);/g, (entity) => TEXT_ENTITIES.get(entity) ?? entity)
    .trim();
}

/** Ids for headings in document order, a repeated one numbered: `notes`, `notes-1`. */
export function headingIds(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = headingId(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  };
}

/**
 * A link to a heading by its id, put inside the heading at its end: `#`, shown on hover, so a
 * section can be linked to. Ids are already safe in an attribute (`headingIds`, or checked by
 * whatever sanitized the HTML). Styled by `prose.module.css`.
 */
export function headingAnchor(id: string): string {
  return `<a class="heading-anchor" href="#${id}" aria-label="Link to this section"></a>`;
}
