import { renderInBrowser } from "@graffiti/ui/browser-testing";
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
    const field = page.getByRole("textbox", { name: "UEN" });

    await userEvent.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(["%PDF-1.7"], "price.pdf", { type: "application/pdf" }),
    );

    await expect.element(page.getByText(/Enter your company’s UEN/)).toBeVisible();
    await expect.element(field).toHaveFocus();
    expect(onChanged).not.toHaveBeenCalled();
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

    const field = page.getByRole("textbox", { name: "UEN" });

    await field.fill("201912345k");
    await expect.element(page.getByText("Registered as UP EXAMPLE PTE. LTD.")).toBeVisible();
    await field.fill("201912345Z");
    await expect.element(page.getByText(/isn’t in ACRA’s register/)).toBeVisible();
  });
});
