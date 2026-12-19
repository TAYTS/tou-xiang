// How far the first load has got: the bytes of every file it needs, combined into one 0..1 number
// for the title's bar. Pure logic, so the small entry script can use it without three.js.

export interface LoadProgress {
  /**
   * Names a file before it loads. `bytes` is its size when known (0 if not). A file that is already
   * known keeps the size it has, unless that is 0. `weight` is how much of the wait the file is
   * worth, when that is not its size (code shrinks on the wire; the models do not).
   */
  expect(key: string, bytes?: number, weight?: number): void;
  /** A file's bytes so far. `total` is the length the server announced, or 0 if it sent none. */
  update(key: string, loaded: number, total?: number): void;
  finish(key: string): void;
  /** 0 to 1. It never goes down, and is 1 only once every file has finished. */
  readonly fraction: number;
}

interface Item {
  /** Size in decoded bytes: from the build's list, else what the server announced, else 0. */
  size: number;
  /** Its share of the total; 0 means its size. */
  weight: number;
  loaded: number;
  done: boolean;
}

/** Stays under 1 until the last file has finished, so a bar at the end means ready. */
const UNFINISHED_MAX = 0.999;

/** `onChange` is called with the new fraction whenever it goes up. */
export function createLoadProgress(onChange: (fraction: number) => void): LoadProgress {
  const items = new Map<string, Item>();
  let fraction = 0;

  function item(key: string): Item {
    let found = items.get(key);
    if (!found) {
      found = { size: 0, weight: 0, loaded: 0, done: false };
      items.set(key, found);
    }
    return found;
  }

  function recompute(): void {
    // A file of unknown size counts as an average one, so counting files still works without sizes.
    let knownBytes = 0;
    let known = 0;
    for (const { size } of items.values()) {
      if (size > 0) {
        knownBytes += size;
        known++;
      }
    }
    const guess = known > 0 ? knownBytes / known : 1;
    let total = 0;
    let loaded = 0;
    let allDone = true;
    for (const entry of items.values()) {
      const weight = entry.weight > 0 ? entry.weight : entry.size > 0 ? entry.size : guess;
      total += weight;
      if (entry.done) loaded += weight;
      else {
        allDone = false;
        if (entry.size > 0) loaded += (Math.min(entry.loaded, entry.size) / entry.size) * weight;
      }
    }
    const next = allDone ? 1 : Math.min(total > 0 ? loaded / total : 0, UNFINISHED_MAX);
    if (next > fraction) {
      fraction = next;
      onChange(fraction);
    }
  }

  return {
    expect(key, bytes = 0, weight = 0) {
      const entry = item(key);
      if (entry.size === 0) entry.size = bytes;
      if (entry.weight === 0) entry.weight = weight;
      recompute();
    },
    update(key, loaded, total = 0) {
      const entry = item(key);
      entry.loaded = Math.max(entry.loaded, loaded);
      if (entry.size === 0) entry.size = total;
      recompute();
    },
    finish(key) {
      item(key).done = true;
      recompute();
    },
    get fraction() {
      return fraction;
    },
  };
}

/** Reads a response to its end, reporting the bytes so far. Resolves with the whole body. */
export async function readWithProgress(
  response: Response,
  onBytes: (loaded: number) => void,
): Promise<ArrayBuffer> {
  if (!response.ok) throw new Error(`${response.url} ${response.status}`);
  if (!response.body) {
    const bytes = await response.arrayBuffer();
    onBytes(bytes.byteLength);
    return bytes;
  }
  const reader = response.body.getReader();
  const pieces: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces.push(value);
    loaded += value.byteLength;
    onBytes(loaded);
  }
  const body = new Uint8Array(loaded);
  let at = 0;
  for (const piece of pieces) {
    body.set(piece, at);
    at += piece.byteLength;
  }
  return body.buffer;
}
