type IssueDrop = {
  /** 0 when the browser doesn't say how many files there are. */
  count: number;
  number: number;
  /** The names of the vendors whose people see the issue. */
  sharedWith: ReadonlyArray<string>;
};

/** What dropping files on an open issue will do, and who else will see them: "Drop to attach 2 files to #42, which 3 vendors can see". */
export const describeIssueDrop = ({ count, number, sharedWith }: IssueDrop) => {
  const files = count === 0 ? "" : count === 1 ? " 1 file" : ` ${count} files`;
  const vendors = sharedWith.length > 1 ? `${sharedWith.length} vendors` : sharedWith.at(0);

  return `Drop to attach${files} to #${number}${vendors ? `, which ${vendors} can see` : ""}`;
};
