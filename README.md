<div align="center">

# Radar Pessoal

**PWA minimalista estilo Apple para Finanças Pessoais, Agenda, Rotina, Saúde & Notas em tempo real.**  
Desenhada em Português de Portugal (PT-PT, €) e 100% compatível com o **plano gratuito (Spark) do Firebase**.

[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase Spark](https://img.shields.io/badge/Firebase-Spark_Gratuito-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-iOS_%26_Desktop-0A84FF?style=flat-square)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-10B981?style=flat-square)](./LICENSE)

<br />

### 🚀 [Experimentar Demo ao Vivo (sem criar conta) →](https://radpower.github.io/radar-pessoal/)

<br />

<img src="./docs/screenshots/hero-showcase.png" alt="Radar Pessoal — Desktop e Mobile em Modo Escuro OLED" width="100%" />

</div>

---

## ✨ Porquê o Radar Pessoal?

Em vez de espalhar contas fixas, gastos do dia a dia, calendário, tarefas, hábitos e documentos por 5 apps diferentes (ou pagar subscrições mensais), o **Radar Pessoal** junta tudo numa única PWA rápida, privada e com **custo 0 €** no teu próprio Firebase.

<p align="center">
  <img src="./docs/screenshots/finance-showcase.png" alt="Gastos Rápidos com Logos Automáticos, Débito Direto e Extrato estilo Revolut" width="100%" />
</p>

<p align="center">
  <img src="./docs/screenshots/hub-showcase.png" alt="Agenda, Radar de Avaliações da Universidade, Tarefas, Compras e Hábitos" width="100%" />
</p>

---

## 🚀 Funcionalidades Principais

### 💳 Finanças Pessoais
- **Cartões & Carteira:** acompanhamento de saldos (bancos + dinheiro físico), drag-and-drop para reordenar, transferências internas e dedução automática.
- **Contas Fixas & Subscrições:** deteção automática de **logótipos oficiais de marcas**, suporte nativo a **Débito Direto** (`Debitada a ...`), contas variáveis, histórico de evolução de valores, comprovativos encriptados ponta-a-ponta (**AES-256-GCM**) e fundo de reserva para despesas anuais.
- **Gastos Rápidos de 1 Toque:** atalhos personalizáveis com limites mensais, logos automáticos (`Uber`, `Continente`, `Galp`, `Bolt`, `Lidl`, etc.) e compras avulsas.
- **Extrato, Análises & Relatórios:** extrato unificado estilo Revolut com calendário heatmap (*dias a 0 €*), **importador inteligente de extratos `.csv`** (Revolut, Novo Banco, Caixa Geral, Santander, Millennium, ActivoBank) com deteção de marcas e anti-duplicados, **Previsão de Saldo (fluxo de caixa)**, **Tendência de 6 meses + Detetor de anomalias/subidas**, **Radar de Subscrições com simulador de corte anual**, **orçamentos mensais por categoria**, **Relatório Mensal A4 em PDF**, Mealheiros, Acertos/MB WAY, Wrapped do Mês, simulador *"Posso Comprar?"*, Vista Anual e organizador de IRS.

### 🗓️ Centro Pessoal Integrado
- **Agenda & Avaliações:** calendário unificado (mês / semana / próximos 14 dias) sincronizado com contas e validades de documentos, radar de avaliações académicas e exportação `.ics` para o Calendário do iPhone / Google Calendar.
- **Rotina:** tarefas (*Hoje / Esta Semana / Mais Tarde*) com subtarefas, lista de compras & wishlist ligada aos mealheiros, e hábitos com streaks + heatmap de 70 dias.
- **Saúde & Notas:** controlo diário de medicação ativa, historial médico ligado às finanças, cofre de documentos/garantias com alertas de validade e notas/links pesquisáveis com `Ctrl+K`.

### 🔐 Privacidade, Conforto & Backups
- **Siri & Atalhos do iPhone (`Apple Shortcuts`):** suporte nativo a deep links (`/?siri=expense&name=Uber&amount=8.50&auto=1`, `/?siri=task`, `/?siri=cash`, `/?siri=summary&speak=1`), confirmação visual estilo Apple Pay com botão *Desfazer* e leitura do resumo do dia em voz alta (PT-PT).
- **Backups Automáticos Mensais:** guarda automaticamente 1 snapshot completo por mês no dispositivo (IndexedDB, histórico até 12 meses), com opção de download automático `.json` e restauro em 1 clique.
- **Modo Escuro OLED & Modo Claro** + **Modo Privacidade (👁️)** para desfocar todos os valores num clique.
- **Bloqueio por PIN (4 dígitos)** por dispositivo + **Cofre AES-256** para comprovativos.
- **Modo Demonstração Integrado:** experimenta a app imediatamente com dados 100% fictícios, sem precisares de configurar o Firebase primeiro.

---

## 🧪 Experimentar em 30 Segundos (Modo Demo — sem Firebase)

Podes correr a app localmente e testar todas as funcionalidades com dados fictícios sem criar conta:

```bash
git clone https://github.com/radpower/radar-pessoal.git
cd radar-pessoal
npm install
npm run dev
```

Abre `http://localhost:5173` e clica em **✨ Experimentar Modo Demo (sem conta)** (ou abre diretamente `http://localhost:5173/?demo=1`).

---

## 🛠️ Instalar no Teu Próprio Firebase (Plano Spark — 0 €)

### 1. Criar projeto no Firebase
1. Acede à [Consola Firebase](https://console.firebase.google.com/) e cria um novo projeto.
2. Ativa **Authentication** → método **Email/Password**.
3. Ativa **Cloud Firestore** em modo de produção (região recomendada: `eur3` — Europa).
4. Em **Definições do Projeto → As suas apps → Web**, cria uma Web App e copia as credenciais.

### 2. Configurar variáveis de ambiente

```bash
cp .env.example .env
cp .firebaserc.example .firebaserc
```

Preenche as 6 chaves `VITE_FIREBASE_*` no `.env` e substitui `your-firebase-project-id` no `.firebaserc`.

### 3. Publicar regras de segurança do Firestore

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```

> **Dica de segurança (trancar a 1 conta ou família):** em [firestore.rules](./firestore.rules), cada utilizador só consegue aceder ao seu próprio espaço (`memberUids`). Se quiseres restringir o acesso exclusivamente ao teu `UID`, adiciona-o na função `allowedFamilyUids()` em `firestore.rules` e faz deploy novamente.

### 4. Build e Deploy para Firebase Hosting

```bash
npm run build
npx firebase-tools deploy --only hosting
```

---

## 🧱 Stack Tecnológica

- **Frontend:** React 19 · TypeScript · Vite 6 · Tailwind CSS v4 · Lucide Icons
- **Backend & Tempo Real:** Firebase Auth (Email/Password) · Cloud Firestore (`onSnapshot`)
- **PWA & Offline:** `vite-plugin-pwa` · IndexedDB (backups mensais) · Web Crypto API (AES-256-GCM)

---

## 🔒 Privacidade & Licença

- Este repositório não inclui credenciais, UIDs nem dados pessoais (`.env` e `.firebaserc` estão no `.gitignore`).
- Distribuído sob licença **MIT** — consulta [LICENSE](./LICENSE).
