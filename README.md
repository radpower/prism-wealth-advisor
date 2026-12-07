<div align="center">

<img src="./docs/hero-v2.svg" alt="Prism — 100% Free · Apple-Minimalist Wealth Advisor & Life Hub" width="100%" />

<br />

# Prism — Wealth Advisor

**100% Free, Apple-minimalist Personal Finance & Life Hub PWA — built for Portugal (€), bilingual EN / PT-PT.**  
**PWA minimalista estilo Apple, 100% grátis, feita para utilizadores em Portugal (€) — Finanças, Agenda, Rotina & Saúde em EN / PT-PT.**

<p>
  <a href="#-english"><strong>🇬🇧 Read in English</strong></a>
  &nbsp;·&nbsp;
  <a href="#-português-pt-pt"><strong>🇵🇹 Ler em Português (PT-PT)</strong></a>
  &nbsp;·&nbsp;
  <a href="./README.pt.md"><strong>📄 Versão só em PT-PT</strong></a>
</p>

[![100% Free](https://img.shields.io/badge/Price-100%25_FREE_(0€)-10B981?style=flat-square)](https://radpower.github.io/prism-wealth-advisor/)
[![Bilingual](https://img.shields.io/badge/Language-EN_(default)_%2F_PT--PT-38BDF8?style=flat-square)](https://radpower.github.io/prism-wealth-advisor/)
[![Lighthouse](https://img.shields.io/badge/Lighthouse-100%2F100%2F100-00C853?style=flat-square&logo=lighthouse&logoColor=white)](https://radpower.github.io/prism-wealth-advisor/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase Spark](https://img.shields.io/badge/Firebase-Spark_Free_Tier-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![E2EE](https://img.shields.io/badge/Receipts-AES--256--GCM_E2EE-0A84FF?style=flat-square)](./firestore.rules)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366F1?style=flat-square)](./LICENSE)

<br />

### 🚀 [Try Live Demo · Experimentar Demo ao Vivo (No Account Required) →](https://radpower.github.io/prism-wealth-advisor/)

<br />

<img src="./docs/live-preview.png" alt="Prism — Live Demo Dashboard (Wallet, My Day, Agenda & Routine)" width="100%" />

<br />

<img src="https://raw.githubusercontent.com/radpower/prism-wealth-advisor/assets/hero-showcase.png" alt="Prism — Desktop & iPhone Liquid Glass PWA Showcase (EN / PT-PT)" width="100%" />

<br />

<img src="https://raw.githubusercontent.com/radpower/prism-wealth-advisor/assets/finance-showcase.png" alt="Prism — Cashflow Forecast, Category Budgets, 6-Month Trends & Subscriptions Simulator (EN / PT-PT)" width="100%" />

<br />

<img src="https://raw.githubusercontent.com/radpower/prism-wealth-advisor/assets/hub-showcase.png" alt="Prism — Agenda, Tasks, Habits, Health, Siri Shortcuts & Automatic Monthly Backups (EN / PT-PT)" width="100%" />

<br />

<img src="./docs/architecture-animated.svg" alt="Prism — Zero-Cost Privacy Architecture (React 19 → AES-256-GCM E2EE → Firebase Spark)" width="100%" />

</div>

---

## 🇬🇧 English

### Why Prism?

Instead of juggling 5 different apps or paying recurring monthly subscriptions, **Prism** refracts your daily life into five calm, focused workspaces — **Finance**, **Investments**, **Agenda**, **Routine**, and **Health & Notes** — tailored for **Portugal** (**EUR €**, Portuguese banks, MB WAY, Portuguese IRS organizer) with **English default + instant Portuguese (PT-PT) language switcher** in Settings. Runs **100% free forever** on your own Firebase Spark free tier (**€0/month**).

### ✨ Key Features

#### 💳 Personal Finance & Intelligence
- **Wallet & Bank Cards:** Track multiple bank accounts + physical cash, drag-and-drop card ordering, internal transfers, and atomic balance deduction.
- **Bills & Subscriptions:** Automatic **official brand logo detection**, native **Direct Debit** tracking, variable bills with historical trend charts, **AES-256-GCM E2EE** receipt vault, and a non-monthly reserve fund calculator.
- **1-Tap Quick Expenses:** Customizable daily shortcuts (`Uber`, `Continente`, `Galp`, `Bolt`, `Lidl`, etc.) with monthly spending caps and automatic brand icons.
- **Smart Bank CSV Importer:** Drag & drop `.csv` statements from **Revolut, Novo Banco, CGD, Santander, Millennium, and ActivoBank** with auto-categorization, brand matching, and duplicate detection.
- **Cashflow Forecast & Analytics:** 30-day projected end-of-month balance curve, **monthly budgets per category**, **6-month trends & variable-bill anomaly/duplicate detector**, **Subscriptions Radar with 1-tap annual savings simulator**, **A4 Monthly PDF Report**, Savings Goals, Splits / MB WAY tracker, Monthly Wrapped, *"Can I Buy It?"* simulator, Annual Overview, and Portuguese IRS tax deduction organizer.

#### 📈 Investments & TradingView Terminal
- **Live Multi-API Market Engine:** Zero-config real-time Crypto quotes (**Binance Public REST** + **CoinGecko** fallback), official **ECB USD→EUR** exchange rates (**Frankfurter API**), live **Fear & Greed Index**, plus optional free API keys (**Finnhub**, **Twelve Data**, **Alpha Vantage**) stored strictly locally in your browser with built-in latency testing.
- **Interactive TradingView Dashboard:** Live dynamic **Ticker Tape**, full **Advanced Chart** (candlesticks, indicators, timeframes `15m–1W`, custom symbol search & watchlist), **Technical Analysis Buy/Sell Gauge**, **Symbol Info**, and **Global Markets Overview** — automatically synced with Prism's Light / OLED Dark theme and EN / PT-PT language.
- **Portfolio & Net Worth Cockpit:** Track ETFs (`VWCE`, `SXR8`, `IWDA`), stocks (`NVDA`, `AAPL`, `EDP`), crypto, and commodities across brokers (**XTB, Trading 212, DEGIRO, Interactive Brokers, Binance, Revolut**) with live EUR P&L, 24h delta, asset/broker allocation, and **Total Net Worth** (Portfolio + Bank Accounts).

#### 🗓️ All-in-One Life Hub
- **Agenda & Academic Radar:** Unified calendar (month / week / next 14 days) synced with bills and document expirations, university exam/assignment tracker, and `.ics` calendar export.
- **Routine & Habits:** Bucketed tasks (*Today / This Week / Later*) with subtasks, Groceries & Wishlist linked to Savings Goals, and habit streaks with a 70-day heatmap.
- **Health, Vault & Notes:** Daily medication tracker, medical history linked to expenses, document/warranty expiry vault, and searchable notes & links via `Ctrl+K` Command Palette.

#### 🔐 Privacy, Siri & Security (100% Yours)
- **Immersive Siri & Apple Shortcuts:** Native deep links (`?siri=expense`, `?siri=cash`, `?siri=task`, `?siri=summary&speak=1`) with Apple Pay-style confirmation overlay, Undo action, and spoken daily briefing.
- **1-Click Privacy Mode (👁️):** Instantly blurs every monetary figure across cards, charts, modals, and tooltips — persisted cleanly before first paint.
- **Automatic Monthly Backups:** Saves 1 complete JSON v3 snapshot per month locally in IndexedDB (12-month history) with 1-click export and restore.
- **Audited Security & Lighthouse 100/100/100:** Strict Firestore Security Rules (`email_verified`, schema/type/range validation, optional single-UID lock), AES-256-GCM receipt encryption (PBKDF2 210k), device PIN lock, OWASP CSV/PDF/URL hardening, and **100/100** Lighthouse scores in **Accessibility, Best Practices, and SEO**.

### ⚡ Try Locally in 30 Seconds (Demo Mode — No Firebase Needed)

```bash
git clone https://github.com/radpower/prism-wealth-advisor.git
cd prism-wealth-advisor
npm install
npm run dev
```

Open `http://localhost:5173/?demo=1` (or click **✨ Try Demo Mode** on the login screen) to explore everything immediately with fictional in-memory data.

### 🛠️ Self-Host on Firebase Spark (€0 Forever)

1. Create a free project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Email/Password** and **Cloud Firestore** (production mode, recommended region: `eur3`).
3. Register a Web App in Project Settings and run the interactive setup wizard (paste your `firebaseConfig` block directly!):
   ```bash
   npm run setup
   ```
   *(Automatically creates `.env`, `.firebaserc`, optional `VITE_ALLOW_SIGNUP=1` for your first account, and optional single-UID lock in `firestore.rules`.)*
4. Deploy Security Rules and Hosting:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules
   npm run build
   npx firebase-tools deploy --only hosting
   ```
5. Sign in and complete the **3-step First-Run Onboarding Wizard** (Language, your Name, Portuguese Banks & Wallet, optional Monthly Income) — then set `VITE_ALLOW_SIGNUP=0` in `.env` and redeploy so your instance stays 100% private.

> **Security Tip:** To lock your Firestore database exclusively to your own account (or family), add your Firebase UID(s) to `allowedFamilyUids()` in [`firestore.rules`](./firestore.rules) and redeploy rules.

---

## 🇵🇹 Português (PT-PT)

### Porquê o Prism?

Em vez de espalhar contas fixas, gastos do dia a dia, investimentos, calendário, tarefas, hábitos e documentos por 5 apps diferentes — ou pagar subscrições mensais — o **Prism** organiza a tua vida em 5 espaços calmos e integrados (**Finanças**, **Investimentos**, **Agenda**, **Rotina** e **Saúde & Notas**), feito a pensar em **Portugal (€, bancos PT, MB WAY, IRS)**, com interface **Inglês (predefinido) + Português PT-PT** nas Definições e **100% grátis para sempre** no plano Spark do Firebase (**0 €/mês**).

### ✨ Funcionalidades Principais

#### 💳 Finanças Pessoais & Inteligência
- **Cartões & Carteira:** acompanhamento de contas bancárias + dinheiro físico, ordenação por *drag-and-drop*, transferências internas e dedução atómica de saldos.
- **Contas Fixas & Subscrições:** deteção automática de **logótipos oficiais**, suporte nativo a **Débito Direto** (`Debitada a ...`), contas variáveis com histórico, comprovativos encriptados ponta-a-ponta (**AES-256-GCM**) e Fundo de Manobra para despesas anuais.
- **Gastos Rápidos de 1 Toque:** atalhos personalizáveis com limites mensais e logótipos automáticos (`Uber`, `Continente`, `Galp`, `Bolt`, `Lidl`, `Pingo Doce`, etc.).
- **Importador Inteligente de Extratos `.csv`:** arrasta o extrato do **Revolut, Novo Banco, CGD, Santander, Millennium ou ActivoBank** com deteção automática de marcas, categoria sugerida e anti-duplicados.
- **Previsão de Saldo & Relatórios:** curva de projeção de saldo até ao fim do mês, **orçamentos mensais por categoria**, **tendência de 6 meses + detetor de subidas/duplicados**, **Radar de Subscrições com simulador de corte anual**, **Relatório Mensal A4 em PDF**, Mealheiros, Acertos / MB WAY, Wrapped do Mês, simulador *"Posso Comprar?"*, Vista Anual e organizador de IRS.

#### 📈 Investimentos & Terminal TradingView
- **Motor Multi-API ao Vivo:** cotações cripto em tempo real sem chave (**Binance Public REST** + fallback **CoinGecko**), taxa oficial **BCE USD→EUR** (**Frankfurter API**), **Fear & Greed Index** e conectores opcionais grátis (**Finnhub**, **Twelve Data**, **Alpha Vantage**) com chaves guardadas localmente e teste de latência integrado.
- **Dashboard Interativo TradingView:** **Ticker Tape** ao vivo, **Gráfico Avançado** (velas, indicadores, timeframes `15m–1W`, pesquisa livre e Watchlist), **Análise Técnica (Compra/Venda)**, **Symbol Info** e **Mercados Globais** — sincronizados com o tema Claro/Escuro OLED e idioma EN/PT-PT.
- **Carteira & Património Total:** acompanha ETFs (`VWCE`, `SXR8`, `IWDA`), ações (`NVDA`, `AAPL`, `EDP`), cripto e ouro por corretora (**XTB, Trading 212, DEGIRO, Interactive Brokers, Binance, Revolut**) com P&L em EUR, variação 24h, alocação e **Património Total** (Carteira + Bancos).

#### 🗓️ Centro Pessoal Integrado
- **Agenda & Avaliações:** calendário unificado (mês / semana / 14 dias) sincronizado com contas e validades de documentos, radar de avaliações académicas e exportação `.ics` para iPhone / Google Calendar.
- **Rotina:** tarefas (*Hoje / Esta Semana / Mais Tarde*) com subtarefas, lista de compras & wishlist ligada aos mealheiros e hábitos com streaks + heatmap de 70 dias.
- **Saúde, Cofre & Notas:** controlo diário de medicação, historial médico ligado às finanças, cofre de documentos/garantias com alertas de validade e notas/links pesquisáveis com `Ctrl+K`.

#### 🔐 Privacidade, Siri & Segurança Auditada
- **Siri & Atalhos do iPhone (`Apple Shortcuts`):** deep links nativos (`?siri=expense`, `?siri=cash`, `?siri=task`, `?siri=summary&speak=1`), confirmação visual estilo Apple Pay com botão *Desfazer* e leitura do briefing diário em voz alta (PT-PT).
- **Modo Privacidade de 1 Clique (👁️):** desfoca instantaneamente todos os valores em € em todos os cartões, gráficos, modais e tooltips.
- **Backups Automáticos Mensais:** guarda 1 snapshot JSON v3 completo por mês no dispositivo (IndexedDB, histórico até 12 meses), com exportação e restauro em 1 clique.
- **Qualidade & Segurança Auditadas:** regras Firestore rigorosas (validação de tipos, limites, `email_verified` e bloqueio opcional por UID), encriptação E2EE AES-256-GCM, bloqueio por PIN de 4 dígitos, proteção OWASP contra CSV/PDF/URL injection e **100/100 no Google Lighthouse** em Acessibilidade, Boas Práticas e SEO.

### ⚡ Experimentar Localmente em 30 Segundos (Modo Demo — sem Firebase)

```bash
git clone https://github.com/radpower/prism-wealth-advisor.git
cd prism-wealth-advisor
npm install
npm run dev
```

Abre `http://localhost:5173/?demo=1` e explora tudo imediatamente com dados 100% fictícios em memória.

### 🛠️ Instalar no Teu Próprio Firebase (Plano Spark — 0 €/mês)

1. Cria um projeto gratuito na [Consola Firebase](https://console.firebase.google.com/).
2. Ativa **Authentication → Email/Password** e **Cloud Firestore** em modo produção (região recomendada: `eur3`).
3. Regista uma Web App nas Definições do Projeto e corre o assistente interativo no terminal (basta colar o bloco `firebaseConfig`):
   ```bash
   npm run setup
   ```
   *(Gera automaticamente o `.env`, `.firebaserc`, opção `VITE_ALLOW_SIGNUP=1` para criar a 1.ª conta e bloqueio opcional do UID nas `firestore.rules`.)*
4. Publica as regras de segurança e a app:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules
   npm run build
   npx firebase-tools deploy --only hosting
   ```
5. Ao entrar pela 1.ª vez, o **Wizard de Onboarding em 3 passos** configura o teu idioma, nome, bancos portugueses e rendimento mensal — depois desliga `VITE_ALLOW_SIGNUP=0` no `.env` e volta a fazer deploy para manter a instância 100% privada.

> **Dica de segurança:** para trancar a base de dados exclusivamente à tua conta (ou família), adiciona o teu `UID` na função `allowedFamilyUids()` em [`firestore.rules`](./firestore.rules) e volta a fazer deploy das regras.

---

## 🧱 Tech Stack · Stack Tecnológica

- **Frontend:** React 19 · TypeScript 5.8 · Vite 6 · Tailwind CSS v4 · Lucide Icons
- **Backend & Realtime:** Firebase Auth (Email/Password) · Cloud Firestore (`onSnapshot`)
- **PWA, Offline & Crypto:** `vite-plugin-pwa` · IndexedDB (automatic monthly backups) · Web Crypto API (`AES-256-GCM` + `PBKDF2`)

---

## 🔒 Privacy & License · Privacidade & Licença

- Zero credentials, UIDs, or personal data are committed to this repository (`.env` and `.firebaserc` are gitignored).
- Este repositório é 100% limpo e isento de credenciais ou dados pessoais.
- Released under the **MIT License** — see [LICENSE](./LICENSE).
