declare global {
  var __prisma_remember: Map<string, unknown>;
}

export function remember<T>(name: string, getValue: () => T): T {
  const thusly = globalThis;

  if (!thusly.__prisma_remember) {
    thusly.__prisma_remember = new Map();
  }

  if (!thusly.__prisma_remember.has(name)) {
    thusly.__prisma_remember.set(name, getValue());
  }

  // Each name is only ever set from its own getValue, so the stored value is a T.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Each name is only ever set from its own getValue, so the stored value is a T.
  return thusly.__prisma_remember.get(name) as T;
}
