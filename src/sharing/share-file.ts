export type ShareResult = 'shared' | 'saved' | 'canceled';

function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // The browser needs the address until it has started to save the file.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Whether this device has a share menu that takes files. */
function canShare(file: File): boolean {
  // Older browsers have neither of these.
  const { share, canShare: check } = navigator as Partial<Pick<Navigator, 'share' | 'canShare'>>;
  return share !== undefined && (check?.call(navigator, { files: [file] }) ?? false);
}

/** Opens the device's share menu with a text file, or saves the file where there is no menu. */
export async function shareTextFile(name: string, text: string): Promise<ShareResult> {
  const file = new File([text], name, { type: 'text/plain' });
  if (canShare(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
      // Some devices promise a share menu that then does not open.
      console.error(error);
    }
  }
  saveFile(file);
  return 'saved';
}
