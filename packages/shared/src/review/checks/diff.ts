import { editDistance } from "./skeleton.ts";

/**
 * Which characters of `a` and `b` fall outside their longest common subsequence: what a reviewer
 * should look at when two names are nearly the same. One flag per code point.
 */
export function differingCharacters(a: string, b: string): [Array<boolean>, Array<boolean>] {
  const left = Array.from(a);
  const right = Array.from(b);
  const table = Array.from({ length: left.length + 1 }, () =>
    Array.from({ length: right.length + 1 }, () => 0),
  );
  const rowAt = (i: number): Array<number> => {
    const row = table[i];
    if (row === undefined) {
      throw new Error(`differingCharacters read outside its table, at row ${i}.`);
    }
    return row;
  };
  const cell = (i: number, j: number): number => {
    const value = rowAt(i)[j];
    if (value === undefined) {
      throw new Error(`differingCharacters read outside its table, at ${i}, ${j}.`);
    }
    return value;
  };
  for (let i = left.length - 1; i >= 0; i--) {
    const row = rowAt(i);
    for (let j = right.length - 1; j >= 0; j--) {
      row[j] =
        left[i] === right[j] ? cell(i + 1, j + 1) + 1 : Math.max(cell(i + 1, j), cell(i, j + 1));
    }
  }
  const marksLeft = left.map(() => true);
  const marksRight = right.map(() => true);
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      marksLeft[i] = false;
      marksRight[j] = false;
      i++;
      j++;
    } else if (cell(i + 1, j) >= cell(i, j + 1)) {
      i++;
    } else {
      j++;
    }
  }
  return [marksLeft, marksRight];
}

const joinLabels = (labels: Array<Array<boolean>>): Array<boolean> =>
  labels.flatMap((label, index) => (index === 0 ? label : [false, ...label]));

/**
 * Differences between two hosts, label by label from the right, so `jlra.example.org` against
 * `jira.example.org` marks one letter, and an unrelated host marks whole labels rather than
 * scattered letters. Labels more than two edits apart are marked whole.
 */
export function hostDifferences(a: string, b: string): [Array<boolean>, Array<boolean>] {
  const labelsA = a.split(".");
  const labelsB = b.split(".");
  const marksA: Array<Array<boolean>> = [];
  const marksB: Array<Array<boolean>> = [];
  for (let offset = 1; offset <= Math.max(labelsA.length, labelsB.length); offset++) {
    const labelA = labelsA.at(-offset);
    const labelB = labelsB.at(-offset);
    const charsA = Array.from(labelA ?? "");
    const charsB = Array.from(labelB ?? "");
    if (
      labelA !== undefined &&
      labelB !== undefined &&
      labelA !== labelB &&
      editDistance(labelA, labelB) <= 2
    ) {
      const [markA, markB] = differingCharacters(labelA, labelB);
      marksA.unshift(markA);
      marksB.unshift(markB);
    } else {
      marksA.unshift(charsA.map(() => labelA !== labelB));
      marksB.unshift(charsB.map(() => labelA !== labelB));
    }
  }
  return [joinLabels(marksA.slice(-labelsA.length)), joinLabels(marksB.slice(-labelsB.length))];
}
