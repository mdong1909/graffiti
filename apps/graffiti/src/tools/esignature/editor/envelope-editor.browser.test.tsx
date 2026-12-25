import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import type { TSetEnvelopeRecipientsRequest } from "@graffiti/shared/types/envelope/set-envelope-recipients.ts";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { loadExamplePdf, makeGate } from "../testing/browser-page";
import { drawEditor, makeEnvelope, makeField, makeRecipient } from "../testing/draw-editor";
import {
  emailInputs,
  nameInputs,
  openManageSigners,
  signerMenu,
  signersDialog,
} from "../testing/manage-signers";
import { countFields } from "../testing/page-canvas";

describe("the editor's title", () => {
  it("offers to rename the file too, and keeps offering while the editor is used", async () => {
    const { readSaved } = await drawEditor();

    await titleInput().fill("Tenancy");
    await userEvent.keyboard("{Enter}");

    await expect.element(renamePrompt().getByText("Lease.pdf")).toBeVisible();
    await expect.element(renamePrompt().getByText("Tenancy.pdf")).toBeVisible();

    await page.getByTitle("Zoom in").click();
    await expect.element(renamePrompt()).toBeVisible();

    await renamePrompt().getByRole("button", { name: "Rename file" }).click();
    await expect.element(renamePrompt()).not.toBeInTheDocument();

    expect(readTitles(await readSaved())).toEqual(["Tenancy", "Tenancy"]);
  });

  it("doesn't double a .pdf typed in the title", async () => {
    const { readSaved } = await drawEditor();

    await titleInput().fill("Tenancy.pdf");
    await userEvent.keyboard("{Enter}");

    await expect.element(renamePrompt().getByText("Tenancy.pdf", { exact: true })).toBeVisible();
    await renamePrompt().getByRole("button", { name: "Rename file" }).click();

    expect(readTitles(await readSaved())).toEqual(["Tenancy.pdf", "Tenancy"]);
  });

  it("keeps the file's name when told to, and doesn't ask again", async () => {
    const { readSaved } = await drawEditor();

    await titleInput().fill("Tenancy");
    await userEvent.tab();
    await renamePrompt().getByRole("button", { name: "Keep file name" }).click();
    await expect.element(renamePrompt()).not.toBeInTheDocument();

    await titleInput().click();
    await userEvent.tab();

    expect(readTitles(await readSaved())).toEqual(["Tenancy", "Lease"]);
    expect(renamePrompt().query()).toBeNull();
  });

  it("still offers once a dialog opened by the click that ended the edit is closed", async () => {
    await drawEditor();

    await titleInput().fill("Tenancy");
    await openEditPdf();

    await userEvent.keyboard("{Escape}");

    await expect.element(editPdfDialog()).not.toBeInTheDocument();
    await expect.element(renamePrompt()).toBeVisible();
  });

  it("keeps a file name typed while an earlier rename is being saved", async () => {
    const save = makeGate();
    const renames: Array<string | undefined> = [];

    const { readSaved } = await drawEditor({}, ({ renameEnvelopeItem }) => ({
      renameEnvelopeItem: async (request) => {
        renames.push(request.title);

        if (renames.length === 1) {
          await save.opened;
        }

        await renameEnvelopeItem(request);
      },
    }));

    await titleInput().fill("Tenancy");
    await userEvent.keyboard("{Enter}");
    await renamePrompt().getByRole("button", { name: "Rename file" }).click();
    await expect.poll(() => renames).toEqual(["Tenancy"]);

    await openEditPdf();
    await editPdfDialog().getByLabelText("File name").fill("Typed later");
    await editPdfDialog().getByRole("button", { name: "Update" }).click();
    save.open();

    await expect.element(editPdfDialog()).not.toBeInTheDocument();
    expect(readTitles(await readSaved())).toEqual(["Tenancy", "Typed later"]);
  });

  it("says when a rename wasn't saved", async () => {
    await drawEditor({}, () => ({
      renameEnvelopeItem: async () => await Promise.reject(new Error("Offline")),
    }));

    await titleInput().fill("Tenancy");
    await userEvent.keyboard("{Enter}");
    await renamePrompt().getByRole("button", { name: "Rename file" }).click();

    await expect.element(page.getByText("Changes not saved")).toBeVisible();
  });
});

describe("the editor's Edit PDF dialog", () => {
  it("lets go of a picked file", async () => {
    const pdf = await loadExamplePdf();

    await drawEditor();
    await openEditPdf();

    const dropzone = page.getByTestId("envelope-item-edit-dropzone");
    const input = dropzone.element().querySelector("input");

    await userEvent.upload(input!, new File([pdf], "other.pdf", { type: "application/pdf" }));

    await expect.element(editPdfDialog().getByText("other.pdf")).toBeVisible();
    await expect.element(dropzone).not.toBeInTheDocument();

    await page.getByTestId("envelope-item-edit-clear-file").click();

    await expect.element(dropzone).toBeVisible();
    await expect.element(editPdfDialog().getByText("other.pdf")).not.toBeInTheDocument();
  });
});

describe("the editor of a sent document", () => {
  it("only shows it, and says why", async () => {
    await drawEditor({
      status: DocumentStatus.PENDING,
      fields: [makeField({ type: FieldType.SIGNATURE })],
    });

    await expect.element(page.getByText(/^This document has been sent/)).toBeVisible();
    await expect.element(titleInput()).toBeDisabled();
    await expect.poll(countFields).toBe(1);
    expect(page.getByRole("complementary", { name: "Fields" }).query()).toBeNull();
    expect(page.getByRole("button", { name: "Edit PDF" }).query()).toBeNull();
  });
});

describe("managing signers", () => {
  // Closing waited for the save in flight and returned without sending what was typed since.
  it("saves signers typed while an earlier save is still in flight", async () => {
    const save = makeGate();
    const requests: Array<TSetEnvelopeRecipientsRequest["recipients"]> = [];

    const { readSaved } = await drawEditor({ recipients: [] }, ({ setRecipients }) => ({
      setRecipients: async (request) => {
        requests.push(request.recipients);

        if (requests.length === 1) {
          await save.opened;
        }

        return await setRecipients(request);
      },
    }));

    await openManageSigners();
    await page.getByRole("button", { name: "Add signer" }).click();
    await expect.poll(() => requests.length).toBe(1);

    await emailInputs().nth(0).fill("alice@example.com");
    await nameInputs().nth(0).fill("Alice");
    await emailInputs().nth(1).fill("bob@example.com");
    await nameInputs().nth(1).fill("Bob");

    await signersDialog().getByRole("button", { name: "Done" }).click();
    await expect.element(signersDialog()).not.toBeInTheDocument();
    expect(requests.length).toBe(1);
    save.open();
    await expect.element(signerMenu()).toBeEnabled();

    // Already asked for by now, not left to the next autosave.
    expect(requests.at(-1)?.map(({ email }) => email)).toEqual([
      "alice@example.com",
      "bob@example.com",
    ]);
    await expect.element(page.getByRole("button", { name: "Fields for Alice" })).toBeVisible();
    expect((await readSaved()).recipients.map(({ email, name }) => [email, name])).toEqual([
      ["alice@example.com", "Alice"],
      ["bob@example.com", "Bob"],
    ]);
  });

  // The form learns a new signer's id only once the dialog closes. Without it, each save made them again, with a new
  // signing link.
  it("saves a new signer under the id they were given, while the dialog stays open", async () => {
    const requests: Array<TSetEnvelopeRecipientsRequest["recipients"]> = [];

    const { readSaved } = await drawEditor({ recipients: [] }, ({ setRecipients }) => ({
      setRecipients: async (request) => {
        requests.push(request.recipients);

        return await setRecipients(request);
      },
    }));

    await openManageSigners();
    await emailInputs().fill("alice@example.com");

    const [alice] = (await readSaved()).recipients;

    await nameInputs().fill("Alice");
    expect((await readSaved()).recipients).toMatchObject([
      { id: alice.id, token: alice.token, name: "Alice" },
    ]);

    await page.getByRole("button", { name: "Add signer" }).click();
    await emailInputs().nth(1).fill("bob@example.com");

    const [, bob] = (await readSaved()).recipients;

    await nameInputs().nth(0).fill("Alicia");
    await readSaved();

    expect(requests.at(0)?.map(({ id }) => id)).toEqual([undefined]);
    expect(requests.at(-1)?.map(({ id, name }) => [id, name])).toEqual([
      [alice.id, "Alicia"],
      [bob.id, ""],
    ]);
  });

  it("keeps someone who only gets a copy last, outside the order", async () => {
    const { readSaved } = await drawEditor({ recipients: [] });

    await openManageSigners();
    await page.getByRole("checkbox", { name: "Sign in this order" }).click();
    await emailInputs().fill("a@example.com");

    await page.getByRole("button", { name: "Add signer" }).click();
    await emailInputs().nth(1).fill("copy@example.com");
    await page.getByTitle(RecipientRole.SIGNER).nth(1).click();
    await page.getByRole("option", { name: /Receives copy/ }).click();
    await expect.poll(() => stepCards().elements()).toHaveLength(1);

    await page.getByRole("button", { name: "Add signer" }).click();
    await emailInputs().nth(1).fill("b@example.com");

    await expectCopyLast();
    expect((await readSaved()).recipients.map(({ email, role }) => [email, role])).toEqual([
      ["a@example.com", RecipientRole.SIGNER],
      ["b@example.com", RecipientRole.SIGNER],
      ["copy@example.com", RecipientRole.CC],
    ]);
  });

  it("shows someone who only gets a copy last, even when they were saved between two signers", async () => {
    await drawEditor({
      documentMeta: {
        ...makeEnvelope().documentMeta,
        signingOrder: DocumentSigningOrder.SEQUENTIAL,
      },
      recipients: [
        makeRecipient({ id: 1, email: "a@example.com", signingOrder: 1 }),
        makeRecipient({
          id: 2,
          email: "copy@example.com",
          role: RecipientRole.CC,
          signingOrder: 2,
        }),
        makeRecipient({ id: 3, email: "b@example.com", signingOrder: 3 }),
      ],
    });

    await openManageSigners();

    await expectCopyLast();
  });
});

const titleInput = () => page.getByTestId("envelope-title-input");
const renamePrompt = () => page.getByRole("dialog", { name: "Rename the file too?" });
const editPdfDialog = () => page.getByRole("dialog", { name: "Edit PDF" });
const stepCards = () => page.getByTestId("recipient-step-card");

const openEditPdf = async () => {
  await page.getByRole("button", { name: "Edit PDF" }).click();
  await expect.element(editPdfDialog()).toBeVisible();
  // Until it has the focus, a key goes to what's under it.
  await expect.poll(() => editPdfDialog().element().contains(document.activeElement)).toBe(true);
};

const readTitles = ({ title, envelopeItems }: ReturnType<typeof makeEnvelope>) => [
  title,
  envelopeItems[0].title,
];

const expectCopyLast = async () => {
  await expect
    .poll(() =>
      emailInputs()
        .elements()
        .map((input) => (input instanceof HTMLInputElement ? input.value : null)),
    )
    .toEqual(["a@example.com", "b@example.com", "copy@example.com"]);

  await expect.element(page.getByText("Group 1", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Group 2", { exact: true })).toBeVisible();
  expect(stepCards().elements()).toHaveLength(2);
  expect(page.getByTestId("recipient-row-drag-handle").elements()).toHaveLength(2);
};
