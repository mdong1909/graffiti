import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderInBrowser } from "../browser-testing.tsx";
import { NewIssueLine } from "./NewIssueLine.tsx";

it("is ready for the next issue after adding one, unless Escape was pressed meanwhile", async () => {
  const answers: Array<(isCreated: boolean) => void> = [];

  renderInBrowser(
    <NewIssueLine
      ownerName="Casey Example"
      maxLength={255}
      onCreate={async () =>
        await new Promise<boolean>((resolve) => {
          answers.push(resolve);
        })
      }
    />,
  );

  const line = page.getByRole("textbox", { name: "New issue" });

  await line.fill("Broken tap");
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => answers).toHaveLength(1);
  answers[0]?.(true);
  await expect.element(line).toHaveValue("");
  await expect.element(line).toHaveFocus();

  await line.fill("Loose tile");
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => answers).toHaveLength(2);
  await userEvent.keyboard("{Escape}");
  answers[1]?.(true);
  await expect.element(line).toHaveValue("");
  await expect.element(line).not.toHaveAttribute("readonly");
  await expect.element(line).not.toHaveFocus();
});
