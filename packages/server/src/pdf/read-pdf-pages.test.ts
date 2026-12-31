import { PDF } from "@libpdf/core";
import { describe, expect, it } from "vite-plus/test";

import { readPdfPages } from "./read-pdf-pages.ts";

describe("readPdfPages", () => {
  it("keeps each page's words apart, and a page without any in its place", async () => {
    const pdf = PDF.create();

    pdf.addPage().drawText("Lift maintenance");
    pdf.addPage();
    pdf.addPage().drawText("It excludes vandalism");

    expect(await readPdfPages(await pdf.save())).toEqual([
      "Lift maintenance",
      "",
      "It excludes vandalism",
    ]);
  });

  it("gives nothing for a PDF that needs a password, or isn't one", async () => {
    const pdf = PDF.create();

    pdf.addPage().drawText("Secret");
    pdf.setProtection({ userPassword: "a", ownerPassword: "b" });

    expect(await readPdfPages(await pdf.save())).toBe(null);
    expect(await readPdfPages(new TextEncoder().encode("not a PDF"))).toBe(null);
  });
});
