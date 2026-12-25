import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { mouse } from "@graffiti/testing/mouse";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { SignerList } from "./SignerList.tsx";
import { SignerRow } from "./SignerRow.tsx";
import type { ListedSigner } from "./SignerStep.tsx";

type Order = [name: string, order: number | null | undefined];

const TOGETHER = "2 recipients · any order";

describe("SignerList", () => {
  it("puts two groups together when one is dropped on the other, and takes them apart again", async () => {
    const orders = drawSigners([
      ["alice", 1],
      ["bob", 2],
      ["carol", 3],
    ]);

    expect(await dragCardOntoCard(2, 1)).toBe(true);

    await expect.element(page.getByText(TOGETHER)).toBeVisible();
    await expect.element(page.getByText("Group 3")).not.toBeInTheDocument();
    expect(orders()).toEqual({ alice: 1, bob: 2, carol: 2 });

    await page.getByTestId("ungroup-step-button").click();

    await expect.element(page.getByText(TOGETHER)).not.toBeInTheDocument();
    expect(orders()).toEqual({ alice: 1, bob: 2, carol: 3 });
  });

  it("gives a signer a turn of their own when their row is dropped between groups", async () => {
    const orders = drawSigners([
      ["alice", 1],
      ["bob", 2],
      ["carol", 3],
    ]);

    await dragRowOver(1, () => gaps()[3], "data-active");

    await expect.poll(orders).toEqual({ alice: 1, bob: 3, carol: 2 });
  });

  it("adds a signer to the group their row is dropped on", async () => {
    const orders = drawSigners([
      ["alice", 1],
      ["bob", 2],
    ]);

    await dragRowOver(1, () => cards()[0], "data-highlighted");

    await expect.element(page.getByText(TOGETHER)).toBeVisible();
    expect(orders()).toEqual({ alice: 1, bob: 1 });
  });

  // Ids taken from a card's position go stale once it moves, which leaves its handle dead.
  it("still drags a group that has been moved", async () => {
    const orders = drawSigners([
      ["alice", 1],
      ["bob", 2],
    ]);

    await moveCardUp(1);
    await expect.poll(orders).toEqual({ alice: 2, bob: 1 });

    expect(await dragCardOntoCard(1, 0)).toBe(true);
    await expect.element(page.getByText(TOGETHER)).toBeVisible();
  });

  describe("where everyone signs in a turn of their own", () => {
    it("doesn't put two groups together", async () => {
      const orders = drawSigners(
        [
          ["alice", 1],
          ["bob", 2],
        ],
        { canGroup: false },
      );

      expect(await dragCardOntoCard(1, 0)).toBe(false);

      expect(cards()).toHaveLength(2);
      expect(orders()).toEqual({ alice: 1, bob: 2 });
    });

    it("doesn't add a signer to a group", async () => {
      const orders = drawSigners(
        [
          ["alice", 1],
          ["bob", 2],
        ],
        { canGroup: false },
      );

      const { hasReached, hasCrossedGap } = await dragRowOver(
        1,
        () => cards()[0],
        "data-highlighted",
      );

      // The row did move, so the card stayed out of it on purpose.
      expect(hasCrossedGap).toBe(true);
      expect(hasReached).toBe(false);
      expect(orders()).toEqual({ alice: 1, bob: 2 });
    });

    it("moves a group", async () => {
      const orders = drawSigners(
        [
          ["alice", 1],
          ["bob", 2],
        ],
        { canGroup: false },
      );

      await moveCardUp(1);

      await expect.poll(orders).toEqual({ alice: 2, bob: 1 });
    });

    it("takes apart a group it was given", async () => {
      const orders = drawSigners(
        [
          ["alice", 1],
          ["bob", 1],
        ],
        { canGroup: false },
      );

      await expect.element(page.getByText(TOGETHER)).toBeVisible();
      await page.getByTestId("ungroup-step-button").click();

      await expect.element(page.getByText(TOGETHER)).not.toBeInTheDocument();
      expect(orders()).toEqual({ alice: 1, bob: 2 });
    });
  });
});

const drawSigners = (order: Array<Order>, { canGroup = true }: { canGroup?: boolean } = {}) => {
  let latest: Array<ListedSigner> = order.map(([formId, signingOrder]) => ({
    formId,
    role: RecipientRole.SIGNER,
    signingOrder,
  }));

  const Signers = () => {
    const [signers, setSigners] = useState(latest);

    return (
      <SignerList
        signers={signers}
        isInOrder
        canGroup={canGroup}
        onMove={(move) => {
          latest = move(latest);
          setSigners(latest);
        }}
        renderSigner={(signer, drag) => (
          <SignerRow
            handleProps={drag?.handleProps}
            email={signer.formId}
            name={null}
            role={null}
            removeLabel="Remove"
            onRemove={() => {}}
          />
        )}
      />
    );
  };

  renderInBrowser(<Signers />);

  return () => Object.fromEntries(latest.map((signer) => [signer.formId, signer.signingOrder]));
};

const byTestId = (testId: string) => () => [
  ...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`),
];

const cards = byTestId("recipient-step-card");
const gaps = byTestId("recipient-step-gap");
const cardHandles = byTestId("step-drag-handle");
const rowHandles = byTestId("recipient-row-drag-handle");

const isDragging = () => document.querySelector("[data-dragging]") !== null;

/** Two frames: one for the drag library to move things, and one for React to draw the result. */
const nextDraw = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

const liftCard = async (index: number) => {
  cardHandles()[index].focus();
  await userEvent.keyboard(" ");
  await expect.poll(isDragging).toBe(true);
};

const dropCard = async () => {
  await userEvent.keyboard(" ");
  await expect.poll(isDragging).toBe(false);
};

/** Drops a group on the one above it. False when that one never offers to take it. */
const dragCardOntoCard = async (source: number, target: number) => {
  const card = cards()[target];

  await liftCard(source);

  for (let press = 0; press < 4; press += 1) {
    await userEvent.keyboard("{ArrowUp}");
    await nextDraw();

    if (card.dataset.highlighted !== undefined) {
      await dropCard();

      return true;
    }
  }

  await userEvent.keyboard("{Escape}");
  await expect.poll(isDragging).toBe(false);

  return false;
};

const moveCardUp = async (index: number) => {
  await liftCard(index);
  // Where groups can be joined, the first press offers to join the one above and the second goes past it.
  await userEvent.keyboard("{ArrowUp}");
  await nextDraw();
  await userEvent.keyboard("{ArrowUp}");
  await nextDraw();
  await dropCard();
};

/** Moves a row slowly down over `getTarget`, and drops it once `attribute` says the target would take it. */
const dragRowOver = async (index: number, getTarget: () => HTMLElement, attribute: string) => {
  const handle = rowHandles()[index].getBoundingClientRect();
  const start = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  const row = rowHandles()[index].closest<HTMLElement>("[data-rfd-draggable-id]");

  if (!row) {
    throw new Error("The handle has no row");
  }

  await mouse.move(start.x, start.y);
  await mouse.down();
  await mouse.move(start.x + 8, start.y, { steps: 2 });
  await expect.poll(() => getComputedStyle(row).position).toBe("fixed");

  // What it's over goes by the row's middle rather than the mouse, which has the handle at one end.
  const dragged = row.getBoundingClientRect();
  const target = getTarget().getBoundingClientRect();
  const x = start.x + 8 + target.x + target.width / 2 - (dragged.x + dragged.width / 2);
  const toMouseY = start.y - (dragged.y + dragged.height / 2);

  let hasCrossedGap = false;

  for (let middle = target.top - 60; middle <= target.bottom + 60; middle += 10) {
    await mouse.move(x, middle + toMouseY);
    await nextDraw();

    hasCrossedGap ||= gaps().some((gap) => gap.dataset.active !== undefined);

    if (getTarget().hasAttribute(attribute)) {
      await mouse.up();

      return { hasReached: true, hasCrossedGap };
    }
  }

  await userEvent.keyboard("{Escape}");
  await mouse.up();

  return { hasReached: false, hasCrossedGap };
};
