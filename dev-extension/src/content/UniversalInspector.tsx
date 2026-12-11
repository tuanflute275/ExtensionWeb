import { useEffect, useRef, useState } from 'react';
import type { DetectionMatch } from '@core/types';
import { useCoreServices } from '@hooks/index';
import { PluginIcon } from '@components/icons/PluginIcon';
import { CopyButton } from '@components/ui/CopyButton';

interface HoverState {
  match: DetectionMatch;
  x: number;
  y: number;
}

const HOVER_DEBOUNCE_MS = 350;
const MIN_TEXT_LEN = 3;
const MAX_HOVER_TEXT_LEN = 800;
const MAX_SELECTION_TEXT_LEN = 6000;

/** Returns direct/leaf text content so we don't run detection over an entire page's <body>. */
function getLeafHoverText(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  if (target.closest('#devlens-host')) return null; // never scan our own UI
  if (target.children.length > 2) return null;
  const text = (target.textContent ?? '').trim();
  if (text.length < MIN_TEXT_LEN || text.length > MAX_HOVER_TEXT_LEN) return null;
  return text;
}

interface UniversalInspectorProps {
  onOpenFull: (pluginId: string, match: DetectionMatch) => void;
}

export function UniversalInspector({ onOpenFull }: UniversalInspectorProps): JSX.Element | null {
  const { detectorEngine, pluginManager } = useCoreServices();
  const [hover, setHover] = useState<HoverState | null>(null);
  const debounceTimer = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function scheduleHoverScan(event: MouseEvent): void {
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
      const { clientX, clientY, target } = event;
      debounceTimer.current = window.setTimeout(() => {
        const text = getLeafHoverText(target);
        if (!text) return;
        const match = detectorEngine.scanBest({ text, pageUrl: window.location.href });
        if (match) setHover({ match, x: clientX, y: clientY });
      }, HOVER_DEBOUNCE_MS);
    }

    function handleSelectionUp(): void {
      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? '';
      if (!text || text.length > MAX_SELECTION_TEXT_LEN) return;
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      const rect = range?.getBoundingClientRect();
      const match = detectorEngine.scanBest({ text, pageUrl: window.location.href });
      if (match && rect) {
        setHover({ match, x: rect.left + rect.width / 2, y: rect.bottom });
      }
    }

    function handlePointerDownOutside(event: MouseEvent): void {
      if (cardRef.current && event.target instanceof Node && cardRef.current.contains(event.target))
        return;
      setHover(null);
    }

    document.addEventListener('mouseover', scheduleHoverScan, true);
    document.addEventListener('mouseup', handleSelectionUp, true);
    document.addEventListener('mousedown', handlePointerDownOutside, true);
    document.addEventListener('scroll', () => setHover(null), true);
    return () => {
      document.removeEventListener('mouseover', scheduleHoverScan, true);
      document.removeEventListener('mouseup', handleSelectionUp, true);
      document.removeEventListener('mousedown', handlePointerDownOutside, true);
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    };
  }, [detectorEngine]);

  if (!hover) return null;
  const plugin = pluginManager.get(hover.match.pluginId);
  if (!plugin) return null;

  const clampedX = Math.min(hover.x, window.innerWidth - 260);

  return (
    <div
      ref={cardRef}
      style={{ left: Math.max(8, clampedX), top: Math.min(hover.y + 8, window.innerHeight - 100) }}
      className="pointer-events-auto fixed z-[2147483200] flex w-64 animate-devlens-pop flex-col gap-1.5 rounded-md border border-devlens-border bg-devlens-bg p-2.5 shadow-devlens"
    >
      <div className="flex items-center gap-1.5">
        <PluginIcon name={plugin.metadata.icon} className="h-3.5 w-3.5 text-devlens-accent" />
        <span className="text-xs font-semibold uppercase tracking-wide text-devlens-muted">
          {hover.match.dataType.replace(/-/g, ' ')}
        </span>
      </div>
      <div className="truncate rounded bg-black/20 px-1.5 py-1 font-mono text-xs text-devlens-text">
        {hover.match.value}
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            onOpenFull(plugin.metadata.id, hover.match);
            setHover(null);
          }}
          className="rounded-md bg-devlens-accent px-2 py-1 text-xs font-medium text-white hover:brightness-110"
        >
          Open {plugin.metadata.name}
        </button>
        <CopyButton
          value={hover.match.value}
          dataType={hover.match.dataType}
          pluginId={plugin.metadata.id}
        />
      </div>
    </div>
  );
}
