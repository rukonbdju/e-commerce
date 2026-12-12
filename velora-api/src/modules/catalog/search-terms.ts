// InnoDB never indexes these, so requiring one would match nothing.
const STOPWORDS = new Set(
  (
    'a about an are as at be by com de en for from how i in is it la of on or ' +
    'that the this to was what when where who will with und www'
  ).split(' '),
);
const MIN_WORD_LENGTH = 3; // innodb_ft_min_token_size

/**
 * Turns a search into a FULLTEXT boolean query that needs every word, matched from its start.
 * Returns null if no word can be looked up in the index.
 */
export function toBooleanSearch(text: string): string | null {
  const words = (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((word) => word.length >= MIN_WORD_LENGTH && !STOPWORDS.has(word))
    .map((word) => (word.length > MIN_WORD_LENGTH ? word.replace(/s$/, '') : word)); // plurals
  return words.length > 0 ? words.map((word) => `+${word}*`).join(' ') : null;
}
