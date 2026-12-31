import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "./browser-testing.tsx";
import { PageDropZone } from "./PageDropZone.tsx";

describe("PageDropZone", () => {
  it("takes files dropped on anything in the window, and says what a drop will do", async () => {
    const { dropped, header } = drawPage();
    const files = dragFiles(["lease.pdf", "application/pdf"], ["annex.pdf", "application/pdf"]);

    header().dispatchEvent(dragEvent("dragover", files));
    await expect.element(page.getByText("Drop to upload 2 files")).toBeVisible();

    header().dispatchEvent(dragEvent("drop", files));
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
    expect(dropped).toEqual([["lease.pdf", "annex.pdf"]]);
  });

  it("takes a file the system gives no type", async () => {
    const { dropped, header } = drawPage();
    const files = dragFiles(["lease.pdf", ""]);

    header().dispatchEvent(dragEvent("dragover", files));
    await expect.element(page.getByText("Drop to upload 1 file")).toBeVisible();

    header().dispatchEvent(dragEvent("drop", files));
    expect(dropped).toEqual([["lease.pdf"]]);
  });

  it("takes a drop with one file of the wrong type among them, counting only the ones it takes", async () => {
    const { dropped, header } = drawPage();
    const files = dragFiles(
      ["lease.pdf", "application/pdf"],
      ["tour.mp4", "video/mp4"],
      ["annex.pdf", "application/pdf"],
    );

    header().dispatchEvent(dragEvent("dragover", files));
    await expect.element(page.getByText("Drop to upload 2 files")).toBeVisible();

    header().dispatchEvent(dragEvent("drop", files));
    expect(dropped).toEqual([["lease.pdf", "tour.mp4", "annex.pdf"]]);
  });

  it("says it won't take another kind of file while one is over it", async () => {
    const { header } = drawPage();
    const files = dragFiles(["photo.png", "image/png"]);
    const over = dragEvent("dragover", files);

    header().dispatchEvent(over);

    await expect.element(page.getByText("Only PDFs")).toBeVisible();
    expect(over.dataTransfer?.dropEffect).toBe("none");
  });

  it("takes nothing under an open dialog, and keeps the browser from opening the file", () => {
    const { dropped } = drawPage(<div role="dialog" aria-modal="true" aria-label="Feedback" />);
    const files = dragFiles(["lease.pdf", "application/pdf"]);
    const dialog = page.getByRole("dialog").element();
    const drop = dragEvent("drop", files);

    dialog.dispatchEvent(dragEvent("dragover", files));
    dialog.dispatchEvent(drop);

    expect(dropped).toEqual([]);
    expect(drop.defaultPrevented).toBe(true);
    expect(page.getByRole("status").query()).toBeNull();
  });

  it("still takes them over a panel that leaves the page usable", () => {
    const { dropped } = drawPage(
      <div role="dialog" aria-modal="true" aria-label="Lease" data-takes-page-drops />,
    );

    page
      .getByRole("dialog")
      .element()
      .dispatchEvent(dragEvent("drop", dragFiles(["lease.pdf", "application/pdf"])));

    expect(dropped).toEqual([["lease.pdf"]]);
  });
});

const drawPage = (over?: React.ReactNode) => {
  const dropped: Array<Array<string>> = [];

  renderInBrowser(
    <>
      <header>Estate</header>
      {over}
      <PageDropZone
        accept="application/pdf"
        refusedLabel="Only PDFs"
        onFiles={(files) => dropped.push(files.map(({ name }) => name))}
      />
    </>,
  );

  return { dropped, header: () => page.getByRole("banner").element() };
};

const dragFiles = (...files: Array<[name: string, type: string]>) => {
  const transfer = new DataTransfer();

  for (const [name, type] of files) {
    transfer.items.add(new File(["%PDF"], name, { type }));
  }

  return transfer;
};

const dragEvent = (type: "dragover" | "drop", dataTransfer: DataTransfer) =>
  new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true });
