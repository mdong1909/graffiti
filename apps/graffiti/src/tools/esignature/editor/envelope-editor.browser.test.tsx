import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import type { TSetEnvelopeRecipientsRequest } from "@graffiti/shared/types/envelope/set-envelope-recipients.ts";
import { mouse } from "@graffiti/testing/mouse";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { createAnsweredFate } from "../../../client/fate/answer-fate";
import { makeGate } from "../testing/browser-page";
import { drawEditor, makeEnvelope, makeField } from "../testing/draw-editor";
import { makeRecipient } from "../testing/make-recipient";
import {
  emailInputs,
  nameInputs,
  openManageSigners,
  signerMenu,
  signersDialog,
} from "../testing/manage-signers";
import { countFields } from "../testing/page-canvas";

describe("the editor's title", () => {
  it("is renamed in place, with the PDF", async () => {
    const { readSaved } = await drawEditor();

    await renameButton().click();
    await titleInput().fill("Tenancy.pdf");
    await userEvent.keyboard("{Enter}");

    await expect.element(titleInput()).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Tenancy.pdf" })).toBeVisible();
    // Emails add `.pdf` to the file name themselves.
    expect(readTitles(await readSaved())).toEqual(["Tenancy.pdf", "Tenancy"]);
  });

  it("saves when the field is left, and puts the name back on Esc or when it's emptied", async () => {
    const { readSaved } = await drawEditor();

    await page.getByRole("button", { name: "Lease" }).click();
    await titleInput().fill("Thrown away");
    await userEvent.keyboard("{Escape}");
    await expect.element(renameButton()).toHaveFocus();

    await renameButton().click();
    await titleInput().fill("  ");
    await userEvent.keyboard("{Enter}");
    expect(readTitles(await readSaved())).toEqual(["Lease", "Lease"]);

    await renameButton().click();
    await titleInput().fill("Tenancy");
    await userEvent.tab();
    expect(readTitles(await readSaved())).toEqual(["Tenancy", "Tenancy"]);
  });

  it("says when the PDF's rename wasn't saved", async () => {
    await drawEditor({}, () => ({
      renameEnvelopeItem: async () => await Promise.reject(new Error("Offline")),
    }));

    await renameButton().click();
    await titleInput().fill("Tenancy");
    await userEvent.keyboard("{Enter}");

    await expect.element(page.getByText("Changes not saved")).toBeVisible();
  });
});

describe("a field dragged from its button", () => {
  it("is in handwriting for a signature, as on the page, and plain for a text", async () => {
    await drawEditor();

    expect(await readHeldFont("Signature")).toContain("Caveat");
    expect(await readHeldFont("Text")).not.toContain("Caveat");
  });
});

describe("a request shared by links", () => {
  it("shows each signer's link before leaving the editor", async () => {
    await drawEditor(
      {
        recipients: [
          makeRecipient({ id: 1, name: "Ann", email: "ann@example.com" }),
          makeRecipient({ id: 2, name: "Bob", email: "bob@example.com" }),
          makeRecipient({
            id: 3,
            name: "Cat",
            email: "cat@example.com",
            role: RecipientRole.CC,
          }),
        ],
        fields: [
          makeField({ id: "field_1", type: FieldType.SIGNATURE, recipientId: 1 }),
          makeField({ id: "field_2", type: FieldType.SIGNATURE, recipientId: 2 }),
        ],
      },
      undefined,
      createAnsweredFate({
        "envelope.distribute": ({ envelopeId }) => ({
          id: `1:${String(envelopeId)}`,
          envelopeId,
          fileId: "file_1",
        }),
      }),
    );

    await page.getByRole("button", { name: "Request signatures" }).click();
    await page.getByText("I’ll share the links").click();
    await page.getByRole("button", { name: "Create links" }).click();

    const links = page.getByRole("dialog", { name: "Share the signing links" });

    await expect
      .element(links.getByRole("group", { name: "Ann" }))
      .toMatchTextContent(/\/sign\/token_1/);
    await expect
      .element(links.getByRole("group", { name: "Bob" }))
      .toMatchTextContent(/\/sign\/token_2/);
    expect(links.getByText("Cat").query()).toBeNull();

    await links.getByRole("button", { name: "Done" }).click();
    await expect.element(page.getByTestId("address")).toHaveTextContent("/files?file=file_1");
  });
});

describe("the editor of a sent document", () => {
  it("only shows it, and says why", async () => {
    await drawEditor({
      status: DocumentStatus.PENDING,
      fields: [makeField({ type: FieldType.SIGNATURE })],
    });

    await expect.element(page.getByText(/^This document has been sent/)).toBeVisible();
    await expect.poll(countFields).toBe(1);
    expect(page.getByRole("complementary", { name: "Fields" }).query()).toBeNull();
    expect(renameButton().query()).toBeNull();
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

  it("saves the order signers are moved into, without one who was removed", async () => {
    const { readSaved } = await drawEditor({
      documentMeta: {
        ...makeEnvelope().documentMeta,
        signingOrder: DocumentSigningOrder.SEQUENTIAL,
      },
      recipients: ["a", "b", "c"].map((name, index) =>
        makeRecipient({
          id: index + 1,
          name,
          email: `${name}@example.com`,
          signingOrder: index + 1,
        }),
      ),
    });

    await openManageSigners();
    await page.getByTestId("remove-signer-button").nth(1).click();
    await expect.poll(() => stepCards().elements()).toHaveLength(2);
    await moveLastCardUp();

    await expect
      .poll(async () =>
        (await readSaved()).recipients.map(({ email, signingOrder }) => [email, signingOrder]),
      )
      .toEqual([
        ["c@example.com", 1],
        ["a@example.com", 2],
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

const titleInput = () => page.getByRole("textbox", { name: "Document title" });
const renameButton = () => page.getByRole("button", { name: "Rename" });
const stepCards = () => page.getByTestId("recipient-step-card");

/** The font a field is drawn in while it's dragged from its button, then thrown away. */
const readHeldFont = async (name: string) => {
  const button = page.getByRole("button", { name, exact: true });
  const { x, y } = button.element().getBoundingClientRect();

  await mouse.move(x + 8, y + 8);
  await mouse.down();
  await mouse.move(x - 200, y + 120, { steps: 5 });

  const held = document.querySelector("[data-held-field]");
  const font = held ? getComputedStyle(held).fontFamily : null;

  await userEvent.keyboard("{Escape}");
  await mouse.up();

  return font;
};

const readTitles = ({ title, envelopeItems }: ReturnType<typeof makeEnvelope>) => [
  title,
  envelopeItems[0].title,
];

/** The first press offers to join the group above, and the second goes past it. */
const moveLastCardUp = async () => {
  const handle = page.getByTestId("step-drag-handle").last().element();

  if (!(handle instanceof HTMLElement)) {
    throw new Error("The group has no handle");
  }

  handle.focus();
  await userEvent.keyboard(" ");
  await expect.poll(isDragging).toBe(true);

  for (const key of ["{ArrowUp}", "{ArrowUp}"]) {
    await userEvent.keyboard(key);
    await nextDraw();
  }

  await userEvent.keyboard(" ");
  await expect.poll(isDragging).toBe(false);
};

const isDragging = () => document.querySelector("[data-dragging]") !== null;

/** Two frames: one for the drag library to move things, and one for React to draw the result. */
const nextDraw = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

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
