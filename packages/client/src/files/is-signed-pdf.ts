import type { PDF, PdfObject } from "@libpdf/core";

/** Looks at everything in it, because a signature can be in a form's field or stand for the whole document. */
export const isSignedPdf = (pdf: PDF) => {
  const seen = new Set<PdfObject>();
  const left: Array<PdfObject | null> = [pdf.getCatalog()];

  while (left.length > 0) {
    const next = left.pop();
    const value = next?.type === "ref" ? pdf.getObject(next) : next;

    if (!value || seen.has(value)) {
      continue;
    }

    if (value.type === "array") {
      seen.add(value);
      left.push(...value);
    }

    if (value.type === "dict" || value.type === "stream") {
      // The bytes a signature covers.
      if (value.has("ByteRange")) {
        return true;
      }

      seen.add(value);

      for (const [, entry] of value) {
        left.push(entry);
      }
    }
  }

  return false;
};
