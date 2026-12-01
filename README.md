# Radar Pessoal

Aplicação web progressiva (PWA) minimalista estilo Apple para gerir **Finanças Pessoais**, **Agenda & Avaliações**, **Rotina** e **Saúde & Notas** num único painel sincronizado em tempo real — desenhada para Português de Portugal (PT-PT, €) e 100% compatível com o **plano gratuito (Spark) do Firebase**.

## Funcionalidades Principais

- **Finanças:**
  - **Cartões & Carteira:** acompanhamento de saldos de contas bancárias + dinheiro físico, com arrastar para reordenar e dedução automática.
  - **Contas Fixas & Subscrições:** deteção automática de logótipos de marcas, suporte a **Débito Direto**, contas variáveis, histórico de evolução de valores, comprovativos encriptados ponta-a-ponta (AES-256) e fundo de reserva para despesas anuais.
  - **Gastos Rápidos de 1 Toque:** atalhos personalizáveis com limites mensais, logos automáticos e compras avulsas.
  - **Extrato & Análises:** extrato unificado estilo Revolut com calendário heatmap (*dias a 0 €*), gráficos *Onde Gasto*, Mealheiros, Acertos/MB WAY, Wrapped do Mês, simulador *"Posso Comprar?"*, Vista Anual e organizador de IRS.
- **Agenda:** calendário unificado (mês/semana/14 dias) sincronizado com contas e validades de documentos, exportação `.ics` (iOS/Google Calendar) e radar de avaliações/exames.
- **Rotina:** tarefas (*Hoje / Esta Semana / Mais Tarde*) com subtarefas e drag-and-drop, lista de compras & wishlist ligada aos mealheiros, e hábitos com streaks + heatmap de 70 dias.
- **Saúde & Notas:** registo diário de medicação ativa, historial médico ligado às finanças, cofre de documentos/garantias com alertas de validade e notas/links rápidos pesquisáveis com `Ctrl+K`.
- **Segurança & Conforto:** Modo Escuro OLED e Claro, Modo Privacidade (ocultar valores com 1 toque), bloqueio opcional por PIN local, backup/restauro completo em JSON e funcionamento offline via PWA.

## Stack Tecnológica

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons
- **Backend & Tempo Real:** Firebase Authentication (Email/Password) + Cloud Firestore (`onSnapshot`)
- **PWA:** `vite-plugin-pwa` (instalável em iOS, Android, Windows e macOS)

## Como Instalar e Usar no Teu Próprio Firebase (Gratuito)

### 1. Clonar e instalar dependências

```bash
git clone https://github.com/radpower/radar-pessoal.git
cd radar-pessoal
npm install
```

### 2. Criar um projeto no Firebase (Plano Spark — 0 €)

1. Acede à [Consola Firebase](https://console.firebase.google.com/) e cria um novo projeto.
2. Ativa **Authentication** → método **Email/Password**.
3. Ativa **Cloud Firestore** (modo de produção, região recomendada: `eur3` na Europa).
4. Em **Definições do Projeto → As suas apps → Web**, cria uma Web App e copia as credenciais.

### 3. Configurar variáveis de ambiente

Copia os ficheiros de exemplo e preenche com os dados do teu projeto Firebase:

```bash
cp .env.example .env
cp .firebaserc.example .firebaserc
```

Preenche as 6 chaves `VITE_FIREBASE_*` no `.env` e substitui `your-firebase-project-id` no `.firebaserc`.

### 4. Publicar as regras de segurança do Firestore

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```

> **Dica de segurança (uso individual ou familiar):** em `firestore.rules`, cada utilizador só consegue aceder ao seu próprio espaço (`memberUids`). Se quiseres trancar a base de dados exclusivamente à tua conta (ou à tua família), basta adicionares o(s) teu(s) `UID` na função `allowedFamilyUids()` em `firestore.rules` e voltares a fazer deploy das regras.

### 5. Correr localmente ou publicar em produção

```bash
# Desenvolvimento local
npm run dev

# Build de produção + Deploy para Firebase Hosting
npm run build
npx firebase-tools deploy --only hosting
```

## Privacidade

- Este repositório não contém quaisquer credenciais, UIDs ou dados pessoais.
- Os ficheiros `.env` e `.firebaserc` estão ignorados no `.gitignore`.
- Os comprovativos anexados podem ser encriptados localmente no navegador (AES-256-GCM) antes de serem guardados no Firestore.

## Licença

MIT — consulta o ficheiro [LICENSE](./LICENSE).
