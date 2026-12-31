import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { UploadByEmailButton } from "./UploadByEmailButton.tsx";

const ADDRESS = "estate@mail.example";
const CLOSES_AFTER_MS = 1000;

const box = page.getByRole("dialog", { name: "Add files by email" });

const wait = async (ms: number) => await new Promise((resolve) => setTimeout(resolve, ms));

const copyAddress = async () => {
  renderInBrowser(<UploadByEmailButton address={ADDRESS} closesAfterMs={CLOSES_AFTER_MS} />);
  await page.getByRole("button", { name: "Upload via Email" }).click();
};

describe("UploadByEmailButton", () => {
  it("copies the address in one click, says so, and closes by itself", async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    await copyAddress();

    await expect.element(box.getByText("Address copied")).toBeVisible();
    expect(write.mock.calls).toEqual([[ADDRESS]]);
    await expect.element(box).not.toBeInTheDocument();
  });

  it("stays while it's pointed at", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    await copyAddress();
    await userEvent.hover(box);
    await wait(CLOSES_AFTER_MS * 1.5);
    await expect.element(box).toBeVisible();

    await userEvent.unhover(box);
    await expect.element(box).not.toBeInTheDocument();
  });

  it("stays with the address when the browser refuses the copy", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Refused"));

    await copyAddress();
    await expect
      .element(box.getByText("Couldn’t copy. The browser blocked the clipboard."))
      .toBeVisible();
    await wait(CLOSES_AFTER_MS * 1.5);
    await expect.element(box.getByText("estate@mail.example")).toBeVisible();
  });
});
