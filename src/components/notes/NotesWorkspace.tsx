'use client';

import React, { useState } from 'react';
import { Pin, Plus, Search, Trash2 } from 'lucide-react';
import {
  createNoteRepository,
  filterNotes,
  sortNotes,
  type Note,
} from '@consist/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

export function NotesWorkspace({
  userId,
  initialNotes,
  initialError,
}: {
  userId: string;
  initialNotes: Note[];
  initialError: string | null;
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [query, setQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [editing, setEditing] = useState<Note | 'new' | null>(null);

  const visible = sortNotes(filterNotes(notes, query));

  function putNote(note: Note) {
    setNotes((prev) => [...prev.filter((n) => n.id !== note.id), note]);
  }

  async function togglePin(note: Note) {
    const repo = createNoteRepository(createBrowserSupabaseClient());
    const res = await repo.setNotePinned(userId, note.id, !note.isPinned);
    if (res.ok) putNote(res.data);
    else setErrorMessage(res.error.message);
  }

  async function handleDelete(note: Note) {
    if (!window.confirm('Delete this note?')) return;
    const repo = createNoteRepository(createBrowserSupabaseClient());
    const res = await repo.deleteNote(userId, note.id);
    if (res.ok) setNotes((prev) => prev.filter((n) => n.id !== note.id));
    else setErrorMessage(res.error.message);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          Notes
        </h1>
        <Button onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" />
          New note
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes"
          aria-label="Search notes"
          className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </div>

      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}

      {visible.length === 0 ? (
        <Card className="py-12 text-center text-sm text-foreground-secondary">
          {query
            ? 'No notes match your search.'
            : 'No notes yet. Write down the first thing on your mind.'}
        </Card>
      ) : (
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((note) => (
            <Card key={note.id} interactive className="flex flex-col p-0">
              <button
                type="button"
                onClick={() => setEditing(note)}
                className="w-full rounded-t-2xl px-4 pt-4 text-left"
              >
                {note.title ? (
                  <span className="block break-words font-semibold text-foreground">
                    {note.title}
                  </span>
                ) : null}
                {note.body ? (
                  <span className="mt-1 line-clamp-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground-secondary">
                    {note.body}
                  </span>
                ) : null}
              </button>
              <div className="flex items-center justify-between py-1.5 pl-4 pr-2">
                <span className="text-xs text-muted" suppressHydrationWarning>
                  {new Date(note.updatedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
                <span>
                  <button
                    type="button"
                    onClick={() => togglePin(note)}
                    aria-pressed={note.isPinned}
                    aria-label="Pin note"
                    className={`rounded-full p-2 hover:bg-surface-muted ${
                      note.isPinned ? 'text-accent' : 'text-muted'
                    }`}
                  >
                    <Pin
                      className={`h-4 w-4 ${note.isPinned ? 'fill-current' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(note)}
                    aria-label="Delete note"
                    className="rounded-full p-2 text-muted hover:bg-danger-subtle hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing ? (
        <NoteEditor
          userId={userId}
          note={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={putNote}
        />
      ) : null}
    </div>
  );
}

function NoteEditor({
  userId,
  note,
  onClose,
  onSaved,
}: {
  userId: string;
  note: Note | null;
  onClose: () => void;
  onSaved: (note: Note) => void;
}) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handleClose() {
    const dirty = title !== (note?.title ?? '') || body !== (note?.body ?? '');
    if (dirty && !window.confirm('Close without saving?')) return;
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    try {
      const repo = createNoteRepository(createBrowserSupabaseClient());
      const res = await repo.saveNote(userId, { title, body }, note?.id);
      if (!res.ok) {
        setErrorMessage(res.error.message);
        return;
      }
      onSaved(res.data);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={note ? 'Edit note' : 'New note'}
      onClose={handleClose}
      size="lg"
    >
      {errorMessage ? (
        <Alert tone="error" className="mb-4">
          {errorMessage}
        </Alert>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          name="title"
          aria-label="Title"
          placeholder="Title"
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          aria-label="Note"
          placeholder="Write your note"
          rows={10}
          maxLength={10000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
