import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { useDebouncedValue } from '@hooks/index';

type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

const QR_WIDTH = 240;
const DEBOUNCE_MS = 300;
const DOWNLOAD_FILENAME = 'devlens-qrcode.png';
const COPY_UNSUPPORTED_MESSAGE =
  "Image copy isn't supported in this context — try Download instead.";

function resolveInitialText(seedValue: string | undefined, matchValue: string | undefined): string {
  if (seedValue) return seedValue;
  if (matchValue) return matchValue;
  return window.location.href;
}

function triggerPngDownload(dataUrl: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = DOWNLOAD_FILENAME;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

async function copyDataUrlAsImage(dataUrl: string): Promise<void> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export function QrcodePopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [text, setText] = useState<string>(() => resolveInitialText(seedValue, match?.value));
  const [level, setLevel] = useState<ErrorCorrectionLevel>('M');
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [copyIsError, setCopyIsError] = useState(false);

  const debouncedText = useDebouncedValue(text, DEBOUNCE_MS);

  useEffect(() => {
    let cancelled = false;
    const trimmed = debouncedText.trim();

    if (!trimmed) {
      setDataUrl(null);
      setError('Enter some content to encode.');
      return;
    }

    QRCode.toDataURL(trimmed, { errorCorrectionLevel: level, width: QR_WIDTH })
      .then((url) => {
        if (cancelled) return;
        setDataUrl(url);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDataUrl(null);
        setError(
          err instanceof Error ? err.message : 'Failed to generate QR code for this content.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedText, level]);

  const handleDownload = (): void => {
    if (!dataUrl) return;
    triggerPngDownload(dataUrl);
  };

  const handleCopyImage = (): void => {
    if (!dataUrl) return;
    setCopyMessage(null);
    setCopyIsError(false);
    copyDataUrlAsImage(dataUrl)
      .then(() => {
        setCopyMessage('QR code image copied to clipboard.');
        setCopyIsError(false);
      })
      .catch(() => {
        setCopyMessage(COPY_UNSUPPORTED_MESSAGE);
        setCopyIsError(true);
      });
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Content to encode"
        className="w-full rounded-md border border-devlens-border bg-devlens-surface px-2 py-1.5 text-sm text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none"
      />

      <div className="flex items-center gap-2">
        <label htmlFor="qrcode-ecl" className="text-xs text-devlens-muted">
          Error correction
        </label>
        <select
          id="qrcode-ecl"
          value={level}
          onChange={(e) => setLevel(e.target.value as ErrorCorrectionLevel)}
          className="rounded-md border border-devlens-border bg-devlens-surface px-2 py-1 text-sm text-devlens-text"
        >
          <option value="L">L — Low</option>
          <option value="M">M — Medium</option>
          <option value="Q">Q — Quartile</option>
          <option value="H">H — High</option>
        </select>
      </div>

      <div className="flex min-h-[264px] items-center justify-center rounded-md border border-devlens-border bg-black/20 p-3">
        {error ? (
          <span className="max-w-[220px] text-center text-xs text-devlens-danger">{error}</span>
        ) : dataUrl ? (
          <img
            src={dataUrl}
            alt="Generated QR code"
            width={QR_WIDTH}
            height={QR_WIDTH}
            className="h-[240px] w-[240px]"
          />
        ) : (
          <span className="text-xs text-devlens-muted">Generating…</span>
        )}
      </div>

      {copyMessage && (
        <p className={`text-xs ${copyIsError ? 'text-devlens-warn' : 'text-devlens-success'}`}>
          {copyMessage}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="flex-1"
        >
          Download PNG
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={handleCopyImage}
          disabled={!dataUrl}
          className="flex-1"
        >
          Copy Image
        </Button>
      </div>
    </div>
  );
}
