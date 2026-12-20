declare global {
  var __documenso_util_remember: Map<string, unknown>;
}

export function remember<T>(name: string, getValue: () => T): T {
  const thusly = globalThis;

  if (!thusly.__documenso_util_remember) {
    thusly.__documenso_util_remember = new Map();
  }

  if (!thusly.__documenso_util_remember.has(name)) {
    thusly.__documenso_util_remember.set(name, getValue());
  }

  // Each name is only ever set from its own getValue, so the stored value is a T.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See above.
  return thusly.__documenso_util_remember.get(name) as T;
}
