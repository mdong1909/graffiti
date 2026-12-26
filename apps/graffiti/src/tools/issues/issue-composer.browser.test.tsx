import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { IssueComposer } from "./issue-composer";

it("leaves out an uploaded photo that was taken off, and holds the rest while it posts", async () => {
  const posted: Array<ReadonlyArray<string>> = [];
  const posting = holdAnswer();

  renderInBrowser(
    <IssueComposer
      people={[]}
      sendFile={async ({ name }) => await Promise.resolve(`id of ${name}`)}
      onSend={async (_text, fileIds) => {
        posted.push(fileIds);

        return await posting.promise;
      }}
    />,
  );

  await userEvent.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, [
    new File(["a"], "wrong.png", { type: "image/png" }),
    new File(["b"], "leak.png", { type: "image/png" }),
  ]);

  const post = page.getByRole("button", { name: "Post update" });
  const removeLeak = page.getByRole("button", { name: "Remove leak.png" });

  await expect.element(post).toBeEnabled();
  await page.getByRole("button", { name: "Remove wrong.png" }).click();
  await expect.element(page.getByText("wrong.png")).not.toBeInTheDocument();
  await post.click();

  await expect.poll(() => posted).toEqual([["id of leak.png"]]);
  await expect.element(removeLeak).not.toBeInTheDocument();
  posting.answer(false);
  await expect.element(removeLeak).toBeVisible();
});

const holdAnswer = () => {
  const waiting: Array<(isPosted: boolean) => void> = [];

  return {
    promise: new Promise<boolean>((resolve) => {
      waiting.push(resolve);
    }),
    answer: (isPosted: boolean) => waiting.forEach((resolve) => resolve(isPosted)),
  };
};
