// Hands a fortune to the phone's share sheet, or saves it on a desktop. It takes what to share and
// reports which way it went; the button does the drawing ahead of the tap.

export type ShareOutcome = 'files' | 'link' | 'download' | 'download-copied' | 'cancelled';

export interface ShareInput {
  /** The drawn PNG; null if it is not ready or could not be drawn. */
  readonly file: File | null;
  /** The share line, without the link. */
  readonly text: string;
  readonly url: string;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : (error as { name?: string } | null)?.name === 'AbortError';
}

/** A phone or tablet: only these open the share sheet; a computer saves the picture instead. */
function canUseShareSheet(): boolean {
  return (
    typeof navigator.share === 'function' &&
    typeof matchMedia === 'function' &&
    matchMedia('(pointer: coarse)').matches
  );
}

/** True when the tap saves the picture, so the caller must have the file before it calls. */
export function needsFile(): boolean {
  return !canUseShareSheet();
}

function download(file: File): void {
  const href = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = href;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/**
 * Call this inside the tap's handler: navigator.share must start before the first await, or iOS
 * refuses it. A cancelled share sheet is not an error. With the picture the link goes inside the
 * text and not in `url`: a `url` next to files makes Safari and some apps share only the link.
 */
export function shareFortune({ file, text, url }: ShareInput): Promise<ShareOutcome> {
  if (canUseShareSheet()) {
    const withFile =
      file !== null &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] });
    const data = withFile ? { files: [file], text: `${text}\n${url}` } : { text, url };
    return navigator.share(data).then(
      () => (withFile ? 'files' : 'link'),
      (error: unknown) => {
        if (isAbort(error)) return 'cancelled';
        throw error;
      },
    );
  }
  if (file) download(file);
  // The link goes to the clipboard when it can; the save counts even when it cannot.
  const copy = navigator.clipboard?.writeText(url).then(
    () => true,
    () => false,
  );
  return Promise.resolve(copy ?? false).then((copied) => (copied ? 'download-copied' : 'download'));
}
