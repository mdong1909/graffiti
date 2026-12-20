declare global {
  var __db_remember: Map<string, unknown>;
}

export function remember<T>(name: string, getValue: () => T): T {
  const thusly = globalThis;

  if (!thusly.__db_remember) {
    thusly.__db_remember = new Map();
  }

  if (!thusly.__db_remember.has(name)) {
    thusly.__db_remember.set(name, getValue());
  }

  // Each name is only ever set from its own getValue, so the stored value is a T.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Each name is only ever set from its own getValue, so the stored value is a T.
  return thusly.__db_remember.get(name) as T;
}
