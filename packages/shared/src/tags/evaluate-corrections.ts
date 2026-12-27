type Example = { fileId: string; categoryId: string; example: string | null; status: string };
export const evaluateCorrections = (rows: ReadonlyArray<Example>) => {
  const samples = rows.flatMap((row) =>
    row.example
      ? [{ ...row, terms: new Set(row.example.toLowerCase().match(/\p{L}{4,}/gu) ?? []) }]
      : [],
  );
  let compared = 0;
  let agreed = 0;
  for (const held of samples) {
    let best = 0;
    let prediction: string | undefined;
    for (const candidate of samples) {
      if (candidate.fileId === held.fileId || candidate.categoryId !== held.categoryId) {
        continue;
      }
      const overlap = [...held.terms].filter((word) => candidate.terms.has(word)).length;
      if (overlap > best) {
        best = overlap;
        prediction = candidate.status;
      } else if (overlap === best && prediction !== candidate.status) {
        prediction = undefined;
      }
    }
    if (prediction) {
      compared++;
      if (prediction === held.status) {
        agreed++;
      }
    }
  }
  return { reviewed: samples.length, compared, agreed };
};
