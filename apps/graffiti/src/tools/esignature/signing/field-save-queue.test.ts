import { describe, expect, it } from "vite-plus/test";

import { createFieldSaveQueue } from "./field-save-queue";

const createHeldSave = <T>(value: T) => {
  let hasStarted = false;
  let settle: { resolve: (saved: T) => void; reject: (error: Error) => void } | undefined;

  const promise = new Promise<T>((resolve, reject) => {
    settle = { resolve, reject };
  });

  return {
    save: async () => {
      hasStarted = true;

      return await promise;
    },
    hasStarted: () => hasStarted,
    finish: () => settle?.resolve(value),
    fail: () => settle?.reject(new Error("Connection lost")),
  };
};

const letQueueMove = async () =>
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

describe("createFieldSaveQueue", () => {
  it("starts a second save of a field only after the first is done", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");
    const second = createHeldSave("second");

    const firstResult = queue.run("field", first.save);
    const secondResult = queue.run("field", second.save);

    await letQueueMove();
    expect([first.hasStarted(), second.hasStarted()]).toEqual([true, false]);

    first.finish();
    await expect(firstResult).resolves.toBe("first");
    await letQueueMove();
    expect(second.hasStarted()).toBe(true);

    second.finish();
    await expect(secondResult).resolves.toBe("second");
  });

  it("saves different fields at the same time", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");
    const second = createHeldSave("second");

    void queue.run("one", first.save);
    void queue.run("two", second.save);

    await letQueueMove();
    expect([first.hasStarted(), second.hasStarted()]).toEqual([true, true]);
  });

  it("carries on with the next save when one fails", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");
    const second = createHeldSave("second");

    const firstResult = queue.run("field", first.save);
    const secondResult = queue.run("field", second.save);

    first.fail();
    second.finish();

    await expect(firstResult).rejects.toThrow("Connection lost");
    await expect(secondResult).resolves.toBe("second");
  });

  it("waits for every save, including one made while waiting", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");
    const second = createHeldSave("second");
    let isDone = false;

    void queue.run("one", first.save);
    const waiting = queue.waitForSaves().then((allSaved) => {
      isDone = true;

      return allSaved;
    });

    void queue.run("two", second.save);
    first.finish();
    await letQueueMove();
    expect(isDone).toBe(false);

    second.finish();
    await expect(waiting).resolves.toBe(true);
  });

  it("reports a failure even when the save after it worked", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");
    const second = createHeldSave("second");

    const firstResult = queue.run("field", first.save).catch(() => null);

    void queue.run("field", second.save);
    const waiting = queue.waitForSaves();

    first.fail();
    second.finish();
    await firstResult;

    await expect(waiting).resolves.toBe(false);
  });

  it("does not hold an earlier failure against later saves", async () => {
    const queue = createFieldSaveQueue();
    const first = createHeldSave("first");

    const firstResult = queue.run("field", first.save).catch(() => null);

    first.fail();
    await firstResult;

    await expect(queue.waitForSaves()).resolves.toBe(true);
  });
});
