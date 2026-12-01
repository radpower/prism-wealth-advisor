import React, { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Gift,
  PiggyBank,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useHub } from '../../context/PersonalHubContext';
import { formatEuro, getSafeExternalUrl, parseCurrencyInput } from '../../lib/format';
import type { ShoppingItem, ShoppingListKind } from '../../types';

function normalizeUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  const candidate = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  return getSafeExternalUrl(candidate) ?? '';
}

export function ShoppingWishlistSection() {
  const { household, repo, showToast } = useApp();
  const { shoppingItems } = useHub();

  const [mode, setMode] = useState<ShoppingListKind>('groceries');
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);

  const groceries = useMemo(
    () => shoppingItems.filter((i) => i.listKind === 'groceries'),
    [shoppingItems]
  );
  const wishlist = useMemo(
    () => shoppingItems.filter((i) => i.listKind === 'wishlist'),
    [shoppingItems]
  );

  const visible = mode === 'groceries' ? groceries : wishlist;
  const checkedGroceriesCount = groceries.filter((i) => i.checked).length;
  const wishlistTotal = wishlist
    .filter((i) => !i.checked && i.estimatedPrice)
    .reduce((s, i) => s + (i.estimatedPrice ?? 0), 0);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!household || !title.trim()) return;
    const parsedPrice = priceInput.trim() ? parseCurrencyInput(priceInput) : null;
    setAdding(true);
    try {
      await repo.saveShoppingItem(household.id, {
        listKind: mode,
        title: title.trim(),
        quantity: mode === 'groceries' ? quantity.trim() : '',
        estimatedPrice: parsedPrice !== null && parsedPrice >= 0 ? parsedPrice : null,
        url: mode === 'wishlist' ? normalizeUrl(url) : '',
        category: mode === 'groceries' ? 'Supermercado' : 'Wishlist',
        priority: 'medium',
        checked: false,
        notes: '',
      });
      setTitle('');
      setQuantity('');
      setPriceInput('');
      setUrl('');
      showToast(mode === 'groceries' ? 'Adicionado à Lista de Compras!' : 'Adicionado à Wishlist!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível adicionar.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (item: ShoppingItem) => {
    if (!household) return;
    try {
      await repo.saveShoppingItem(
        household.id,
        {
          listKind: item.listKind,
          title: item.title,
          quantity: item.quantity,
          estimatedPrice: item.estimatedPrice,
          url: item.url,
          category: item.category,
          priority: item.priority,
          checked: !item.checked,
          notes: item.notes,
        },
        item.id
      );
    } catch {
      showToast('Erro ao atualizar item.', 'error');
    }
  };

  const handleClearCheckedGroceries = async () => {
    if (!household) return;
    const done = groceries.filter((i) => i.checked);
    await Promise.all(done.map((i) => repo.deleteShoppingItem(household.id, i.id)));
    showToast(`${done.length} itens comprados limpos!`, 'info');
  };

  const handleCreateGoalFromWish = async (item: ShoppingItem) => {
    if (!household) return;
    const target = item.estimatedPrice && item.estimatedPrice > 0 ? item.estimatedPrice : 100;
    try {
      await repo.saveSavingsGoal(household.id, {
        name: item.title.slice(0, 80),
        icon: 'Laptop',
        color: '#6366F1',
        targetAmount: target,
        currentAmount: 0,
        targetMonth: null,
        notes: item.url ? `Link: ${item.url}` : 'Criado a partir da Wishlist',
      });
      showToast(`Mealheiro "${item.title}" (${formatEuro(target)}) criado em Finanças!`);
    } catch {
      showToast('Não foi possível criar o mealheiro.', 'error');
    }
  };

  const handleDelete = async (item: ShoppingItem) => {
    if (!household) return;
    try {
      await repo.deleteShoppingItem(household.id, item.id);
    } catch {
      showToast('Erro ao remover item.', 'error');
    }
  };

  return (
    <section className="apple-card rounded-[26px] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl tint-pink flex items-center justify-center">
            {mode === 'groceries' ? (
              <ShoppingCart className="w-4.5 h-4.5" />
            ) : (
              <Gift className="w-4.5 h-4.5" />
            )}
          </div>
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#1D1D1F] leading-tight">
              Lista de Compras & Wishlist
            </h3>
            <p className="text-[12px] text-[#86868B]">
              {mode === 'groceries'
                ? 'Supermercado com check-off rápido no telemóvel'
                : wishlistTotal > 0
                ? `Total desejado: ${formatEuro(wishlistTotal)} · cria um Mealheiro em 1 toque`
                : 'Guarda o que queres comprar com preço, link e atalho para Mealheiro'}
            </p>
          </div>
        </div>

        <div className="inline-flex surface-pill-bar p-1 rounded-2xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('groceries')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'groceries' ? 'surface-pill-active' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Compras</span>
            {groceries.filter((i) => !i.checked).length > 0 && (
              <span className="text-[10.5px] px-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.1] tabular-nums">
                {groceries.filter((i) => !i.checked).length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode('wishlist')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'wishlist' ? 'surface-pill-active' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Wishlist</span>
            {wishlist.filter((i) => !i.checked).length > 0 && (
              <span className="text-[10.5px] px-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.1] tabular-nums">
                {wishlist.filter((i) => !i.checked).length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Formulário rápido */}
      <form onSubmit={handleAdd} className="surface-panel p-3.5 rounded-2xl space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              mode === 'groceries'
                ? 'O que falta comprar? (ex: Leite, Ovos, Frango...)'
                : 'O que queres comprar? (ex: Monitor 27", Teclado Mecânico...)'
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl surface-input text-[14px]"
          />

          {mode === 'groceries' ? (
            <input
              type="text"
              maxLength={30}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Qtd (ex: 2 un)"
              className="sm:w-32 px-3 py-2.5 rounded-xl surface-input text-[13.5px]"
            />
          ) : (
            <input
              type="text"
              inputMode="decimal"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value.replace(/[^0-9.,]/g, ''))}
              placeholder="Preço (€)"
              className="sm:w-32 px-3 py-2.5 rounded-xl surface-input text-[13.5px] tabular-nums"
            />
          )}

          <button
            type="submit"
            disabled={adding || !title.trim()}
            className="h-[42px] px-4 rounded-xl surface-elevated hover:border-[#0071E3] text-[#1D1D1F] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 text-[#0071E3]" strokeWidth={2.5} />
            <span>Adicionar</span>
          </button>
        </div>

        {mode === 'wishlist' && (
          <input
            type="text"
            maxLength={500}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Link da loja (opcional — PCDiga, Amazon, Worten...)"
            className="w-full px-3.5 py-2 rounded-xl surface-input text-[13px]"
          />
        )}
      </form>

      {/* Lista */}
      {visible.length === 0 ? (
        <div className="surface-panel rounded-2xl py-8 text-center text-[13.5px] text-[#86868B]">
          {mode === 'groceries'
            ? 'Lista de compras vazia.'
            : 'Wishlist vazia — adiciona aqui os teus próximos objetivos!'}
        </div>
      ) : (
        <div className="space-y-2 animate-subtab" key={mode}>
          {visible.map((item) => (
            <div
              key={item.id}
              className="surface-tile rounded-2xl p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => handleToggle(item)}
                  aria-label="Marcar item"
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                    item.checked
                      ? 'bg-emerald-500 border-emerald-500 text-white animate-pop-check'
                      : 'border-[#86868B]/60 hover:border-[#0071E3]'
                  }`}
                >
                  {item.checked && <Check className="w-3 h-3" strokeWidth={3} />}
                </button>

                <div className="min-w-0">
                  <p
                    className={`text-[14px] font-medium truncate ${
                      item.checked ? 'line-through text-[#86868B]' : 'text-[#1D1D1F]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2 text-[11.5px] text-[#6E6E73]">
                    {item.quantity && <span>{item.quantity}</span>}
                    {item.estimatedPrice !== null && item.estimatedPrice > 0 && (
                      <span className="font-semibold text-[#1D1D1F] tabular-nums money-sensitive">
                        {formatEuro(item.estimatedPrice)}
                      </span>
                    )}
                    {getSafeExternalUrl(item.url) && (
                      <a
                        href={getSafeExternalUrl(item.url) ?? undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#0071E3] hover:underline"
                      >
                        <span>Ver loja</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {mode === 'wishlist' && !item.checked && (
                  <button
                    type="button"
                    onClick={() => handleCreateGoalFromWish(item)}
                    title="Criar um Mealheiro nas Finanças para este objetivo"
                    className="h-8 px-2.5 rounded-xl tint-indigo text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                  >
                    <PiggyBank className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Mealheiro</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  title="Remover"
                  className="w-7 h-7 rounded-lg hover:bg-red-500/15 text-[#86868B] hover:text-red-500 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {mode === 'groceries' && checkedGroceriesCount > 0 && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleClearCheckedGroceries}
                className="text-[12px] font-semibold text-[#6E6E73] hover:text-red-500 cursor-pointer"
              >
                Limpar {checkedGroceriesCount} comprados
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
