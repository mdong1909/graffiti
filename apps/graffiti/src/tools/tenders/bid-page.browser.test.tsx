import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { PDF } from "@libpdf/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { BidPage } from "./bid-page";

const drawBidPage = () => {
  const onChanged = vi.fn(async () => {});

  renderInBrowser(
    <BidPage
      token="token"
      teamName="Example Estate"
      vendorName="Up Example"
      tender={{ title: "Lift maintenance", description: "", closesAt: "tomorrow", isClosed: false }}
      bid={null}
      uen={null}
      hasDeclined={false}
      asksToDecline={false}
      onChanged={onChanged}
    />,
  );

  return onChanged;
};

describe("the bid page", () => {
  it("sends nothing without a UEN, and goes to the field that needs it", async () => {
    const onChanged = drawBidPage();
    const field = page.getByRole("textbox", { name: "Company UEN" });

    await userEvent.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(["%PDF-1.7"], "price.pdf", { type: "application/pdf" }),
    );

    await expect.element(page.getByText(/Enter your company’s UEN/)).toBeVisible();
    await expect.element(field).toHaveFocus();
    const preview = page.getByRole("link", { name: "Preview price.pdf" });
    expect(preview.element().getAttribute("href")).toMatch(/^blob:/);
    await field.fill("201912345K");
    await page.getByRole("button", { name: "Remove PDF" }).click();
    await expect.element(page.getByText(/You haven’t sent a bid yet/)).toBeVisible();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("combines dropped PDFs in order for preview and keeps the UEN with the bid", async () => {
    drawBidPage();
    const transfer = new DataTransfer();
    await page.getByRole("textbox", { name: "Company UEN" }).fill("2019 12345k");
    for (const width of [410, 520]) {
      const pdf = PDF.create();
      pdf.addPage({ width, height: 610 });
      transfer.items.add(
        new File([new Uint8Array(await pdf.save())], `${width}.pdf`, { type: "application/pdf" }),
      );
    }
    page
      .getByText(/You haven’t sent a bid yet/)
      .element()
      .dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: transfer }));
    await expect.element(page.getByText(/410.pdf → 520.pdf/)).toBeVisible();
    await expect.element(page.getByText(/submit this PDF with UEN 201912345K/)).toBeVisible();
    const link = page.getByRole("link", { name: "Preview Combined bid.pdf" }).element();
    const response = await fetch(link.getAttribute("href")!);
    const merged = await PDF.load(new Uint8Array(await response.arrayBuffer()));
    expect(merged.getPages().map((entry) => entry.getMediaBox().width)).toEqual([410, 520]);
  });

  it("shows the name ACRA has for the UEN, and says when there is none", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      Response.json({
        entry: url.endsWith("201912345K")
          ? { acraStatus: "registered", acraName: "UP EXAMPLE PTE. LTD." }
          : { acraStatus: "not-found", acraName: null },
      }),
    );
    drawBidPage();

    const field = page.getByRole("textbox", { name: "Company UEN" });

    await field.fill("201912345k");
    await expect.element(page.getByText("Registered as UP EXAMPLE PTE. LTD.")).toBeVisible();
    await field.fill("201912345Z");
    await expect.element(page.getByText(/isn’t in ACRA’s register/)).toBeVisible();
  });
});
