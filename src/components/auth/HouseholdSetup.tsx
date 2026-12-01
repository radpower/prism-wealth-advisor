import React, { useState } from 'react';
import { Home, LogOut, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function HouseholdSetup() {
  const { user, repo, logout, showToast } = useApp();
  const [name, setName] = useState('Radar Pessoal');
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await repo.createHousehold(name, user);
      showToast('Espaço pessoal criado com sucesso!');
    } catch (err) {
      console.error(err);
      showToast('Não foi possível criar o espaço. Verifica as Firestore Rules.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-4 animate-slide-up">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto rounded-2xl tint-blue flex items-center justify-center mb-3">
            <Home className="w-7 h-7" />
          </div>
          <h1 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
            Olá, {user.displayName}
          </h1>
          <p className="text-[14px] text-[#6E6E73] mt-1">
            Configura o teu espaço pessoal para gerir finanças, agenda, rotina e saúde.
          </p>
        </div>

        <form onSubmit={handleCreate} className="apple-card rounded-[24px] p-6 space-y-4">
          <h2 className="font-display text-[16px] font-bold text-[#1D1D1F]">
            Criar espaço pessoal
          </h2>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
              Nome do espaço
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Radar Pessoal"
              className="w-full px-4 py-3 rounded-2xl surface-input text-[15px]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-50 text-white font-semibold text-[15px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{busy ? 'A criar...' : 'Começar'}</span>
          </button>
        </form>

        <button
          type="button"
          onClick={logout}
          className="w-full py-2.5 text-[13px] text-[#6E6E73] hover:text-[#1D1D1F] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Terminar sessão ({user.email})</span>
        </button>
      </div>
    </div>
  );
}
