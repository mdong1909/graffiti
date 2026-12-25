import { DocumentStatus, SigningStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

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

const pick = async (name: string) => {
  await tileOf(name).hover();
  await page.getByRole("checkbox", { name: `Pick ${name}` }).click();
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

describe("the panel of an open file", () => {
  it("changes to another tile's file, and closes on a click beside the tiles", async () => {
    await drawFilesPage({ files: [LIFT, GARDEN] });
    await openPanel(LIFT.name);

    await tileOf(GARDEN.name).getByText(GARDEN.name).click();
    await expect.element(panelOf(GARDEN.name)).toBeVisible();
    await expect.element(panelOf(LIFT.name)).not.toBeInTheDocument();

    await page.getByRole("heading", { name: "Files" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets an agent mark the contract ended, which its tile then says", async () => {
    await drawFilesPage({ files: [{ ...LIFT, status: "ongoing" }] });

    const panel = await openDetails(LIFT.name);

    await panel.getByRole("button", { name: "Mark ended" }).click();
    await confirm("Mark this contract ended?", "Mark ended");
    await expect.element(panel.getByRole("button", { name: "Mark ended" })).not.toBeInTheDocument();
    await expect.element(tileOf(LIFT.name)).toMatchTextContent(/Ended/);
  });

  it("only offers the download to a council member", async () => {
    await drawFilesPage({
      files: [{ ...LIFT, status: "ongoing" }],
      role: TeamMemberRole.COUNCIL,
    });

    const panel = await openDetails(LIFT.name);

    await expect.element(panel.getByRole("link", { name: "Download" })).toBeVisible();
    expect(panel.getByRole("button", { name: "Mark ended" }).query()).toBeNull();
    expect(panel.getByRole("button", { name: "Edit categories" }).query()).toBeNull();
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
    { status: DocumentStatus.DRAFT, actions: ["Download", "Audit Logs", "Duplicate"] },
    {
      status: DocumentStatus.PENDING,
      actions: [
        "Resend",
        "Signing Links",
        "View setup",
        "Download",
        "Audit Logs",
        "Duplicate",
        "Cancel",
      ],
    },
    { status: DocumentStatus.COMPLETED, actions: ["Download", "Audit Logs", "Duplicate"] },
    { status: DocumentStatus.REJECTED, actions: ["Audit Logs", "Duplicate"] },
    { status: DocumentStatus.CANCELLED, actions: ["Audit Logs", "Duplicate"] },
  ])("offers what a $status one allows", async ({ status, actions }) => {
    await drawFilesPage({ files: [LIFT], requests: [{ ...pending, status }] });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await expect.element(page.getByRole("menuitem", { name: "Audit Logs" })).toBeVisible();
    expect(readMenu()).toEqual(actions);
  });

  it("downloads the PDF as it was sent, or with what's signed so far", async () => {
    await drawFilesPage({ files: [LIFT], requests: [pending] });

    const panel = await openPanel(LIFT.name);

    await panel.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Download" }).click();

    const dialog = page.getByRole("dialog", { name: "Download Files" });

    await expect.element(dialog.getByRole("button", { name: "Original" })).toBeVisible();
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
    await menu.click();
    await expect.element(page.getByRole("menuitem", { name: "Audit Logs" })).toBeVisible();
    expect(readMenu()).toEqual(["Audit Logs", "Duplicate"]);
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
      .element(page.getByRole("dialog", { name: "Audit logs" }))
      .toMatchTextContent(/envelope_1/);
  });
});

describe("deleting picked files", () => {
  it("leaves one that a search hides", async () => {
    await drawFilesPage({
      files: [GARDEN, LIFT, { id: "plan", name: "Lift plan" }],
    });

    await pick(GARDEN.name);
    await page.getByRole("textbox", { name: "Search files" }).fill("lift");
    await expect.element(tileOf(GARDEN.name)).not.toBeInTheDocument();
    await pick(LIFT.name);
    await page
      .getByRole("group", { name: "Actions for the picked files" })
      .getByRole("button", { name: "Delete" })
      .click();
    await confirm("Delete this file?", "Delete");
    await expect.element(tileOf(LIFT.name)).not.toBeInTheDocument();

    await page.getByRole("button", { name: "Clear search" }).click();
    await expect.element(tileOf(GARDEN.name)).toBeVisible();
  });
});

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
