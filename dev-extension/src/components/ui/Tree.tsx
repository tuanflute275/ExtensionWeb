import { useState } from 'react';
import { cn } from '@utils/cn';
import { CopyButton } from './CopyButton';

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

interface TreeProps {
  data: JsonValue;
  searchTerm?: string;
  /** Root label shown for the top-level node, defaults to "$". */
  rootPath?: string;
}

function typeOf(value: JsonValue): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function valueClass(type: string): string {
  switch (type) {
    case 'string':
      return 'text-devlens-success';
    case 'number':
      return 'text-devlens-warn';
    case 'boolean':
      return 'text-devlens-accent';
    case 'null':
      return 'text-devlens-muted italic';
    default:
      return 'text-devlens-text';
  }
}

function matchesSearch(key: string, value: JsonValue, term: string): boolean {
  if (!term) return true;
  const lowerTerm = term.toLowerCase();
  if (key.toLowerCase().includes(lowerTerm)) return true;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(lowerTerm);
  }
  return false;
}

function subtreeContainsMatch(value: JsonValue, term: string): boolean {
  if (!term) return true;
  if (value !== null && typeof value === 'object') {
    return Object.entries(value as Record<string, JsonValue>).some(
      ([k, v]) => matchesSearch(k, v, term) || subtreeContainsMatch(v, term),
    );
  }
  return false;
}

function TreeNode({
  keyName,
  value,
  path,
  depth,
  searchTerm,
}: {
  keyName: string;
  value: JsonValue;
  path: string;
  depth: number;
  searchTerm: string;
}): JSX.Element | null {
  const type = typeOf(value);
  const isContainer = type === 'object' || type === 'array';
  const [expanded, setExpanded] = useState(depth < 2);

  if (
    searchTerm &&
    !matchesSearch(keyName, value, searchTerm) &&
    !subtreeContainsMatch(value, searchTerm)
  ) {
    return null;
  }

  if (!isContainer) {
    const display = type === 'string' ? `"${value as string}"` : String(value);
    return (
      <div className="group flex items-start gap-1 py-0.5" style={{ paddingLeft: depth * 14 }}>
        <span className="shrink-0 font-mono text-xs text-devlens-muted">{keyName}:</span>
        <span className={cn('min-w-0 flex-1 truncate font-mono text-xs', valueClass(type))}>
          {display}
        </span>
        <span className="opacity-0 group-hover:opacity-100">
          <CopyButton value={String(value)} label="Copy value" />
        </span>
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, JsonValue>);
  const bracket = type === 'array' ? ['[', ']'] : ['{', '}'];

  return (
    <div>
      <div
        className="group flex cursor-pointer items-center gap-1 py-0.5"
        style={{ paddingLeft: depth * 14 }}
        onClick={() => setExpanded((e) => !e)}
      >
        <svg
          viewBox="0 0 24 24"
          className={cn(
            'h-3 w-3 shrink-0 text-devlens-muted transition-transform',
            expanded && 'rotate-90',
          )}
          fill="currentColor"
        >
          <path d="M8 5l8 7-8 7z" />
        </svg>
        <span className="font-mono text-xs text-devlens-muted">{keyName}:</span>
        <span className="font-mono text-xs text-devlens-muted">
          {bracket[0]}
          {!expanded && `${entries.length} items`}
          {!expanded && bracket[1]}
        </span>
        <span className="opacity-0 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
          <CopyButton value={path} label="Copy path" />
        </span>
      </div>
      {expanded && (
        <div>
          {entries.map(([k, v]) => (
            <TreeNode
              key={k}
              keyName={k}
              value={v}
              path={Array.isArray(value) ? `${path}[${k}]` : `${path}.${k}`}
              depth={depth + 1}
              searchTerm={searchTerm}
            />
          ))}
          <div className="font-mono text-xs text-devlens-muted" style={{ paddingLeft: depth * 14 }}>
            {bracket[1]}
          </div>
        </div>
      )}
    </div>
  );
}

export function Tree({ data, searchTerm = '', rootPath = '$' }: TreeProps): JSX.Element {
  return (
    <div className="max-h-80 overflow-auto rounded-md border border-devlens-border bg-black/20 p-2">
      <TreeNode keyName={rootPath} value={data} path={rootPath} depth={0} searchTerm={searchTerm} />
    </div>
  );
}
