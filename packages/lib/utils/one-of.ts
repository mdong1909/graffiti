export const isOneOf = <const T extends string>(
  values: ReadonlyArray<T>,
  value: unknown,
): value is T => values.some((candidate) => candidate === value);

/**
 * Narrows a value that should already be one of `values`, such as a Select's value, and throws
 * if it is not.
 */
export const parseOneOf = <const T extends string>(values: ReadonlyArray<T>, value: unknown): T => {
  const match = values.find((candidate) => candidate === value);

  if (match === undefined) {
    throw new Error(`Unexpected value: ${String(value)}`);
  }

  return match;
};
