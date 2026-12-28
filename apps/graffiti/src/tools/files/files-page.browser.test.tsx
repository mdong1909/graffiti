import {
  DocumentStatus,
  FieldType,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import { mouse } from "@graffiti/testing/mouse";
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

describe("file descriptions", () => {
  it("marks only AI descriptions in details", async () => {
    await drawFilesPage({
      files: [
        { ...LIFT, description: "Lift maintenance", hasAiDescription: true },
        { ...GARDEN, description: "Garden maintenance" },
      ],
    });
    const lift = await openDetails(LIFT.name);
    await expect.element(lift.getByRole("img", { name: "AI-generated description" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    const garden = await openDetails(GARDEN.name);
    await expect.element(garden.getByText("Garden maintenance")).toBeVisible();
    await expect
      .element(garden.getByRole("img", { name: "AI-generated description" }))
      .not.toBeInTheDocument();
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
    await expect.element(tileOf(BID.name)).toMatchTextContent(/Locked.*Opens Jan 9, 2027/);
    expect(page.getByRole("button", { name: `More for ${BID.name}` }).query()).toBeNull();

    const panel = await openPanel(BID.name);

    await expect.element(panel.getByText(/Nobody here can open it/)).toBeVisible();
    await expect.element(panel.getByRole("link", { name: "Open tender" })).toBeVisible();
    expect(panel.getByRole("button", { name: "Request signatures" }).query()).toBeNull();

    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByText("Opens", { exact: true })).toBeVisible();
    expect(panel.getByRole("link", { name: "Download" }).query()).toBeNull();
  });

  it("opens as any PDF does after that", async () => {
    await drawFilesPage({ files: [{ ...BID, canDelete: false }] });
    expect(tileOf(BID.name).getByText("Locked").query()).toBeNull();

    const panel = await openDetails(BID.name);

    await expect.element(panel.getByRole("link", { name: "Download" })).toBeVisible();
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
    const panel = await openDetails(LIFT.name);
    await panel.getByRole("button", { name: "Add tag" }).click();
    const input = panel.getByPlaceholder("Type a tag or alias");
    await input.fill("Lift");
    await userEvent.keyboard("{Escape}");
    await expect.element(input).not.toBeInTheDocument();
    await expect.element(panel).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(panel).not.toBeInTheDocument();
  });

  it("offers inline acceptance and dismissal without training controls", async () => {
    const pattern = "Monthly totals by supplier with supporting invoices";
    await drawFilesPage({
      files: [{ ...LIFT, filingPattern: pattern, unsureCategories: ["Finance"] }],
      categories: [
        {
          id: "finance",
          name: "Finance",
          description: "Estate accounts",
          rulesEnabled: true,
          aliases: [],
          filingRules: [],
        },
      ],
    });
    const panel = await openDetails(LIFT.name);
    await panel.getByRole("button", { name: "Edit tags" }).click();
    const editor = page.getByRole("dialog", { name: "Edit tags" });
    await expect
      .element(editor.getByText("Remember this type of document"))
      .not.toBeInTheDocument();
    await editor.getByRole("button", { name: "Cancel" }).click();
    await expect.element(panel.getByRole("button", { name: "Accept Finance" })).toBeVisible();
    await expect.element(panel.getByRole("button", { name: "Dismiss Finance" })).toBeVisible();
  });

  it("offers download and category editing to council", async () => {
    await drawFilesPage({
      files: [LIFT],
      role: EstateMemberRole.COUNCIL,
    });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByRole("link", { name: "Download" })).toBeVisible();
    await expect.element(panel.getByRole("button", { name: "Edit tags" })).toBeVisible();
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
    { role: EstateMemberRole.AGENT, actions: ["Download", "Cancel"] },
    { role: EstateMemberRole.COUNCIL, actions: ["Download", "Cancel"] },
  ])("has a menu while it's out, for a $role", async ({ role, actions }) => {
    await drawFilesPage({ files: [LIFT], requests: [pending], role });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Download" })).toBeVisible();
    expect(readMenu()).toEqual(actions);
  });

  it.each([
    DocumentStatus.DRAFT,
    DocumentStatus.COMPLETED,
    DocumentStatus.REJECTED,
    DocumentStatus.CANCELLED,
  ])("has no menu when it's %s, where every action is a button", async (status) => {
    await drawFilesPage({ files: [LIFT], requests: [{ ...pending, status }] });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByText("ann@example.com")).toBeVisible();
    expect(panel.getByRole("button", { name: "More actions" }).query()).toBeNull();
  });

  it("is emailed again from its signer's row, which the audit logs then say", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openDetails(LIFT.name);
    const logs = panel.getByRole("region", { name: "Audit Logs" });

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
      await page.getByRole("menuitem", { name: "Cancel" }).click();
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
    await expect.element(menu).not.toBeInTheDocument();
  });

  it("says why a signer refused, without closing the panel", async () => {
    await drawFilesPage({ files: [LIFT], requests: [refused] });

    const panel = await openDetails(LIFT.name);
    const reason = page.getByText("The price is wrong");

    await panel.getByRole("button", { name: "Why it was rejected" }).click();
    await reason.click();
    await expect.element(reason).toBeVisible();
    await expect.element(panel).toBeVisible();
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
    await earlier.getByRole("button", { name: "Why it was rejected" }).click();
    await expect.element(page.getByText("The price is wrong")).toBeVisible();
    await userEvent.keyboard("{Escape}");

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
    },
    {
      id: "gardens",
      name: "Gardens",
      description: "",
      aliases: [],
      filingRules: [],
      rulesEnabled: true,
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
  it("shows the description for an exact alias match without a local filter", async () => {
    await drawFilesPage(CATEGORIZED);
    await page.getByLabelText("Search files").fill("#elevator");
    await expect
      .element(page.getByRole("heading", { name: "1 file for “#elevator”" }))
      .toBeVisible();
    await expect.element(tileOf(LIFT.name)).toMatchTextContent(/Lift flooring repairs/);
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
});
