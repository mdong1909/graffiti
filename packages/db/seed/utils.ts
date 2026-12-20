export const assertFound = <T>(row: T | undefined | null, name: string): T => {
  if (row === undefined || row === null) {
    throw new Error(`Seed: ${name} not found`);
  }

  return row;
};
