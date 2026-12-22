/**
 * Runs before every unit test file (`setupFiles`, from `testConfig`). Unit tests never reach the
 * network: `fetch` rejects unless a test stubs it with `vi.stubGlobal('fetch', ...)`, and
 * `unstubGlobals` puts this one back after each test. It imports nothing, so it never loads a
 * second copy of the test runner.
 */
globalThis.fetch = async (input: RequestInfo | URL) => {
  const url = typeof input === "object" && "url" in input ? input.url : String(input);

  throw new Error(
    `Unit tests don't reach the network (fetch ${url}). Pass a fetch in, or stub it with vi.stubGlobal.`,
  );
};
