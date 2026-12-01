import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Link2,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { getSafeExternalUrl } from '../../lib/format';
import type { NoteItem, NoteKind } from '../../types';
import { Modal } from '../ui/Modal';

const NOTE_COLORS = ['#0071E3', '#6366F1', '#10B981', '#F59E0B', '#EC4899', '#64748B'];

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return getSafeExternalUrl(candidate) ?? '';
}

export function NotesSection() {
  const { household, repo, showToast } = useApp();
  const { notes } = useHub();

  const [filterKind, setFilterKind] = useState<'all' | NoteKind>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<NoteItem | null>(null);
  const [kind, setKind] = useState<NoteKind>('note');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');
  const [tag, setTag] = useState('Faculdade');
  const [color, setColor] = useState(NOTE_COLORS[0]);
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterKind !== 'all' && n.kind !== filterKind) return false;
      if (!q) return true;
      return `${n.title} ${n.content} ${n.tag} ${n.url}`.toLowerCase().includes(q);
    });
  }, [notes, filterKind, search]);

  const openModal = (defaultKind: NoteKind = 'note', existing: NoteItem | null = null) => {
    setEditTarget(existing);
    if (existing) {
      setKind(existing.kind);
      setTitle(existing.title);
      setContent(existing.content);
      setUrl(existing.url);
      setTag(existing.tag);
      setColor(existing.color);
      setPinned(existing.pinned);
    } else {
      setKind(defaultKind);
      setTitle('');
      setContent('');
      setUrl('');
      setTag('Faculdade');
      setColor(defaultKind === 'link' ? '#6366F1' : '#0071E3');
      setPinned(false);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !title.trim()) return;
    const cleanUrl = kind === 'link' ? normalizeUrl(url) : '';
    if (kind === 'link' && !cleanUrl) {
      showToast('Indica o endereço (URL) do link.', 'error');
      return;
    }

    setSaving(true);
    try {
      await repo.saveNote(
        household.id,
        {
          kind,
          title: title.trim(),
          content: content.trim(),
          url: cleanUrl,
          tag: tag.trim(),
          color,
          pinned,
        },
        editTarget?.id
      );
      showToast(editTarget ? 'Atualizado!' : kind === 'link' ? 'Link guardado!' : 'Nota guardada!');
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      showToast('Não foi possível guardar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: NoteItem) => {
    if (!household) return;
    try {
      await repo.saveNote(
        household.id,
        {
          kind: note.kind,
          title: note.title,
          content: note.content,
          url: note.url,
          tag: note.tag,
          color: note.color,
          pinned: !note.pinned,
        },
        note.id
      );
    } catch {
      showToast('Erro ao fixar.', 'error');
    }
  };

  const handleDelete = async (note: NoteItem) => {
    if (!household) return;
    try {
      await repo.deleteNote(household.id, note.id);
      showToast('Removido.', 'info');
    } catch {
      showToast('Erro ao apagar.', 'error');
    }
  };

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-indigo flex items-center justify-center">
            <StickyNote className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
              Notas Rápidas & Links Úteis
            </h3>
            <p className="text-[12px] text-[#86868B]">
              Moodle, portal da uni, Drive, códigos ou apontamentos — também pesquisáveis com Ctrl+K.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openModal('link')}
            className="h-9 px-3 rounded-xl tint-indigo text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Link</span>
          </button>
          <button
            type="button"
            onClick={() => openModal('note')}
            className="h-9 px-3.5 rounded-xl surface-elevated hover:border-[#0071E3]/40 text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#0071E3]" strokeWidth={2.4} />
            <span>Nova Nota</span>
          </button>
        </div>
      </div>

      {/* Filtro + Pesquisa */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="inline-flex surface-pill-bar p-1 rounded-xl shrink-0">
          {(
            [
              { id: 'all', label: 'Tudo' },
              { id: 'note', label: 'Notas' },
              { id: 'link', label: 'Links' },
            ] as Array<{ id: 'all' | NoteKind; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={`px-3 py-1 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                filterKind === f.id
                  ? 'surface-pill-active'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar notas e links..."
            className="w-full pl-9 pr-3 py-2 rounded-xl surface-input text-[13px]"
          />
        </div>
      </div>

      {/* Grelha de Notas e Links */}
      {visibleNotes.length === 0 ? (
        <div className="surface-panel rounded-2xl py-8 px-4 text-center">
          <p className="text-[13.5px] text-[#86868B]">
            Sem notas ou links guardados ainda. Adiciona os portais da faculdade ou notas rápidas!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleNotes.map((n) => (
            <div
              key={n.id}
              className="surface-tile rounded-2xl p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openModal(n.kind, n)}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: n.color }}
                    />
                    <p className="text-[14px] font-semibold text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors truncate">
                      {n.title}
                    </p>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(n)}
                      title={n.pinned ? 'Desafixar' : 'Fixar no topo'}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                        n.pinned
                          ? 'tint-blue'
                          : 'text-[#86868B] hover:text-[#1D1D1F]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(n)}
                      title="Apagar"
                      className="w-7 h-7 rounded-lg hover:bg-red-500/15 text-[#86868B] hover:text-red-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {n.content && (
                  <p className="text-[12.5px] text-[#6E6E73] whitespace-pre-line line-clamp-4">
                    {n.content}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md surface-elevated text-[#6E6E73] truncate">
                  {n.tag || (n.kind === 'link' ? 'Link' : 'Nota')}
                </span>

                {n.kind === 'link' && getSafeExternalUrl(n.url) && (
                  <a
                    href={getSafeExternalUrl(n.url) ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0071E3] hover:underline shrink-0"
                  >
                    <span>Abrir</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Nota / Link */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editTarget ? 'Editar' : kind === 'link' ? 'Guardar Link Útil' : 'Nova Nota Rápida'}
        maxWidthClass="sm:max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'note', label: 'Nota Rápida', Icon: StickyNote },
                { id: 'link', label: 'Link Útil', Icon: Link2 },
              ] as Array<{ id: NoteKind; label: string; Icon: typeof StickyNote }>
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                className={`p-2.5 rounded-2xl text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  kind === id ? 'tint-blue' : 'surface-tile text-[#6E6E73]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Título
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'link'
                  ? 'Ex: Moodle / Portal da Uni / Drive'
                  : 'Ex: Códigos / Lista de livros'
              }
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14.5px]"
            />
          </div>

          {kind === 'link' && (
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Endereço (URL)
              </label>
              <input
                type="text"
                required
                maxLength={500}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[14px]"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              {kind === 'link' ? 'Descrição (opcional)' : 'Conteúdo'}
            </label>
            <textarea
              rows={kind === 'link' ? 2 : 5}
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escreve aqui..."
              className="w-full px-3.5 py-2.5 rounded-2xl surface-input text-[13.5px] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
                Etiqueta
              </label>
              <input
                type="text"
                maxLength={40}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Faculdade, Geral..."
                className="w-full px-3.5 py-2 rounded-xl surface-input text-[13.5px]"
              />
            </div>

            <div className="flex items-center gap-1.5 justify-end pb-1">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer ${
                    color === c ? 'ring-2 ring-offset-2 ring-[#0071E3]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <label className="surface-panel flex items-center justify-between px-3.5 py-2.5 rounded-2xl cursor-pointer">
            <span className="text-[13px] font-medium text-[#1D1D1F]">Fixar no topo</span>
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="w-4 h-4 accent-[#0071E3] cursor-pointer"
            />
          </label>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 h-11 rounded-2xl surface-tile text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'A guardar...' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
