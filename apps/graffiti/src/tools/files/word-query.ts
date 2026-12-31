/** What Postgres looks for to find words that start with this one. Quoted, so what was typed is never its operators. */
export const writeWordQuery = (word: string) =>
  `'${word.replaceAll(/['\\]/g, (character) => character + character)}':*`;
