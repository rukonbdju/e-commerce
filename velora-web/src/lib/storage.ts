type Kind = 'local' | 'session';

// Used when the browser blocks storage; values then last until the page is reloaded.
const memory = { local: new Map<string, string>(), session: new Map<string, string>() };

const storageOf = (kind: Kind) => (kind === 'local' ? localStorage : sessionStorage);

export function readStored(kind: Kind, key: string): string | null {
  try {
    return storageOf(kind).getItem(key) ?? memory[kind].get(key) ?? null;
  } catch {
    return memory[kind].get(key) ?? null;
  }
}

export function writeStored(kind: Kind, key: string, value: string | null): void {
  memory[kind].delete(key);
  try {
    if (value === null) storageOf(kind).removeItem(key);
    else storageOf(kind).setItem(key, value);
  } catch {
    if (value !== null) memory[kind].set(key, value);
  }
}
