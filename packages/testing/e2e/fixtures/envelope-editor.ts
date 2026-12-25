import { db } from "@db/client";
import { documentMetas, envelopes } from "@db/schema/index";
import { seedBlankDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "./authentication";
import { findFileEditPath } from "./file-paths";
import { waitForEditorAutosave } from "./page-canvas";

export type TEnvelopeEditorSurface = {
  root: Page;
  envelopeId: string;
  userId: number;
  userEmail: string;
  userName: string;
  teamId: number;
};

export const openDocumentEnvelopeEditor = async (page: Page): Promise<TEnvelopeEditorSurface> => {
  const { user, team } = await seedUser();

  const document = await seedBlankDocument(user, team.id);

  await apiSignin({
    page,
    email: user.email,
    redirectPath: await findFileEditPath(document.id),
  });

  return {
    root: page,
    envelopeId: document.id,
    userId: user.id,
    userEmail: user.email,
    userName: user.name ?? "",
    teamId: team.id,
  };
};

export const updateEnvelopeDocumentMeta = async (
  envelopeId: string,
  values: Partial<typeof documentMetas.$inferInsert>,
) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
    }),
    "envelope",
  );

  await db.update(documentMetas).set(values).where(eq(documentMetas.id, envelope.documentMetaId));
};

export const getRecipientEmailInputs = (root: Page) =>
  root.locator('[data-testid="signer-email-input"]');

export const getRecipientNameInputs = (root: Page) =>
  root.locator('input[placeholder^="Recipient "]');

export const getRecipientRows = (root: Page) =>
  root.locator('[data-testid="signer-email-input"]').locator("xpath=ancestor::fieldset[1]");

export const getRecipientRemoveButtons = (root: Page) =>
  root.locator('[data-testid="remove-signer-button"]');

const getManageSignersDialog = (root: Page) => root.getByRole("dialog", { name: "Manage signers" });

const getSignerMenuButton = (root: Page) => root.getByRole("button", { name: /^Fields for / });

/** With nobody to fill anything in yet, the button for who the fields are for opens the dialog itself. */
export const openManageSigners = async (root: Page) => {
  const menuButton = getSignerMenuButton(root);
  const emptyButton = root.getByRole("button", { name: "Add who signs" });

  await expect(menuButton.or(emptyButton)).toBeEnabled();

  if (await emptyButton.isVisible()) {
    await emptyButton.click();
  } else {
    await menuButton.click();
    await root.getByRole("menuitem", { name: "Manage signers" }).click();
  }

  await expect(getManageSignersDialog(root)).toBeVisible();
};

/** Closing saves, and the signers can't be opened again until that's done. */
export const closeManageSigners = async (root: Page) => {
  await getManageSignersDialog(root).getByRole("button", { name: "Done" }).click();
  await expect(getManageSignersDialog(root)).toBeHidden();
  await expect(
    getSignerMenuButton(root).or(root.getByRole("button", { name: "Add who signs" })),
  ).toBeEnabled({ timeout: 15_000 });
};

export const chooseSigner = async (root: Page, name: string) => {
  await getSignerMenuButton(root).click();
  await root.getByRole("menuitem", { name }).click();
};

/** The quickest way to a document that can have fields. */
export const addMyselfAsSigner = async (root: Page) => {
  await openManageSigners(root);
  await clickAddMyselfButton(root);
  await closeManageSigners(root);
};

/** Opens the editor again on what was saved. */
export const reloadEditor = async (surface: TEnvelopeEditorSurface) => {
  await waitForEditorAutosave(surface);
  await surface.root.reload();
  await expect(getFieldsCanvas(surface.root)).toBeVisible({ timeout: 15_000 });
};

export const clickAddMyselfButton = async (root: Page) => {
  await root.getByRole("button", { name: "Add myself" }).click();
};

export const clickAddSignerButton = async (root: Page) => {
  await root.getByRole("button", { name: "Add signer" }).click();
};

export const setRecipientEmail = async (root: Page, index: number, email: string) => {
  await getRecipientEmailInputs(root).nth(index).fill(email);
};

export const setRecipientName = async (root: Page, index: number, name: string) => {
  await getRecipientNameInputs(root).nth(index).fill(name);
};

const getRecipientRoleButton = (row: Locator) =>
  row.locator('button[aria-haspopup="listbox"]').first();

export const setRecipientRole = async (
  root: Page,
  index: number,
  roleLabel: "Needs to sign" | "Receives copy",
) => {
  const row = getRecipientRows(root).nth(index);

  await getRecipientRoleButton(row).click();
  await root.getByRole("option", { name: roleLabel }).click();
};

export const assertRecipientRole = async (
  root: Page,
  index: number,
  roleLabel: "Needs to sign" | "Receives copy",
) => {
  const row = getRecipientRows(root).nth(index);

  const roleValueByLabel: Record<typeof roleLabel, string> = {
    "Needs to sign": "SIGNER",
    "Receives copy": "CC",
  };

  await expect(getRecipientRoleButton(row)).toHaveAttribute("title", roleValueByLabel[roleLabel]);
};

export const toggleSigningOrder = async (root: Page, enabled: boolean) => {
  const checkbox = root.locator("#signingOrder");
  const isEnabled = await checkbox.isChecked();

  if (isEnabled !== enabled) {
    await checkbox.click();
  }
};

/**
 * Performs a mouse-based drag from a drag handle onto a target element.
 *
 * `@hello-pangea/dnd` only starts a drag once the pointer travels a small
 * distance while pressed, and it hit-tests drop targets using the CENTRE of
 * the dragged element — not the cursor. Since drag handles sit at the edge of
 * wide rows/cards, the cursor destination is compensated so the dragged
 * element's centre lands on the target's centre.
 */
const dragHandleToTarget = async (
  root: Page,
  handle: Locator,
  target: Locator,
  options: { activeAttribute: string },
) => {
  const { activeAttribute } = options;

  await handle.scrollIntoViewIfNeeded();

  const handleBox = await handle.boundingBox();

  if (!handleBox) {
    throw new Error("Unable to resolve drag handle position");
  }

  const startX = handleBox.x + handleBox.width / 2;
  const startY = handleBox.y + handleBox.height / 2;

  await root.mouse.move(startX, startY);
  await root.mouse.down();

  // Exceed the drag activation threshold, then wait for drag-dependent layout
  // (e.g. expanding gap drop-zones) to settle before resolving positions.
  const cursorX = startX + 8;
  const cursorY = startY;

  await root.mouse.move(cursorX, cursorY, { steps: 2 });
  await root.waitForTimeout(300);

  // The dragged element is the handle's draggable ancestor; while dragging it
  // is fixed-positioned and follows the cursor at a constant offset. Drop
  // targeting uses the dragged element's CENTRE, not the cursor, so the
  // cursor destination is compensated by that offset.
  const draggedElement = handle.locator("xpath=ancestor-or-self::*[@data-rfd-draggable-id][1]");
  const draggedBox = await draggedElement.boundingBox();
  const targetBox = await target.boundingBox();

  if (!draggedBox || !targetBox) {
    await root.mouse.up();

    throw new Error("Unable to resolve drag positions");
  }

  const itemOffsetX = draggedBox.x + draggedBox.width / 2 - cursorX;
  const itemOffsetY = draggedBox.y + draggedBox.height / 2 - cursorY;

  const hasBecomeActive = async () => {
    return (await target.getAttribute(activeAttribute)) !== null;
  };

  // The highlight attribute is rendered from the library's own drag state, so it
  // cannot disagree with where a drop will land — both phases below only drop
  // once the target reports the drag as over it AND that state survives a
  // short confirmation dwell (it can flicker while crossing a card's
  // reorder/combine boundary).
  //
  // The cursor is always clamped inside the viewport: moving outside the
  // window cancels the drag (pointercancel), and holding near the bottom edge
  // lets the library auto-scroll the target up to the cursor instead.
  const viewportHeight = root.viewportSize()?.height ?? 720;
  const maxCursorY = viewportHeight - 40;

  const confirmAndDrop = async () => {
    if (!(await hasBecomeActive())) {
      return false;
    }

    await root.waitForTimeout(150);

    if (!(await hasBecomeActive())) {
      return false;
    }

    await root.mouse.up();

    return true;
  };

  let hasDropped = false;

  // Crawl-and-drop: approach from above and inch downward through the
  // corridor. Captured drop-target geometry can drift a few pixels from the
  // live layout for small targets, so a slow traversal is the reliable way to
  // hit them.
  const crawlX = targetBox.x + targetBox.width / 2 - itemOffsetX;
  const crawlStartY = Math.min(targetBox.y + targetBox.height / 2 - itemOffsetY - 140, maxCursorY);

  await root.mouse.move(crawlX, crawlStartY, { steps: 15 });
  await root.waitForTimeout(150);

  for (let step = 1; step <= 80; step += 1) {
    if (await confirmAndDrop()) {
      hasDropped = true;

      break;
    }

    await root.mouse.move(crawlX, Math.min(crawlStartY + step * 6, maxCursorY), { steps: 2 });
    await root.waitForTimeout(70);
  }

  if (!hasDropped) {
    await root.mouse.up();
  }

  await root.waitForTimeout(400);
};

export const getRecipientStepCards = (root: Page) =>
  root.locator('[data-testid="recipient-step-card"]');

const getRecipientStepGaps = (root: Page) => root.locator('[data-testid="recipient-step-gap"]');

const getStepDragHandles = (root: Page) => root.locator('[data-testid="step-drag-handle"]');

const getRecipientRowDragHandles = (root: Page) =>
  root.locator('[data-testid="recipient-row-drag-handle"]');

/**
 * Drags a whole group card onto another card, merging the two groups.
 *
 * Uses @hello-pangea/dnd's keyboard drag mode: mouse-emulated combines are
 * unreliable because approaching a card traverses its reorder edge, which
 * displaces the target away from the cursor. Keyboard drags step through
 * positions (including combine states) deterministically.
 */
export const dragGroupCardOntoCard = async (
  root: Page,
  sourceCardIndex: number,
  targetCardIndex: number,
) => {
  const handle = getStepDragHandles(root).nth(sourceCardIndex);
  const target = getRecipientStepCards(root).nth(targetCardIndex);

  await handle.scrollIntoViewIfNeeded();
  await handle.focus();

  // Lift.
  await root.keyboard.press("Space");
  await root.waitForTimeout(250);

  const direction = targetCardIndex < sourceCardIndex ? "ArrowUp" : "ArrowDown";

  for (let press = 0; press < 4; press += 1) {
    await root.keyboard.press(direction);
    await root.waitForTimeout(250);

    if ((await target.getAttribute("data-highlighted")) !== null) {
      // Drop while the target reports the combine state.
      await root.keyboard.press("Space");
      await root.waitForTimeout(400);

      return;
    }
  }

  await root.keyboard.press("Escape");

  throw new Error("Combine drag did not reach the target card");
};

/**
 * Moves a group card one position up via keyboard drag. With combining
 * enabled, the first ArrowUp enters the combine state with the card above and
 * the second moves above it.
 */
export const moveGroupCardUp = async (root: Page, cardIndex: number) => {
  const handle = getStepDragHandles(root).nth(cardIndex);

  await handle.scrollIntoViewIfNeeded();
  await handle.focus();

  await root.keyboard.press("Space");
  await root.waitForTimeout(250);
  await root.keyboard.press("ArrowUp");
  await root.waitForTimeout(250);
  await root.keyboard.press("ArrowUp");
  await root.waitForTimeout(250);
  await root.keyboard.press("Space");
  await root.waitForTimeout(400);
};

/**
 * Drags a recipient row into a gap between group cards, extracting it into
 * its own standalone group at that position.
 */
export const dragRecipientRowToGap = async (root: Page, rowIndex: number, gapIndex: number) => {
  await dragHandleToTarget(
    root,
    getRecipientRowDragHandles(root).nth(rowIndex),
    getRecipientStepGaps(root).nth(gapIndex),
    // The marker class applied to a gap drop-zone while dragged over.
    { activeAttribute: "data-active" },
  );
};

export type SweepRecipientRowOverCardResult = {
  /**
   * Whether any gap drop-zone activated during the sweep — proof the drag
   * gesture itself was live, so "the card never activated" cannot be a
   * false negative from a drag that silently failed to start.
   */
  sawGapActive: boolean;
  /**
   * Whether the target card reported the row as a join target (`data-highlighted`).
   */
  sawCardActive: boolean;
  /**
   * Whether the row was dropped onto the card (only when it became active).
   */
  dropped: boolean;
};

/**
 * Drags a recipient row across a group card's body, dropping it to join the
 * group as soon as the card activates. If the card never activates (e.g. the
 * join drop-zone is disabled), the drag is cancelled with Escape so no
 * accidental gap-drop mutates the order.
 *
 * Unlike `dragHandleToTarget`'s fixed-interval crawl, each sweep position
 * polls for activation with a generous budget, which keeps the gesture
 * reliable when rendering lags under parallel test load.
 */
export const sweepRecipientRowOverCard = async (
  root: Page,
  rowIndex: number,
  cardIndex: number,
): Promise<SweepRecipientRowOverCardResult> => {
  const handle = getRecipientRowDragHandles(root).nth(rowIndex);
  const card = getRecipientStepCards(root).nth(cardIndex);

  const result: SweepRecipientRowOverCardResult = {
    sawGapActive: false,
    sawCardActive: false,
    dropped: false,
  };

  await handle.scrollIntoViewIfNeeded();

  const handleBox = await handle.boundingBox();

  if (!handleBox) {
    throw new Error("Unable to resolve drag handle position");
  }

  const startX = handleBox.x + handleBox.width / 2;
  const startY = handleBox.y + handleBox.height / 2;

  await root.mouse.move(startX, startY);
  await root.mouse.down();

  // Exceed the drag activation threshold, then wait for drag-dependent
  // layout (expanding drop-zones) to settle before resolving positions.
  const cursorX = startX + 8;
  const cursorY = startY;

  await root.mouse.move(cursorX, cursorY, { steps: 2 });
  await root.waitForTimeout(300);

  // Drop targeting uses the dragged element's CENTRE, not the cursor, so
  // cursor destinations are compensated by the constant cursor-to-centre
  // offset captured at lift time.
  const draggedElement = handle.locator("xpath=ancestor-or-self::*[@data-rfd-draggable-id][1]");
  const draggedBox = await draggedElement.boundingBox();
  const cardBox = await card.boundingBox();

  if (!draggedBox || !cardBox) {
    await root.mouse.up();

    throw new Error("Unable to resolve drag positions");
  }

  const itemOffsetX = draggedBox.x + draggedBox.width / 2 - cursorX;
  const itemOffsetY = draggedBox.y + draggedBox.height / 2 - cursorY;

  const sweepX = cardBox.x + cardBox.width / 2 - itemOffsetX;
  const sweepFromY = cardBox.y - itemOffsetY - 40;
  const sweepToY = cardBox.y + cardBox.height - itemOffsetY + 80;

  await root.mouse.move(sweepX, sweepFromY, { steps: 15 });

  for (let y = sweepFromY; y <= sweepToY && !result.dropped; y += 8) {
    await root.mouse.move(sweepX, y, { steps: 2 });

    // Poll for activation: drag state is rendered on animation frames, so
    // under load the attributes can trail the cursor by hundreds of ms.
    for (let tick = 0; tick < 6; tick += 1) {
      if ((await card.getAttribute("data-highlighted")) !== null) {
        result.sawCardActive = true;

        await root.mouse.up();

        result.dropped = true;

        break;
      }

      if (!result.sawGapActive) {
        const activeGapCount = await root
          .locator('[data-testid="recipient-step-gap"][data-active]')
          .count();

        result.sawGapActive = activeGapCount > 0;
      }

      await root.waitForTimeout(50);
    }
  }

  if (!result.dropped) {
    // Cancel rather than release: releasing over an active gap would extract
    // the row into a new step, silently mutating the signing order.
    await root.keyboard.press("Escape");
    await root.waitForTimeout(100);
    await root.mouse.up();
  }

  await root.waitForTimeout(400);

  return result;
};

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

export type TEnvelopeEditorFieldButtonName =
  | "Signature"
  | "Email"
  | "Name"
  | "Initials"
  | "Date signed"
  | "Text"
  | "Checkbox";

export type TCanvasPosition = { x: number; y: number };

const getFieldsCanvas = (root: Page) => root.locator(".konva-container canvas").first();

/**
 * Place a field on the first page of the PDF by selecting it from the palette and
 * clicking the canvas.
 */
export const placeFieldOnCanvas = async (
  root: Page,
  fieldName: TEnvelopeEditorFieldButtonName,
  position: TCanvasPosition,
) => {
  await root.getByRole("button", { name: fieldName, exact: true }).click();

  const canvas = getFieldsCanvas(root);
  await expect(canvas).toBeVisible();
  await canvas.click({ position });
};
