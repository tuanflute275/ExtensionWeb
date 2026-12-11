import { useCallback, useState } from 'react';
import { BookmarkFormDialog } from '@/components/BookmarkForm';
import { Header } from '@/components/Header';
import { Sidebar } from '@/components/Sidebar';
import { BookmarksPage } from '@/pages/Bookmarks';
import { CollectionsPage } from '@/pages/Collections';
import { DashboardPage } from '@/pages/Dashboard';
import { DomainManagerPage } from '@/pages/DomainManager';
import { AuthGate } from '@/pages/Login/AuthGate';
import { SettingsPage } from '@/pages/Settings';
import type { Bookmark, View } from '@/types';

function Workspace() {
  const [view, setView] = useState<View>('dashboard');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ open: boolean; bookmark: Bookmark | null }>({ open: false, bookmark: null });

  const edit = useCallback((b: Bookmark) => setForm({ open: true, bookmark: b }), []);
  const add = useCallback(() => setForm({ open: true, bookmark: null }), []);

  const onQuery = (q: string) => {
    setQuery(q);
    // A global search from a page that has no list jumps to the full list.
    if (q && (view === 'dashboard' || view === 'settings' || view === 'domains')) setView('bookmarks');
  };

  return (
    <div className="flex h-full">
      <Sidebar view={view} onNavigate={setView} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header query={query} onQuery={onQuery} onAdd={add} />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-5xl">
            {view === 'dashboard' && <DashboardPage onNavigate={setView} onEdit={edit} />}
            {view === 'bookmarks' && <BookmarksPage mode="all" query={query} onEdit={edit} onAdd={add} />}
            {view === 'favorites' && <BookmarksPage mode="favorites" query={query} onEdit={edit} onAdd={add} />}
            {view === 'recent' && <BookmarksPage mode="recent" query={query} onEdit={edit} onAdd={add} />}
            {view === 'trash' && <BookmarksPage mode="trash" query={query} onEdit={edit} onAdd={add} />}
            {view === 'collections' && <CollectionsPage query={query} onEdit={edit} />}
            {view === 'domains' && <DomainManagerPage />}
            {view === 'settings' && <SettingsPage />}
          </div>
        </main>
      </div>
      <BookmarkFormDialog open={form.open} bookmark={form.bookmark} onClose={() => setForm((f) => ({ ...f, open: false }))} />
    </div>
  );
}

export function App() {
  return (
    <AuthGate>
      <Workspace />
    </AuthGate>
  );
}
