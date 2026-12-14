/** Saves the content to the visitor's downloads. */
export function saveFile(content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari still needs the address right after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
