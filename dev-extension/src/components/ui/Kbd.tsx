export function Kbd({ combo }: { combo: string }): JSX.Element {
  const isMac = /mac/i.test(navigator.platform);
  const parts = combo
    .split('+')
    .map((p) => p.trim())
    .map((p) => {
      if (p === 'mod') return isMac ? '⌘' : 'Ctrl';
      if (p === 'ctrl') return 'Ctrl';
      if (p === 'shift') return '⇧';
      if (p === 'alt') return isMac ? '⌥' : 'Alt';
      return p.toUpperCase();
    });

  return (
    <span className="inline-flex items-center gap-0.5">
      {parts.map((part, i) => (
        <kbd
          key={i}
          className="rounded border border-devlens-border bg-devlens-surface px-1.5 py-0.5 text-[10px] font-medium text-devlens-muted"
        >
          {part}
        </kbd>
      ))}
    </span>
  );
}
