/** Runs what it is given one at a time, in the order it was given, even after one fails. */
export const createRunInOrder = () => {
  let last: Promise<unknown> = Promise.resolve();

  return async (run: () => Promise<void>) => {
    const next = last.then(run, run);

    last = next;
    await next;
  };
};
