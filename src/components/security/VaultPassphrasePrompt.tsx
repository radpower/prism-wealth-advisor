import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface VaultPassphrasePromptProps {
  open: boolean;
  mode: 'encrypt' | 'decrypt';
  errorMessage?: string | null;
  onConfirm: (passphrase: string, rememberOnDevice: boolean) => void;
  onClose: () => void;
}

export function VaultPassphrasePrompt({
  open,
  mode,
  errorMessage,
  onConfirm,
  onClose,
}: VaultPassphrasePromptProps) {
  const [passphrase, setPassphrase] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.trim().length < 4) return;
    onConfirm(passphrase.trim(), remember);
    setPassphrase('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chave Secreta dos Comprovativos"
      subtitle={
        mode === 'encrypt'
          ? 'Encriptação ponta-a-ponta AES-256 antes de enviar para a nuvem'
          : 'Introduz a chave secreta da casa para desencriptar este comprovativo'
      }
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200/70 p-3.5 flex items-start gap-2.5 text-[12.5px] text-emerald-950 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Usa a <strong>mesma chave secreta</strong> nos teus dispositivos. Ela nunca é enviada para o
            Firebase — os ficheiros ficam encriptados localmente antes de serem guardados.
          </span>
        </div>

        <div>
          <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5 ml-1">
            Chave secreta da casa
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={show ? 'text' : 'password'}
              required
              minLength={4}
              autoFocus
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              className="w-full pl-10 pr-11 py-3 rounded-2xl bg-[#F5F5F7] focus:bg-white border border-transparent focus:border-[#0071E3] focus:outline-none text-[15px]"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
              aria-label={show ? 'Ocultar chave' : 'Mostrar chave'}
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] cursor-pointer">
          <span className="text-[13px] text-[#1D1D1F]">
            Lembrar chave neste dispositivo (apagada ao sair)
          </span>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="w-4 h-4 accent-[#0071E3] cursor-pointer"
          />
        </label>

        {errorMessage && (
          <p className="text-[13px] text-red-600 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2">
            {errorMessage}
          </p>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-2xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] text-[14px] font-medium cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={passphrase.trim().length < 4}
            className="flex-[1.4] h-11 rounded-2xl bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-45 text-white text-[14px] font-medium cursor-pointer"
          >
            Desbloquear cofre
          </button>
        </div>
      </form>
    </Modal>
  );
}
