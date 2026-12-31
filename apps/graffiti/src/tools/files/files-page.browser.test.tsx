import {
  DocumentStatus,
  FieldType,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { mouse } from "@graffiti/testing/mouse";
import { PDF } from "@libpdf/core";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { makeField } from "../esignature/testing/draw-editor";
import { readFieldBox, readFieldText } from "../esignature/testing/page-canvas";
import { preparePdfViewer } from "../esignature/viewer/pdf-viewer-lazy";
import { drawFilesPage } from "./testing/draw-files-page";

const tileOf = (name: string) => page.getByRole("article", { name });
const panelOf = (name: string) => page.getByRole("dialog", { name });

const openPanel = async (name: string) => {
  await tileOf(name).click();

  const panel = panelOf(name);

  await expect.element(panel).toBeVisible();

  return panel;
};

const openDetails = async (name: string) => {
  const panel = await openPanel(name);

  await panel.getByText("Details", { exact: true }).click();

  return panel;
};

const chooseFromTile = async (name: string, action: string) => {
  await page.getByRole("button", { name: `More for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
};

const confirm = async (title: string, action: string) => {
  await page
    .getByRole("dialog", { name: title })
    .getByRole("button", { name: action, exact: true })
    .click();
  await expect.element(page.getByRole("dialog", { name: title })).not.toBeInTheDocument();
};

const LIFT = { id: "lift", name: "Lift contract" };
const GARDEN = { id: "garden", name: "Garden contract" };

const FINANCE = {
  id: "finance",
  name: "Finance",
  description: "Estate accounts",
  aliases: ["Accounts"],
  filingRules: [],
  rulesEnabled: true,
  color: "green" as const,
};

describe("uploading by email", () => {
  it("is offered beside Upload when the estate has an address", async () => {
    await drawFilesPage({ files: [LIFT], filesEmail: "estate@mail.example" });

    await expect.element(page.getByRole("button", { name: "Upload via Email" })).toBeVisible();
  });

  it("isn't offered without an address", async () => {
    await drawFilesPage({ files: [LIFT] });

    await expect.element(page.getByRole("button", { name: "Upload", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Upload via Email" }).query()).toBeNull();
  });
});

describe("a file's details", () => {
  it("change where they are: a click opens the description, leaving saves it and Esc doesn't", async () => {
    await drawFilesPage({
      files: [{ ...LIFT, description: "Lift maintenance" }],
    });

    const panel = await openDetails(LIFT.name);

    await panel.getByRole("button", { name: "Edit description" }).click();
    await panel.getByRole("textbox", { name: "Description" }).fill("Something else");
    await userEvent.keyboard("{Escape}");
    await expect.element(panel.getByText("Lift maintenance")).toBeVisible();

    await panel.getByRole("button", { name: "Edit description" }).click();
    await panel.getByRole("textbox", { name: "Description" }).fill("Two lifts, for a year");
    await panel.getByText("Added", { exact: true }).click();
    await expect
      .element(panel.getByRole("button", { name: "Edit description" }))
      .toHaveTextContent("Two lifts, for a year");
  });

  it("keep a description that's being typed when a click beside the panel closes it", async () => {
    await drawFilesPage({ files: [LIFT] });

    const panel = await openDetails(LIFT.name);

    await panel.getByRole("button", { name: "Add description" }).click();
    await panel.getByRole("textbox", { name: "Description" }).fill("Two lifts, for a year");
    await page.getByRole("main").click({ position: { x: 8, y: 8 } });
    await expect.element(panel).not.toBeInTheDocument();

    await openDetails(LIFT.name);
    await expect
      .element(panel.getByRole("button", { name: "Edit description" }))
      .toHaveTextContent("Two lifts, for a year");
  });

  it("have a vendor only once one is known, and the menu sets it", async () => {
    await drawFilesPage({ files: [LIFT], vendorNames: ["Up Example", "Dry Example"] });

    const panel = await openDetails(LIFT.name);

    expect(panel.getByText("Vendor", { exact: true }).query()).toBeNull();

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Set vendor" })).toBeVisible();
    expect(readMenu()).toEqual(["Download", "Set vendor"]);
    await page.getByRole("menuitem", { name: "Set vendor" }).click();

    const dialog = page.getByRole("dialog", { name: "Vendor" });

    await dialog.getByLabelText("Who it’s from or about").fill("Up Example");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    await panel.getByRole("button", { name: "Edit vendor: Up Example" }).click();
    await panel.getByRole("combobox", { name: "Vendor" }).fill("Dry");
    await page.getByRole("option", { name: "Dry Example" }).click();
    await expect
      .element(panel.getByRole("button", { name: "Edit vendor: Dry Example" }))
      .toBeVisible();
    await expect.element(panel.getByRole("link", { name: "Open Dry Example" })).toBeVisible();
  });
});

describe("an open file's issues", () => {
  it("are under its name with their project, or among its details without one", async () => {
    await drawFilesPage({
      files: [
        {
          ...LIFT,
          issues: [
            { number: 52, title: "Weekly updates", project: { id: "paint", name: "Repainting" } },
            { number: 7, title: "Loose tiles", project: null },
          ],
        },
      ],
    });

    const panel = await openPanel(LIFT.name);

    await expect
      .element(panel.getByRole("link", { name: "Repainting" }))
      .toHaveAttribute("href", "/issues?project=paint");
    await expect
      .element(panel.getByRole("link", { name: "#52 Weekly updates" }))
      .toHaveAttribute("href", "/issues?issue=52");
    await expect.element(panel.getByText("#7 Loose tiles")).not.toBeInTheDocument();

    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByRole("link", { name: "#7 Loose tiles" })).toBeVisible();
    expect(panel.getByRole("link", { name: "#52 Weekly updates" }).elements()).toHaveLength(1);
  });
});

describe("the C shortcut", () => {
  it("shows only the key when hovering over Upload", async () => {
    await drawFilesPage({ files: [LIFT] });
    await page.getByRole("button", { name: "Upload" }).hover();
    await expect.poll(() => page.getByRole("tooltip").element().textContent).toBe("C");
  });

  it.each([
    { screen: "wide", width: 1200 },
    { screen: "narrow", width: 400 },
  ])("opens the file picker on a $screen screen", async ({ width }) => {
    const before = { width: window.innerWidth, height: window.innerHeight };

    onTestFinished(async () => await page.viewport(before.width, before.height));
    await page.viewport(width, 800);
    await drawFilesPage({ files: [LIFT] });
    await expect.element(page.getByRole("button", { name: "Upload" })).toBeVisible();

    const onPick = watchFilePicker();

    await userEvent.keyboard("c");
    await vi.waitFor(() => expect(onPick).toHaveBeenCalledOnce());
  });
});

/** Keeps the browser's own file picker shut. */
const watchFilePicker = () => {
  const onPick = vi.fn((event: Event) => event.preventDefault());

  document.querySelector('input[type="file"]')?.addEventListener("click", onPick);

  return onPick;
};

const signing = (status: DocumentStatus) => [{ id: "request", fileId: LIFT.id, status }];

describe("a tile's label", () => {
  it("counts who has signed until everyone has", async () => {
    await drawFilesPage({
      files: [{ ...LIFT, signedCount: 1, signerCount: 2 }],
      requests: signing(DocumentStatus.PENDING),
    });
    await expect.element(tileOf(LIFT.name)).toMatchTextContent(/1 of 2 signed/);
  });

  it("says Signed as soon as everyone has, before the signed PDF is made", async () => {
    await drawFilesPage({
      files: [{ ...LIFT, signedCount: 1, signerCount: 1 }],
      requests: signing(DocumentStatus.PENDING),
    });
    await expect.element(tileOf(LIFT.name).getByText("Signed", { exact: true })).toBeVisible();
  });

  it("still says Signed once the PDF is made, with nothing else", async () => {
    await drawFilesPage({
      files: [
        {
          ...LIFT,
          signedCount: 1,
          signedOn: "2026-01-01",
        },
      ],
      requests: signing(DocumentStatus.COMPLETED),
    });
    await expect.element(tileOf(LIFT.name).getByText("Signed", { exact: true })).toBeVisible();
    expect(tileOf(LIFT.name).getByText(/Added/).query()).toBeNull();
  });
});

describe("a vendor's bid", () => {
  const BID = { id: "bid", name: "Up Example - Lifts", vendor: "Up Example", tenderId: "tender_1" };

  it("is locked until its tender closes, with nothing to open or download", async () => {
    await drawFilesPage({
      files: [{ ...BID, canDelete: false, lockedUntil: "2027-01-09T04:00:00.000Z" }],
    });
    await expect.element(tileOf(BID.name)).toMatchTextContent(/Opens Jan 9/);
    expect(page.getByRole("button", { name: `More for ${BID.name}` }).query()).toBeNull();

    const panel = await openPanel(BID.name);

    await expect.element(panel.getByText(/Nobody here can open it/)).toBeVisible();
    await expect.element(panel.getByRole("link", { name: "Open tender" })).toBeVisible();
    expect(panel.getByRole("button", { name: "Request signatures" }).query()).toBeNull();

    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByText("Opens", { exact: true })).toBeVisible();
    expect(panel.getByRole("button", { name: /More actions|Add tag/ }).query()).toBeNull();
  });

  it("opens as any PDF does after that", async () => {
    await drawFilesPage({ files: [{ ...BID, canDelete: false }] });
    expect(tileOf(BID.name).getByText(/Opens/).query()).toBeNull();

    const panel = await openDetails(BID.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
    // It stays its vendor's.
    expect(readMenu()).toEqual(["Download"]);
    expect(panel.getByRole("button", { name: /description|Edit vendor/ }).query()).toBeNull();
  });
});

describe("the panel of an open file", () => {
  it("leaves the page's shortcuts on", async () => {
    await drawFilesPage({ files: [LIFT] });
    await openPanel(LIFT.name);

    const onPick = watchFilePicker();

    await userEvent.keyboard("c");
    await vi.waitFor(() => expect(onPick).toHaveBeenCalledOnce());
  });

  it("changes to another tile's file, and closes on a click beside the tiles", async () => {
    await drawFilesPage({ files: [LIFT, GARDEN] });
    await openPanel(LIFT.name);

    await tileOf(GARDEN.name).getByText(GARDEN.name).click();
    await expect.element(panelOf(GARDEN.name)).toBeVisible();
    await expect.element(panelOf(LIFT.name)).not.toBeInTheDocument();

    await page.getByRole("main").click({ position: { x: 8, y: 8 } });
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes only the inline tag picker on the first Escape", async () => {
    await drawFilesPage({ files: [LIFT] });
    const panel = await openPanel(LIFT.name);
    await panel.getByRole("button", { name: "Add tag" }).click();
    const input = page.getByRole("textbox", { name: "Find a tag" });
    await input.fill("Lift");
    await userEvent.keyboard("{Escape}");
    await expect.element(input).not.toBeInTheDocument();
    await expect.element(panel).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(panel).not.toBeInTheDocument();
  });

  it.each([
    { answer: "Accept Finance", says: "Remove Finance" },
    { answer: "Dismiss Finance", says: null },
  ])("takes $answer for a suggested tag over the PDF, and undoes it", async ({ answer, says }) => {
    await drawFilesPage({
      files: [{ ...LIFT, unsureCategories: ["Finance"] }],
      categories: [FINANCE],
      // Council can tag files too.
      role: EstateMemberRole.COUNCIL,
    });

    const panel = await openPanel(LIFT.name);

    await expect.element(tileOf(LIFT.name).getByText("Finance?")).toBeVisible();
    await panel.getByRole("button", { name: answer }).click();
    await expect.element(panel.getByText("Finance?")).not.toBeInTheDocument();

    if (says) {
      await expect.element(panel.getByRole("button", { name: says })).toBeVisible();
    }

    await panel.getByRole("button", { name: "Undo" }).click();
    await expect.element(panel.getByRole("button", { name: answer })).toBeVisible();
  });

  it("adds a tag by another name for it, and its × takes it off", async () => {
    await drawFilesPage({ files: [LIFT], categories: [FINANCE] });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "Add tag" }).click();
    await page.getByRole("textbox", { name: "Find a tag" }).fill("accounts");
    await userEvent.keyboard("{Enter}");
    await expect.element(tileOf(LIFT.name).getByText("Finance")).toBeVisible();

    await panel.getByRole("button", { name: "Remove Finance" }).click();
    await expect.element(tileOf(LIFT.name).getByText("No tags")).toBeVisible();
  });

  it("creates a tag from the name typed to find one, and puts it on the file", async () => {
    await drawFilesPage({ files: [LIFT], categories: [FINANCE] });

    const panel = await openPanel(LIFT.name);
    const input = page.getByRole("textbox", { name: "Find a tag" });

    await panel.getByRole("button", { name: "Add tag" }).click();
    // Another name for one there is.
    await input.fill("accounts");
    expect(page.getByRole("button", { name: /^Create/ }).query()).toBeNull();

    await input.fill(" Pool ");
    await expect.element(page.getByRole("button", { name: "Create “Pool”" })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(panel.getByRole("button", { name: "Remove Pool" })).toBeVisible();
    await expect.element(tileOf(LIFT.name).getByText("Pool")).toBeVisible();
  });

  it("takes a PDF dropped on it, and stays open when the notice about it is dismissed", async () => {
    await drawFilesPage({ files: [LIFT] });

    const panel = await openPanel(LIFT.name);

    // Nothing here answers an upload, so it fails.
    drop(panel.element(), new File(["%PDF-"], "Lease.pdf", { type: "application/pdf" }));
    await expect.element(page.getByText("Lease.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect.element(page.getByText("Lease.pdf")).not.toBeInTheDocument();
    await expect.element(panel).toBeVisible();
  });

  it("doesn't send a PDF that's already in Files, and leads to the one there", async () => {
    await drawFilesPage({
      files: [LIFT],
      copies: {
        // Of "%PDF-".
        "38523c087796e5d5dd1cf9bad1fb026781a838dd9dd2cf8af58b9f6502a46778": LIFT.id,
      },
    });

    drop(document.body, new File(["%PDF-"], "Lift (1).pdf", { type: "application/pdf" }));
    await expect.element(page.getByText("This file is already in Files")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Upload anyway, Lift (1).pdf" }))
      .toBeVisible();
    await expect.element(page.getByText(/^Added .+ by /)).toBeVisible();

    // Another batch doesn't take the question away.
    drop(document.body, new File(["%PDF-1"], "Lease.pdf", { type: "application/pdf" }));
    await expect.element(page.getByRole("button", { name: "Retry Lease.pdf" })).toBeVisible();
    await expect.element(page.getByText("This file is already in Files")).toBeVisible();
    await page.getByRole("link", { name: LIFT.name }).click();
    await expect.element(panelOf(LIFT.name)).toBeVisible();
  });
});

describe("the PDF of an open file", () => {
  it("is fetched while the pointer rests on its tile, and not again when it opens", async () => {
    // Where the last test left the pointer, a tile would be under it at once.
    await mouse.move(0, 0);
    await drawFilesPage({ files: [GARDEN] });

    const fetched = watchPdfFetches();

    await tileOf(GARDEN.name).getByRole("button", { name: GARDEN.name, exact: true }).hover();
    await expect.poll(() => fetched()).toEqual(["/api/files/pdf/pdf_garden"]);

    const panel = await openPanel(GARDEN.name);

    await expect.poll(() => panel.element().querySelector("[data-pdf-content] img")).not.toBeNull();
    expect(fetched()).toEqual(["/api/files/pdf/pdf_garden"]);
  });

  it("is fetched once when its tile is clicked before the pointer has rested on it", async () => {
    const lease = { id: "lease", name: "Lease" };

    // A viewer that's already loaded takes the PDF at once, before the pointer has rested.
    await preparePdfViewer();
    await mouse.move(0, 0);
    await drawFilesPage({ files: [lease] });

    const fetched = watchPdfFetches();
    const panel = await openPanel(lease.name);

    await expect.poll(() => panel.element().querySelector("[data-pdf-content] img")).not.toBeNull();
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    expect(fetched()).toEqual(["/api/files/pdf/pdf_lease"]);
  });

  it("is only signing's copy while it's being signed", async () => {
    await drawFilesPage({
      files: [LIFT],
      requests: [{ id: "envelope_1", fileId: LIFT.id, status: DocumentStatus.PENDING }],
    });

    const fetched = watchPdfFetches();
    const panel = await openPanel(LIFT.name);

    await expect.poll(() => panel.element().querySelector("[data-pdf-content] img")).not.toBeNull();
    expect(fetched()).toHaveLength(1);
    expect(fetched()[0]).toContain("envelope_1");
  });

  it.each([
    {
      who: "someone who has signed",
      signingStatus: SigningStatus.SIGNED,
      isInserted: true,
      text: "Ann Lee",
      box: false,
    },
    {
      who: "someone who hasn't",
      signingStatus: SigningStatus.NOT_SIGNED,
      isInserted: true,
      text: "Signature",
      box: true,
    },
    {
      who: "someone who has yet to fill it in",
      signingStatus: SigningStatus.NOT_SIGNED,
      isInserted: false,
      text: "Signature",
      box: true,
    },
  ])("draws the signature field of $who, boxed only until then", async (signer) => {
    await drawFilesPage({
      files: [LIFT],
      requests: [
        {
          id: "envelope_1",
          fileId: LIFT.id,
          status: DocumentStatus.PENDING,
          recipient: { signingStatus: signer.signingStatus },
          fields: [makeField({ type: FieldType.SIGNATURE, inserted: signer.isInserted })],
          typedSignatures: { field_1: "Ann Lee" },
        },
      ],
    });

    const panel = await openPanel(LIFT.name);

    await expect.poll(() => readFieldText("field_1"), { timeout: 10_000 }).toBe(signer.text);
    expect(readFieldBox("field_1").isVisible).toBe(signer.box);

    const about = panel.getByRole("button", { name: "About Ann’s field" });

    await expect.poll(() => about.query() !== null).toBe(signer.box);
  });

  it("scrolls no further than its last page on a phone", async () => {
    const before = { width: window.innerWidth, height: window.innerHeight };

    onTestFinished(async () => await page.viewport(before.width, before.height));
    await page.viewport(390, 600);
    await drawFilesPage({ files: [LIFT] });

    const panel = await openPanel(LIFT.name);

    await expect.poll(() => panel.element().querySelector("[data-pdf-content] img")).not.toBeNull();

    const pages = panel.element().querySelector("[data-pdf-content]");
    const scroller = pages?.parentElement?.parentElement;

    if (!pages || !scroller) {
      throw new Error("The PDF isn't drawn");
    }

    scroller.scrollTop = scroller.scrollHeight;
    expect(scroller.scrollTop).toBeGreaterThan(0);

    const roomBelow =
      scroller.getBoundingClientRect().bottom - pages.getBoundingClientRect().bottom;

    expect(roomBelow).toBeLessThanOrEqual(10);
    // An iPhone would otherwise bounce past it.
    expect(getComputedStyle(scroller).overscrollBehaviorY).toBe("none");
  });

  it("turns one page at a time, with its fields, until it's closed", async () => {
    await drawFilesPage({
      files: [LIFT],
      requests: [
        {
          id: "envelope_1",
          fileId: LIFT.id,
          status: DocumentStatus.PENDING,
          fields: [makeField({ type: FieldType.SIGNATURE })],
        },
      ],
    });

    const pdf = await makePdf({ pageCount: 3 });

    vi.stubGlobal("fetch", async () => new Response(pdf));

    const panel = await openPanel(LIFT.name);
    const readShape = (pageNumber: number) => {
      const box = panel
        .element()
        .querySelector(`img[data-page-number="${pageNumber}"]`)
        ?.getBoundingClientRect();

      return box && { width: Math.round(box.width), isWide: box.width > box.height };
    };
    const about = panel.getByRole("button", { name: "About Ann’s field" });

    /** How far across and down the page the field's mark is, in percent. */
    const readFieldCorner = () => {
      const mark = about.element().getBoundingClientRect();
      const image = panel.element().querySelector('img[data-page-number="1"]');
      const box = image?.getBoundingClientRect() ?? new DOMRect();

      return {
        x: Math.round(((mark.left - box.left) / box.width) * 100),
        y: Math.round(((mark.top - box.top) / box.height) * 100),
      };
    };

    await expect.element(about).toBeInTheDocument();
    await expect.poll(() => readShape(2)?.isWide).toBe(false);
    await expect.poll(() => readFieldCorner().x).toBeGreaterThan(0);

    const upright = readShape(1);
    const corner = readFieldCorner();

    expect(corner.x).not.toBe(corner.y);

    await panel.getByRole("button", { name: "Rotate page 1" }).click();
    await expect.poll(() => readShape(1)).toEqual({ width: upright?.width, isWide: true });
    expect(readShape(2)?.isWide).toBe(false);

    // Clockwise, what was near the top is now near the right.
    await expect.poll(readFieldCorner).toEqual({ x: 100 - corner.y, y: corner.x });

    await userEvent.keyboard("{Escape}");
    await expect.element(panel).not.toBeInTheDocument();
    await openPanel(LIFT.name);
    await expect.poll(() => readShape(1)?.isWide).toBe(false);
  });

  it("keeps a page in sight when turning it makes it shorter", async () => {
    await drawFilesPage({ files: [LIFT] });

    const panel = await openPanel(LIFT.name);
    const turn = panel.getByRole("button", { name: "Rotate page 1" });

    await expect.element(turn).toBeVisible();

    const scroller = panel.element().querySelector("[data-pdf-content]")
      ?.parentElement?.parentElement;
    const firstPage = panel.element().querySelector("[data-turn]");

    if (!scroller || !firstPage) {
      throw new Error("The PDF isn't drawn");
    }

    scroller.scrollTop = firstPage.getBoundingClientRect().height - 100;
    await turn.click();
    await expect
      .poll(() => firstPage.getBoundingClientRect().top - scroller.getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(0);
  });

  it("shows the picture of its first page until it's there", async () => {
    await drawFilesPage({ files: [{ ...LIFT, hasPreview: true }] });

    // Its tile loads only the part it shows.
    expect(document.querySelector("article img")?.getAttribute("src")).toBe(
      "/api/files/preview/pdf_lift?for=tile",
    );

    vi.stubGlobal("fetch", async () => await new Promise<Response>(() => {}));

    const panel = await openPanel(LIFT.name);

    await expect
      .poll(() => panel.element().querySelector("[data-first-page-picture]")?.getAttribute("src"))
      .toBe("/api/files/preview/pdf_lift");
  });
});

describe("a file's request for signatures", () => {
  const pending = { id: "envelope_1", fileId: LIFT.id, status: DocumentStatus.PENDING };
  const refused = {
    ...pending,
    status: DocumentStatus.REJECTED,
    recipient: {
      signingStatus: SigningStatus.REJECTED,
      rejectionReason: "The price is wrong",
    },
  };

  it.each([
    { role: EstateMemberRole.AGENT, actions: ["Download", "Set vendor", "Cancel request"] },
    { role: EstateMemberRole.COUNCIL, actions: ["Download", "Set vendor", "Cancel request"] },
  ])("has a menu while it's out, for a $role", async ({ role, actions }) => {
    await drawFilesPage({ files: [LIFT], requests: [pending], role });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
    expect(readMenu()).toEqual(actions);
  });

  it.each([
    { status: DocumentStatus.DRAFT, actions: ["Download", "Set vendor"] },
    { status: DocumentStatus.COMPLETED, actions: ["Audit certificate", "Set vendor"] },
    { status: DocumentStatus.REJECTED, actions: ["Download", "Set vendor"] },
    { status: DocumentStatus.CANCELLED, actions: ["Download", "Set vendor"] },
  ])("has $actions in its menu when it's $status", async ({ status, actions }) => {
    await drawFilesPage({ files: [LIFT], requests: [{ ...pending, status }] });

    const panel = await openDetails(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Set vendor" })).toBeVisible();
    expect(readMenu()).toEqual(actions);
  });

  it("has an audit log only once it's sent", async () => {
    await drawFilesPage({
      files: [LIFT, GARDEN],
      requests: [
        { ...pending, status: DocumentStatus.DRAFT },
        { ...pending, id: "envelope_2", fileId: GARDEN.id },
      ],
    });

    const draft = await openDetails(LIFT.name);

    await expect.element(draft.getByText("ann@example.com")).toBeVisible();
    expect(draft.getByRole("region", { name: "Audit log" }).query()).toBeNull();
    await userEvent.keyboard("{Escape}");

    const sent = await openDetails(GARDEN.name);

    await expect.element(sent.getByRole("region", { name: "Audit log" })).toBeVisible();
  });

  it("is emailed again from its signer's row, which the audit log then says", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openDetails(LIFT.name);
    const logs = panel.getByRole("region", { name: "Audit log" });

    await expect.element(logs.getByText("Nothing has happened yet")).toBeVisible();
    expect(panel.getByRole("button", { name: "Copy link" }).query()).toBeNull();

    await panel.getByRole("button", { name: "Resend" }).click();
    await expect.element(panel.getByRole("button", { name: "Sent" })).toBeDisabled();
    await expect.element(logs.getByText("You resent an email to ann@example.com")).toBeVisible();
    await expect.element(logs.getByText("Me · me@example.com · Chrome · 192.0.2.1")).toBeVisible();
  });

  it("offers its signer's link instead when it was shared by links", async () => {
    await drawFilesPage({ files: [LIFT], requests: [{ ...pending, isByLinks: true }] });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByRole("button", { name: "Copy link" })).toBeVisible();
    expect(panel.getByRole("button", { name: "Resend" }).query()).toBeNull();
  });

  it.each([
    { how: "email", isByLinks: false },
    { how: "links", isByLinks: true },
  ])("offers council the signing action for requests shared by $how", async (sent) => {
    await drawFilesPage({
      files: [LIFT],
      requests: [{ ...pending, isByLinks: sent.isByLinks }],
      role: EstateMemberRole.COUNCIL,
    });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByText("ann@example.com")).toBeVisible();
    await expect
      .element(panel.getByRole("button", { name: sent.isByLinks ? "Copy link" : "Resend" }))
      .toBeVisible();
    expect(panel.getByRole("link", { name: "Continue draft" }).query()).toBeNull();
    expect(panel.getByRole("link", { name: "Modify recipients" }).query()).toBeNull();
  });

  it("downloads the PDF as it was sent, or with what's signed so far", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Download" }).click();

    const dialog = page.getByRole("dialog", { name: "Download Files" });

    await expect.element(dialog.getByRole("button", { name: "Original PDF" })).toBeVisible();
    await expect.element(dialog.getByRole("button", { name: "Partial" })).toBeVisible();
  });

  it("is cancelled from the panel, which Esc leaves open behind the question", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openDetails(LIFT.name);
    const question = page.getByRole("dialog", { name: "Are you sure?" });
    const openCancel = async () => {
      await panel.getByRole("button", { name: "More actions" }).click();
      await page.getByRole("menuitem", { name: "Cancel request" }).click();
      await expect.element(question).toBeVisible();
    };

    await openCancel();
    await userEvent.keyboard("{Escape}");
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(panel).toBeVisible();

    await openCancel();
    await confirm("Are you sure?", "Cancel document");
    await expect.element(panel.getByRole("button", { name: "Request signatures" })).toBeVisible();
  });

  it("is cancelled in the panel that had shown it, when cancelled from its tile", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openPanel(LIFT.name);
    const menu = panel.getByRole("button", { name: "More actions" });

    await expect.element(menu).toBeVisible();
    await panel.getByRole("button", { name: "Close" }).click();
    await expect.element(panel).not.toBeInTheDocument();

    await tileOf(LIFT.name).hover();
    await chooseFromTile(LIFT.name, "Cancel request");
    await confirm("Are you sure?", "Cancel document");
    await expect.element(tileOf(LIFT.name)).toMatchTextContent(/Cancelled/);

    await tileOf(LIFT.name).click();
    await expect.element(panel.getByRole("button", { name: "Request signatures" })).toBeVisible();
    await menu.click();
    await expect.element(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
    expect(readMenu()).toEqual(["Download", "Set vendor"]);
  });

  it("says why a signer refused", async () => {
    await drawFilesPage({ files: [LIFT], requests: [refused] });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByText("“The price is wrong”")).toBeVisible();
  });

  it("shows an earlier one under the one sent after it", async () => {
    await drawFilesPage({
      files: [LIFT],
      requests: [
        refused,
        { ...pending, id: "envelope_2", recipient: { id: 2, email: "second@example.com" } },
      ],
    });

    const panel = await openDetails(LIFT.name);
    const earlier = panel.getByRole("region", { name: "Earlier requests" });

    await expect.element(panel.getByText("second@example.com")).toBeVisible();
    await expect.element(earlier.getByText("“The price is wrong”")).toBeVisible();

    await earlier.getByRole("button", { name: "Audit logs of this request" }).click();
    await expect
      .element(page.getByRole("dialog", { name: "Audit Logs" }))
      .toMatchTextContent(/envelope_1/);
  });
});

const CATEGORIZED = {
  files: [
    { ...LIFT, description: "Lift flooring repairs", categories: ["Lifts"] },
    { ...GARDEN, categories: ["Gardens"] },
    { id: "minutes", name: "Minutes" },
  ],
  categories: [
    {
      id: "lifts",
      name: "Lifts",
      description: "",
      aliases: [],
      filingRules: [],
      rulesEnabled: true,
      color: "plum" as const,
    },
    {
      id: "gardens",
      name: "Gardens",
      description: "",
      aliases: [],
      filingRules: [],
      rulesEnabled: true,
      color: "plum" as const,
    },
  ],
};

describe("sorting", () => {
  it("sorts by name, and goes from one file to the next in that order", async () => {
    await drawFilesPage({ files: [LIFT, GARDEN] });

    expect(readNames()).toEqual([LIFT.name, GARDEN.name]);
    await page.getByRole("button", { name: "Sorted by Newest first" }).click();
    await expect
      .element(page.getByRole("menuitemradio", { name: "Newest first" }))
      .toHaveAttribute("aria-checked", "true");
    await page.getByRole("menuitemradio", { name: "Name" }).click();
    await expect.poll(readNames).toEqual([GARDEN.name, LIFT.name]);

    await openPanel(GARDEN.name);
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(panelOf(LIFT.name)).toBeVisible();
  });
});

describe("tag results from shell search", () => {
  it("keeps old category links usable and offers a way back to all files", async () => {
    await drawFilesPage({ ...CATEGORIZED, address: "/files?category=lifts,gardens" });
    await expect.element(tileOf("Minutes")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect.element(tileOf("Minutes")).toBeVisible();
  });
  it("shows the tags of an exact alias match without a local filter", async () => {
    await drawFilesPage(CATEGORIZED);
    await page.getByLabelText("Search files").fill("#elevator");
    await expect
      .element(page.getByRole("heading", { name: "1 file for “#elevator”" }))
      .toBeVisible();
    await expect.element(tileOf(LIFT.name)).toMatchTextContent(/Lifts/);
    await expect.element(tileOf(GARDEN.name)).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Category" })).not.toBeInTheDocument();
  });
});

const readNames = () =>
  page
    .getByRole("article")
    .elements()
    .map((tile) => tile.getAttribute("aria-label"));

const readMenu = () =>
  page
    .getByRole("menuitem")
    .elements()
    .map((item) => item.textContent);

const drop = (target: Element, file: File) => {
  const dataTransfer = new DataTransfer();

  dataTransfer.items.add(file);

  for (const type of ["dragover", "drop"]) {
    target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
  }
};

/** The addresses fetched from here on, answered as before. */
const makePdf = async ({ pageCount }: { pageCount: number }) => {
  const pdf = PDF.create();

  for (let number = 1; number <= pageCount; number += 1) {
    pdf
      .addPage({ width: 595, height: 842 })
      .drawText(`Page ${number}`, { x: 60, y: 760, size: 40 });
  }

  return new Blob([new Uint8Array(await pdf.save())]);
};

const watchPdfFetches = () => {
  const spy = vi.spyOn(globalThis, "fetch");

  return () => spy.mock.calls.map(([input]) => String(input));
};

describe("searching on the page", () => {
  it("shows a file for the words inside it, which only the server has", async () => {
    await drawFilesPage({
      files: [
        { id: "minutes", name: "Minutes" },
        { id: "lease", name: "Lease" },
      ],
      words: { minutes: "the gate was repainted" },
    });

    await page.getByLabelText("Search files").fill("repainted");

    await expect.element(tileOf("Minutes")).toBeVisible();
    await expect
      .element(page.getByRole("heading", { name: "1 file for “repainted”" }))
      .toBeVisible();
    await expect.element(tileOf("Lease")).not.toBeInTheDocument();
  });

  it("asks the server again when the files change", async () => {
    const words: Record<string, string> = { minutes: "the gate was repainted" };

    await drawFilesPage({
      files: [
        { id: "minutes", name: "Minutes" },
        { id: "lease", name: "Lease" },
      ],
      words,
    });

    await page.getByLabelText("Search files").fill("repainted");
    await expect.element(tileOf("Lease")).not.toBeInTheDocument();
    await expect.element(tileOf("Minutes")).toBeVisible();

    words.lease = "repainted too";
    await chooseFromTile("Minutes", "Delete");
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();

    await expect.element(tileOf("Lease")).toBeVisible();
    await expect.element(tileOf("Minutes")).not.toBeInTheDocument();
  });
});

it("hides Request signatures for a non-PDF even when it isn't a photo", async () => {
  await drawFilesPage({ files: [{ id: "notes", name: "Notes", isPdf: false }] });

  const panel = await openPanel("Notes");

  await expect
    .element(panel.getByRole("button", { name: "Request signatures" }))
    .not.toBeInTheDocument();
});

describe("a photo", () => {
  it("opens as a photo to zoom and download, and can't be sent for signatures", async () => {
    await drawFilesPage({
      files: [
        { id: "leak", name: "Leak", isPhoto: true },
        { id: "lease", name: "Lease" },
      ],
    });

    const lease = await openPanel("Lease");

    await expect.element(lease.getByRole("button", { name: "Request signatures" })).toBeVisible();
    await userEvent.keyboard("{Escape}");

    const panel = await openPanel("Leak");
    const photo = panel.getByRole("img", { name: "Leak" });

    await expect.element(photo).toHaveAttribute("src", "/api/files/pdf/pdf_leak");
    await expect
      .element(panel.getByRole("link", { name: "Download" }))
      .toHaveAttribute("href", "/api/files/pdf/pdf_leak?download=1");
    await expect
      .element(panel.getByRole("button", { name: "Request signatures" }))
      .not.toBeInTheDocument();

    await panel.getByRole("button", { name: "Zoom in" }).click();
    await expect.element(panel.getByText("125%")).toBeVisible();
  });

  it("turns a quarter clockwise at a time, as wide as it was", async () => {
    await drawFilesPage({ files: [{ id: "leak", name: "Leak", isPhoto: true }] });

    const panel = await openPanel("Leak");
    const photo = panel.getByRole("img", { name: "Leak" });
    const turn = panel.getByRole("button", { name: "Rotate photo" });
    const readSize = () => {
      const { width, height } = photo.element().getBoundingClientRect();

      return { width: Math.round(width), ratio: Math.round((width / height) * 100) / 100 };
    };

    photo.element().setAttribute("src", WIDE_PHOTO);
    await expect.poll(() => readSize().ratio).toBe(2);

    const { width } = readSize();

    await turn.click();
    expect(readSize()).toEqual({ width, ratio: 0.5 });
    await turn.click();
    expect(readSize()).toEqual({ width, ratio: 2 });
    await turn.click();
    expect(readSize()).toEqual({ width, ratio: 0.5 });
    await turn.click();
    expect(readSize()).toEqual({ width, ratio: 2 });
  });
});

it("lets a contractor upload, read and download, and change nothing", async () => {
  await drawFilesPage({
    files: [{ ...LIFT, vendor: "Up Example", vendorId: "up", canDelete: false }],
    role: EstateMemberRole.CONTRACTOR,
  });

  await expect.element(page.getByRole("button", { name: "Upload" })).toBeVisible();
  await page.getByRole("button", { name: `More for ${LIFT.name}` }).click();
  await expect.element(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
  expect(readMenu()).toEqual(["Download"]);
  await userEvent.keyboard("{Escape}");

  const panel = await openDetails(LIFT.name);

  await expect.element(panel.getByText("Up Example").last()).toBeVisible();
  expect(panel.getByRole("link").elements()).toEqual([]);
  expect(panel.getByRole("button", { name: /Edit|Add/ }).elements()).toEqual([]);
});

const WIDE_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="teal"/><circle cx="20" cy="20" r="15" fill="gold"/></svg>',
)}`;
