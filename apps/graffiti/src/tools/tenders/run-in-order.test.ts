import { expect, it } from "vite-plus/test";

import { createRunInOrder } from "./run-in-order";

it("starts the next only once the one before has finished, or failed", async () => {
  const runInOrder = createRunInOrder();
  let fail: ((error: Error) => void) | undefined;
  const first = new Promise<void>((_resolve, reject) => {
    fail = reject;
  });
  const steps: Array<string> = [];

  const failing = runInOrder(async () => {
    steps.push("first starts");
    await first;
  });
  const second = runInOrder(async () => {
    steps.push("second starts");
  });

  await Promise.resolve();
  await Promise.resolve();
  expect(steps).toEqual(["first starts"]);

  fail?.(new Error("offline"));

  await expect(failing).rejects.toThrow("offline");
  await second;
  expect(steps).toEqual(["first starts", "second starts"]);
});
