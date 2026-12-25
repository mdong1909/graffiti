import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { IssuePasteDialog } from "./IssuePasteDialog.tsx";

const drawDrafts = async () => {
  const onClose = vi.fn();
  let finishPosting = (_isPosted: boolean) => {};

  await renderInBrowser(
    <IssuePasteDialog
      issues={[{ id: "lift", number: 1, title: "Fix the lift" }]}
      maxPaste={1000}
      maxTitle={100}
      maxText={1000}
      error={null}
      onDraft={async () =>
        await Promise.resolve([
          { issueId: "lift", title: "", text: "The part comes on Tuesday." },
          { issueId: null, title: "Repair the swing", text: "A chain broke." },
          { issueId: null, title: "Fix the gate", text: "It sticks." },
        ])
      }
      onPost={async () =>
        await new Promise<boolean>((resolve) => {
          finishPosting = resolve;
        })
      }
      onClose={onClose}
    />,
  );

  await page.getByRole("textbox", { name: "Email or chat" }).fill("Hi all…");
  await page.getByRole("button", { name: "Draft updates" }).click();

  return { onClose, finishPosting: (isPosted: boolean) => finishPosting(isPosted) };
};

const lift = page.getByRole("group", { name: "Fix the lift" });
const swing = page.getByRole("group", { name: "New issue: Repair the swing" });
const gate = page.getByRole("group", { name: "New issue: Fix the gate" });

it("keeps what was done to the other drafts while one was being posted", async () => {
  const { onClose, finishPosting } = await drawDrafts();

  await lift.getByRole("button", { name: "Post" }).click();
  await swing.getByRole("button", { name: "Leave out" }).click();
  await gate.getByRole("textbox", { name: "Description" }).fill("It sticks in the rain.");
  finishPosting(true);

  await expect.element(lift).not.toBeInTheDocument();
  await expect.element(swing).not.toBeInTheDocument();
  await expect
    .element(gate.getByRole("textbox", { name: "Description" }))
    .toHaveValue("It sticks in the rain.");
  expect(onClose).not.toHaveBeenCalled();

  await gate.getByRole("button", { name: "Leave out" }).click();
  expect(onClose).toHaveBeenCalledOnce();
});

it("holds a draft still while it's being posted, and gives it back when it couldn't be", async () => {
  const { finishPosting } = await drawDrafts();
  const issue = lift.getByRole("combobox", { name: "Issue" });
  const update = lift.getByRole("textbox", { name: "Update" });

  await lift.getByRole("button", { name: "Post" }).click();
  await expect.element(update).toBeDisabled();
  await expect.element(issue).toBeDisabled();
  await expect.element(lift.getByRole("button", { name: "Leave out" })).toBeDisabled();
  await expect.element(gate.getByRole("textbox", { name: "Description" })).toBeEnabled();

  finishPosting(false);
  await expect.element(update).toBeEnabled();
  await expect.element(update).toHaveValue("The part comes on Tuesday.");
});
