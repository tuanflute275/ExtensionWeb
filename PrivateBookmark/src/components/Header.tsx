import { Plus, Search, X } from 'lucide-react';
import { Button, IconButton } from './ui';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  onAdd: () => void;
}

export function SearchBar({ value, onChange, placeholder = 'Tìm theo tiêu đề, URL, domain hoặc tag…', autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <div className="relative w-full">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Tìm bookmark"
        className="w-full rounded-xl border border-line bg-bg py-2 pr-9 pl-9 text-sm text-fg placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <IconButton label="Xóa tìm kiếm" className="absolute top-1/2 right-1 size-7 -translate-y-1/2" onClick={() => onChange('')}>
          <X className="size-4" />
        </IconButton>
      )}
    </div>
  );
}

export function Header({ query, onQuery, onAdd }: Props) {
  return (
    <header className="flex items-center gap-4 border-b border-line bg-surface/60 px-6 py-3 backdrop-blur">
      <div className="max-w-xl flex-1">
        <SearchBar value={query} onChange={onQuery} />
      </div>
      <Button variant="primary" onClick={onAdd}>
        <Plus className="size-4" /> Thêm bookmark
      </Button>
    </header>
  );
}
