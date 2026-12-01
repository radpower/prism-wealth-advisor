import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Mic,
  Play,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEuro } from '../../lib/format';
import { dispatchSiriTestAction, getAppBaseUrl } from '../../lib/siriShortcuts';
import { Modal } from '../ui/Modal';

interface SiriShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SiriShortcutsModal({ open, onClose }: SiriShortcutsModalProps) {
  const { bankAccounts, quickTemplates, showToast } = useApp();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Construtor de Atalho 1-Toque personalizado (Botão de Ação / Toque Traseiro)
  const [customName, setCustomName] = useState(() => quickTemplates[0]?.name || 'Café');
  const [customAmount, setCustomAmount] = useState(() =>
    quickTemplates[0]?.defaultAmount ? String(quickTemplates[0].defaultAmount) : '1.20'
  );
  const [customCard, setCustomCard] = useState(() => bankAccounts[0]?.name || '');
  const [autoSave, setAutoSave] = useState(true);

  const baseUrl = useMemo(() => getAppBaseUrl(), []);

  const customOneTapUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('siri', 'expense');
    params.set('name', customName.trim() || 'Café');
    if (customAmount.trim()) params.set('amount', customAmount.trim().replace(',', '.'));
    if (customCard) params.set('card', customCard);
    if (autoSave) params.set('auto', '1');
    return `${baseUrl}?${params.toString()}`;
  }, [baseUrl, customName, customAmount, customCard, autoSave]);

  const recipes = useMemo(
    () => [
      {
        id: 'voice-expense',
        badge: 'Voz Siri',
        title: '"Hey Siri, registar gasto"',
        description:
          'Na app Atalhos, usa 2 ações "Pedir entrada" (Onde + Valor) e abre este URL substituindo os campos pelas variáveis.',
        url: `${baseUrl}?siri=expense&name=Uber&amount=8.50&card=${encodeURIComponent(
          bankAccounts[0]?.name || 'Revolut'
        )}&auto=1`,
        testAction: () => {
          onClose();
          dispatchSiriTestAction({
            kind: 'expense',
            name: 'Café',
            amount: 1.2,
            card: bankAccounts[0]?.name || '',
            auto: true,
            note: 'Teste Siri (podes clicar em Desfazer)',
          });
        },
      },
      {
        id: 'voice-task',
        badge: 'Rotina',
        title: '"Hey Siri, nova tarefa no Radar"',
        description:
          'Dita uma tarefa por voz e cai diretamente em Rotina → Hoje com confirmação instantânea.',
        url: `${baseUrl}?siri=task&title=Rever+apontamentos&bucket=today`,
        testAction: () => {
          onClose();
          dispatchSiriTestAction({
            kind: 'task',
            title: 'Testar atalho da Siri',
            bucket: 'today',
            tag: 'Pessoal',
          });
        },
      },
      {
        id: 'voice-summary',
        badge: 'Voz PT-PT',
        title: '"Hey Siri, resumo do meu Radar"',
        description:
          'Abre o cartão imersivo de resumo (saldo, contas pendentes, tarefas e próxima avaliação) e lê em voz alta em PT-PT.',
        url: `${baseUrl}?siri=summary&speak=1`,
        testAction: () => {
          onClose();
          dispatchSiriTestAction({ kind: 'summary', speak: true });
        },
      },
      {
        id: 'cash-20',
        badge: 'Carteira',
        title: '"Hey Siri, adicionar 20 € à carteira"',
        description: 'Soma logo +20 € na tua Carteira física com confirmação visual e botão Desfazer.',
        url: `${baseUrl}?siri=cash&delta=20`,
        testAction: () => {
          onClose();
          dispatchSiriTestAction({ kind: 'cash', delta: 20, note: 'Teste Siri' });
        },
      },
    ],
    [baseUrl, bankAccounts, onClose]
  );

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      showToast('URL do Atalho copiado! Cola na ação "Abrir URL" da app Atalhos.');
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      showToast('Não foi possível copiar o link.', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Siri & Atalhos do iPhone"
      subtitle="Controla o Radar por voz, Botão de Ação ou Toque Traseiro do iPhone"
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-5">
        {/* Banner Iridescente Siri */}
        <div
          className="rounded-2xl p-[1.5px]"
          style={{
            background:
              'linear-gradient(135deg, rgba(56,189,248,0.7) 0%, rgba(168,85,247,0.7) 50%, rgba(52,211,153,0.7) 100%)',
          }}
        >
          <div className="rounded-[14.5px] bg-[#10121A] text-white p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-purple-500 to-emerald-400 flex items-center justify-center shrink-0 shadow-lg">
              <Mic className="w-5 h-5 text-white" />
            </div>
            <div className="space-y-1 text-[12.5px] leading-relaxed">
              <p className="font-semibold text-[14px]">Experiência imersiva no iOS (0 €)</p>
              <p className="text-white/75">
                Liga o Radar Pessoal à app <strong>Atalhos (Shortcuts)</strong> do iPhone. Ao dizer{' '}
                <strong>"Hey Siri, registar gasto"</strong> ou fazer <strong>duplo toque atrás do iPhone</strong>,
                o Radar regista logo o gasto com confirmação estilo Apple Pay e leitura por voz PT-PT.
              </p>
            </div>
          </div>
        </div>

        {/* Construtor de Atalho 1-Toque Personalizado */}
        <section className="rounded-2xl surface-tile p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h3 className="text-[14px] font-semibold text-[#1D1D1F]">
              Gerador de Atalho Personalizado (1 Toque)
            </h3>
          </div>

          {quickTemplates.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {quickTemplates.slice(0, 6).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setCustomName(tpl.name);
                    setCustomAmount(tpl.defaultAmount > 0 ? String(tpl.defaultAmount) : '');
                    const acc = bankAccounts.find((a) => a.id === tpl.accountId);
                    if (acc) setCustomCard(acc.name);
                  }}
                  className="px-2.5 py-1 rounded-full surface-elevated text-[11.5px] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  {tpl.name}
                  {tpl.defaultAmount > 0 && (
                    <>
                      {' · '}
                      <span className="money-sensitive inline-block">
                        {formatEuro(tpl.defaultAmount)}
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Nome (ex: Uber, Café)"
              className="px-3 py-2 rounded-xl surface-input text-[13px]"
            />
            <input
              type="text"
              inputMode="decimal"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder="Valor € (vazio = pergunta)"
              className="px-3 py-2 rounded-xl surface-input text-[13px] tabular-nums"
            />
            <select
              value={customCard}
              onChange={(e) => setCustomCard(e.target.value)}
              className="px-3 py-2 rounded-xl surface-input text-[13px]"
            >
              <option value="">Sem cartão</option>
              {bankAccounts.map((a) => (
                <option key={a.id} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between gap-2 text-[12px] text-[#6E6E73] cursor-pointer">
            <span>Registar automaticamente ao abrir (com confirmação Siri + botão Desfazer)</span>
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(e) => setAutoSave(e.target.checked)}
              className="w-4 h-4 accent-[#0071E3] cursor-pointer"
            />
          </label>

          <div className="rounded-xl surface-elevated px-3 py-2 flex items-center justify-between gap-2">
            <code className="text-[11px] text-[#6E6E73] truncate flex-1">{customOneTapUrl}</code>
            <button
              type="button"
              onClick={() => void handleCopy('custom', customOneTapUrl)}
              className="shrink-0 h-8 px-3 rounded-lg bg-[#0071E3] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedId === 'custom' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId === 'custom' ? 'Copiado' : 'Copiar URL'}</span>
            </button>
          </div>
        </section>

        {/* 4 Receitas Prontas com Botão "Testar agora" */}
        <section className="space-y-2.5">
          <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#86868B] px-1 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>Receitas prontas (clica em Testar para ver o efeito Siri)</span>
          </p>

          <div className="space-y-2">
            {recipes.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl surface-tile p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full tint-blue">
                        {r.badge}
                      </span>
                      <p className="text-[13.5px] font-semibold text-[#1D1D1F]">{r.title}</p>
                    </div>
                    <p className="text-[12px] text-[#6E6E73] mt-1">{r.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy(r.id, r.url)}
                    className="h-8 px-3 rounded-xl surface-elevated text-[12px] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === r.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#0071E3]" />
                    )}
                    <span>{copiedId === r.id ? 'Copiado!' : 'Copiar URL'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={r.testAction}
                    className="h-8 px-3 rounded-xl tint-indigo text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Testar agora</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Mini Guia iPhone (4 passos) */}
        <section className="rounded-2xl surface-tile p-4 space-y-2">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1D1D1F]">
            <Smartphone className="w-4 h-4 text-[#0071E3]" />
            <span>Como ativar na Siri ou Toque Traseiro (1 minuto)</span>
          </div>
          <ol className="text-[12px] text-[#6E6E73] space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              Abre a app <strong>Atalhos (Shortcuts)</strong> no iPhone e toca em <strong>+</strong>.
            </li>
            <li>
              <em>(Opcional para voz)</em> Adiciona <strong>"Pedir entrada"</strong> para o Nome e outra para o Valor.
            </li>
            <li>
              Adiciona a ação <strong>"Abrir URLs"</strong> (do Safari) e cola o link copiado acima.
            </li>
            <li>
              Dá ao atalho o nome que quiseres dizer à Siri (ex: <strong>"Registar gasto"</strong>) — ou liga-o em{' '}
              <strong>Definições → Acessibilidade → Toque → Toque Traseiro</strong>!
            </li>
          </ol>
        </section>
      </div>
    </Modal>
  );
}
