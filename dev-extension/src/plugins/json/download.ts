/**
 * Triggers a real client-side file download: wraps `content` in a Blob, mints a temporary
 * object URL, clicks a throwaway `<a download>` element, then revokes the URL so we don't
 * leak memory across repeated downloads.
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  URL.revokeObjectURL(url);
}
