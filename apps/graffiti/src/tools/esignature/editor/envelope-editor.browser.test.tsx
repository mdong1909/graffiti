import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentSigningOrder,
  DocumentStatus,
  FieldType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import type { TSetEnvelopeRecipientsRequest } from "@graffiti/shared/types/envelope/set-envelope-recipients.ts";
import { mouse } from "@graffiti/testing/mouse";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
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
import { countFields, drag, getFieldCentres } from "../testing/page-canvas";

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

describe("a change that couldn't be saved", () => {
  it("is still there, and saved, after opening Request signatures", async () => {
    const { readSaved, movedTo } = await moveSignature({ failures: 1 });

    await expect.element(saveStatus()).toBeVisible();
    await page.getByRole("button", { name: "Request signatures" }).click();
    await expect.element(page.getByRole("button", { name: "Send" })).toBeEnabled();

    expect(getFieldCentres()).toEqual([movedTo]);
    expect(Number((await readSaved()).fields[0].positionX)).toBeLessThan(40);
    await expect.element(saveStatus()).not.toBeInTheDocument();
  });

  it("keeps the document from being sent until it's saved, and says why", async () => {
    const { server } = await moveSignature({ failures: Number.POSITIVE_INFINITY });

    await expect.element(saveStatus()).toBeVisible();
    await page.getByRole("button", { name: "Request signatures" }).click();

    const dialog = page.getByRole("dialog", { name: "Request signatures" });

    await expect
      .element(dialog.getByRole("alert"))
      .toMatchTextContent(/Your last change isn’t saved yet.*can be sent once it’s saved/);
    await expect.element(dialog.getByRole("button", { name: "Send" })).toBeDisabled();

    server.failures = 0;
    await dialog.getByRole("button", { name: "Try again" }).click();
    await expect.element(dialog.getByRole("button", { name: "Send" })).toBeEnabled();
    // Trying again only saves. An alert here would be from sending it too.
    expect(dialog.getByRole("alert").query()).toBeNull();
  });

  it("is sent as soon as the connection is back", async () => {
    const { server } = await moveSignature({ failures: 1 });

    await expect.element(saveStatus()).toBeVisible();
    window.dispatchEvent(new Event("online"));

    await expect.poll(() => server.saves, { timeout: 500 }).toBe(2);
    await expect.element(saveStatus()).not.toBeInTheDocument();
  });

  it("isn't tried again once the document was sent, and says so", async () => {
    const { server } = await moveSignature({
      failures: 1,
      error: new AppError(AppErrorCode.ENVELOPE_LOCKED),
    });

    await expect
      .element(page.getByRole("heading", { name: "This document has already been sent" }))
      .toBeVisible();
    window.dispatchEvent(new Event("online"));
    // The first retry of an error that may pass comes after two seconds.
    await new Promise((resolve) => {
      setTimeout(resolve, 2500);
    });

    expect(server.saves).toBe(1);
    await expect.element(page.getByRole("button", { name: "Reload" })).toBeVisible();
  });

  it("asks before the tab closes, until it's saved", async () => {
    const { server } = await moveSignature({ failures: Number.POSITIVE_INFINITY });

    await expect.element(saveStatus()).toBeVisible();
    expect(asksBeforeClosing()).toBe(true);

    server.failures = 0;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(saveStatus()).not.toBeInTheDocument();
    expect(asksBeforeClosing()).toBe(false);
  });
});

describe("managing signers", () => {
  it("keeps a signer who couldn't be saved for when the dialog opens again", async () => {
    let isOffline = true;

    const { readSaved } = await drawEditor({ recipients: [] }, ({ setRecipients }) => ({
      setRecipients: async (request) => {
        if (isOffline) {
          throw new TypeError("Failed to fetch");
        }

        return await setRecipients(request);
      },
    }));

    await openManageSigners();
    await emailInputs().fill("alice@example.com");
    await signersDialog().getByRole("button", { name: "Done" }).click();
    await expect.element(signersDialog()).not.toBeInTheDocument();
    await expect.element(saveStatus()).toBeVisible();

    await openManageSigners();
    await expect.element(emailInputs()).toHaveValue("alice@example.com");

    isOffline = false;
    expect((await readSaved()).recipients).toMatchObject([{ email: "alice@example.com" }]);
  });

  // A name put back matches what's stored, so nothing was sent and the failed name was saved after all.
  it("saves a name put back while the other one couldn't be saved", async () => {
    const names: Array<string | undefined> = [];

    const { readSaved } = await drawEditor({}, ({ setRecipients }) => ({
      setRecipients: async (request) => {
        names.push(request.recipients[0].name);

        if (names.length === 1) {
          throw new TypeError("Failed to fetch");
        }

        return await setRecipients(request);
      },
    }));

    await openManageSigners();
    await nameInputs().fill("Bea");
    await expect.poll(() => names).toEqual(["Bea"]);
    await nameInputs().fill("Ann");

    expect((await readSaved()).recipients).toMatchObject([{ name: "Ann" }]);
    expect(names.at(-1)).toBe("Ann");
  });

  it("cycles between signers and skips people receiving a copy", async () => {
    await drawEditor({
      recipients: [
        makeRecipient({ id: 1, name: "Ann", email: "ann@example.com" }),
        makeRecipient({ id: 2, name: "Cat", email: "cat@example.com", role: RecipientRole.CC }),
        makeRecipient({ id: 3, name: "Bob", email: "bob@example.com" }),
      ],
    });
    await page.getByRole("button", { name: "Next signer, Bob" }).click();
    await expect.element(page.getByRole("button", { name: "Fields for Bob" })).toBeVisible();
    await page.getByRole("button", { name: "Next signer, Ann" }).click();
    await expect.element(page.getByRole("button", { name: "Fields for Ann" })).toBeVisible();
  });

  it("groups repeated fields in the review before sending", async () => {
    await drawEditor({
      recipients: [makeRecipient({ id: 1, name: "Sam", email: "sam@example.com" })],
      fields: [
        makeField({ id: "sig", recipientId: 1, type: FieldType.SIGNATURE }),
        makeField({ id: "one", recipientId: 1, type: FieldType.INITIALS }),
        makeField({ id: "two", recipientId: 1, type: FieldType.INITIALS }),
      ],
    });
    await page.getByRole("button", { name: "Request signatures" }).click();
    const review = page.getByRole("dialog", { name: "Request signatures" });
    await expect.element(review.getByText("sam@example.com")).toBeVisible();
    await expect.element(review.getByText("Signature · Initials × 2")).toBeVisible();
    await expect.element(review.getByText("3 fields")).toBeVisible();

    const { innerWidth, innerHeight } = window;
    onTestFinished(async () => await page.viewport(innerWidth, innerHeight));
    await page.viewport(390, 844);
    await expect.element(review.getByText("Signature · Initials × 2")).not.toBeVisible();
    await expect.element(review.getByText("sam@example.com")).toBeVisible();
    await expect.element(review.getByText("3 fields")).toBeVisible();
  });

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

const saveStatus = () => page.getByText("Changes not saved");

const asksBeforeClosing = () =>
  !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

/** Moves a signature to the left on the page, with a server that fails the first saves of it. */
const moveSignature = async ({
  failures,
  error = new TypeError("Failed to fetch"),
}: {
  failures: number;
  error?: Error;
}) => {
  const server = { failures, saves: 0 };

  const editor = await drawEditor(
    {
      fields: [makeField({ type: FieldType.SIGNATURE, positionX: "50", positionY: "20" })],
    },
    ({ setFields }) => ({
      setFields: async (request) => {
        server.saves += 1;

        if (server.saves <= server.failures) {
          throw error;
        }

        return await setFields(request);
      },
    }),
  );

  const [from] = getFieldCentres();

  await drag(from, { x: from.x - 200, y: from.y });

  const [movedTo] = getFieldCentres();

  expect(movedTo.x).toBeLessThan(from.x - 100);

  return { ...editor, server, movedTo };
};
