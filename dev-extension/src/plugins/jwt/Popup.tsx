import { useMemo, useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { CodeBlock } from '@components/ui/CodeBlock';
import { Field } from '@components/ui/Field';
import { decodeJwt } from './decode';

const TIME_CLAIMS = ['exp', 'iat', 'nbf'] as const;

function formatClaimTime(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return new Date(value * 1000).toISOString();
}

export function JwtPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [token, setToken] = useState((match?.value ?? seedValue ?? '').trim());
  const decoded = useMemo(() => (token ? decodeJwt(token.trim()) : null), [token]);

  const payload =
    decoded && typeof decoded.payload === 'object' && decoded.payload !== null
      ? (decoded.payload as Record<string, unknown>)
      : null;
  const exp = payload?.exp;
  const expired = typeof exp === 'number' ? exp * 1000 < Date.now() : null;

  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="Paste a JWT (eyJ…)"
        rows={3}
        spellCheck={false}
        className="w-full resize-none rounded-md border border-devlens-border bg-black/20 px-2 py-1.5 font-mono text-xs text-devlens-text outline-none focus:border-devlens-accent"
      />
      {token && !decoded && <div className="text-xs text-devlens-danger">Not a valid JWT.</div>}
      {decoded && (
        <>
          {expired !== null && (
            <div
              className={`rounded-md px-2 py-1 text-xs ${
                expired
                  ? 'bg-devlens-danger/10 text-devlens-danger'
                  : 'bg-devlens-success/10 text-devlens-success'
              }`}
            >
              {expired ? 'Expired' : 'Not expired'} · exp {formatClaimTime(exp)}
            </div>
          )}
          <div>
            <div className="mb-1 text-xs font-semibold text-devlens-muted">Header</div>
            <CodeBlock
              code={JSON.stringify(decoded.header, null, 2)}
              language="json"
              maxHeight={140}
            />
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold text-devlens-muted">Payload</div>
            <CodeBlock
              code={JSON.stringify(decoded.payload, null, 2)}
              language="json"
              maxHeight={200}
            />
          </div>
          {payload &&
            TIME_CLAIMS.map((claim) => {
              const formatted = formatClaimTime(payload[claim]);
              return formatted ? <Field key={claim} label={claim} value={formatted} /> : null;
            })}
          <div className="text-[11px] text-devlens-muted">
            Decoded locally. The signature is not verified.
          </div>
        </>
      )}
    </div>
  );
}
