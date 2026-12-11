import { CopyButton } from './CopyButton';

interface CodeBlockProps {
  code: string;
  language?: string;
  maxHeight?: number;
  wrap?: boolean;
}

export function CodeBlock({
  code,
  language,
  maxHeight = 240,
  wrap = false,
}: CodeBlockProps): JSX.Element {
  return (
    <div className="group relative rounded-md border border-devlens-border bg-black/20">
      <pre
        style={{ maxHeight }}
        className={`overflow-auto p-3 font-mono text-xs leading-5 text-devlens-text ${
          wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
        }`}
      >
        <code data-language={language}>{code}</code>
      </pre>
      <div className="absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:opacity-100">
        <CopyButton value={code} label="Copy code" />
      </div>
    </div>
  );
}
