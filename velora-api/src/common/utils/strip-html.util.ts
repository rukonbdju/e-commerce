const TAG = /<[/!]?[a-z-][^<>]*>/gi;

/**
 * Removes every tag and comment but keeps the text between them. The result is plain text,
 * not HTML: "I <3 it" stays as it is, so whoever shows it must escape it, as React does.
 * Limit the length first: nested brackets take one round each.
 */
export function stripHtml(text: string): string {
  let before: string;
  do {
    before = text;
    text = text.replace(TAG, '');
  } while (text !== before); // "<<b>script>" leaves a new tag behind
  return text;
}
