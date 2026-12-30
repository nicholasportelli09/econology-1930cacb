# Econology — Economics, finance and financial literacy

Econology is a web platform for students and young adults who want to understand money and markets, not just memorize financial terms. It combines adaptive lessons, an AI tutor, real market context and interactive simulations in one learning experience.

Founded and developed by [Nicholas Portelli](https://nicholasportelli.is-a.dev/).

**[Explore Econology](https://econology.app/)** · **[Play the weekly money challenge (no account required)](https://econology.app/challenge)**

![Econology's public landing page, featuring daily lessons, a watchlist and Ask Ekon](docs/screenshots/econology-home.jpg)

*The live landing page, captured on 30 December 2026. The watchlist and tutor cards are illustrative examples.*

**Contents:** [Why Econology](#why-econology) · [Product](#product) · [Adaptive learning](#adaptive-learning) · [The weekly money challenge](#the-weekly-money-challenge) · [Architecture](#architecture) · [Running locally](#running-locally) · [Credits and limits](#credits-and-limits)

## Why Econology

Economics and personal finance are often taught separately: theory in a classroom, market news in another tab, and budgeting on a spreadsheet. Econology brings them together so that learners can build a foundation and see how the ideas apply in practice.

The aim is not to tell users what to buy or how to invest. It is to help them understand concepts such as interest rates, inflation, risk, budgeting and compounding, and give them a way to test their understanding.

## Product

| Feature | What it does |
| --- | --- |
| **Adaptive learning** | A placement diagnostic identifies knowledge gaps and recommends lessons from a prerequisite-based curriculum. |
| **Daily lessons** | Short written explanations and quizzes, with progress, XP and streaks that reward consistent learning. |
| **Ask Ekon** | A Gemini-powered AI tutor that adapts explanations to a learner's profile and can retrieve stock quotes on request. |
| **Markets and watchlists** | Market data, a personal watchlist and educational explanations of market movements. |
| **Economic news** | Current headlines, summaries and saved articles, linking economic concepts to the real world. |
| **Budget simulator** | Experiment with income allocations and see the effect on projected savings and compounding. |
| **Curated videos** | Videos tagged to curriculum concepts, with quick-check questions and progress tracked separately from core lessons. |
| **Weekly money challenge** | A new simulated economy each Monday; make four decisions and see their effects unfold over a year. No account is needed. |

Most learning features require a free account. The public money challenge is a quick way to explore the project without signing in.

## Adaptive learning

The curriculum is represented as a graph rather than a fixed list of pages. Each node describes one teachable concept, its prerequisites, a short lesson and a quiz. A placement assessment estimates knowledge across five dimensions: budgeting, credit, investing, macroeconomics and risk.

| Curriculum component | In the repository |
| --- | --- |
| Core concept nodes | 22 |
| Literacy dimensions | 5 |
| Quiz questions per core concept | 3 |
| Concept-tagged curated video entries | 20 |

*Counts refer to the current checked-in curriculum and curated-video files, not the total number of resources on the platform.*

```mermaid
flowchart LR
    A["Placement diagnostic"] --> B["Literacy profile"]
    B --> C["Prerequisite-aware recommendation"]
    C --> D["Lesson + quiz"]
    D --> E["Progress and XP"]
    E --> C
```

The recommendation logic considers the learner's weaker dimensions, prefers concepts identified as weak and respects prerequisites. Lesson streaks are based on completed core lessons; video activity and other engagement are tracked separately.

Relevant code: [concept graph](src/data/conceptGraph.ts) · [placement questions](src/data/placementQuestions.ts) · [recommendation logic](src/lib/literacy.ts) · [lesson progress](src/lib/lessons.ts) · [curated videos](src/data/curatedVideos.ts).

## The weekly money challenge

**[Try the current challenge →](https://econology.app/challenge)**

The challenge simulates one illustrative year in a small economy. Instead of watching a static explanation of interest rates or inflation, the learner makes decisions and sees their consequences. The scenario changes each Monday (00:00 UTC), but everyone playing the same week encounters the same underlying economy.

![The Slowdown scenario introduction, with four decisions and the initial balance sheet](docs/screenshots/challenge-intro.jpg)

*The public challenge for the week of 28 December 2026. The scenario and balances are hypothetical.*

| Decision | Economic idea |
| --- | --- |
| January — allocate money | Cash, savings, credit-card debt and investment exposure |
| April — react to a change in rates | How monetary policy changes interest income and borrowing costs |
| July — respond to a market movement | Risk, volatility and the impact of investment decisions |
| September — handle an unexpected expense | Liquidity, emergency funds and debt |

![First decision of the interactive challenge, showing the allocation controls and net-worth panel](docs/screenshots/challenge-decision.jpg)

The simulation engine is deterministic: it advances balances through twelve months using the scenario's policy rates, savings rates, credit-card APR, inflation, fund returns and the player's decisions. The result shows net worth in January purchasing power and compares it with a counterfactual in which nothing changed.

The calculations run in the browser, independent of the AI tutor. This makes the consequences reproducible and testable rather than generated by an LLM.

Relevant code: [simulation model](src/features/challenge/model.ts) · [scenario generation](src/features/challenge/scenario.ts) · [calendar](src/features/challenge/week.ts) · [model tests](src/features/challenge/model.test.ts).

## Architecture

Econology is a React single-page application with a managed backend. The adaptive learning logic and financial simulations run in the application; persistent profiles, curriculum progress and watchlists use Supabase. AI and market-data requests go through server-side functions rather than placing provider credentials in the client.

```mermaid
flowchart TD
    Browser["React / TypeScript frontend"] --> Local["Curriculum + local simulation logic"]
    Browser --> Auth["Supabase Auth"]
    Browser --> DB["PostgreSQL / Supabase"]
    Browser --> Edge["Supabase Edge Functions"]
    Edge --> DB
    Edge --> AI["Gemini via Lovable AI gateway"]
    Edge --> Data["Market and news data providers"]
```

| Layer | Technologies | Responsibilities |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Application, navigation and interaction |
| Design | Tailwind CSS, shadcn/ui, Radix UI, Framer Motion | Components, layout and animation |
| Visualization | Recharts | Progress, savings and market charts |
| Backend | Supabase Auth, PostgreSQL, Edge Functions | Authentication, persistence and server-side integrations |
| AI | Google Gemini through the Lovable AI gateway | Tutor responses, summaries and educational context |
| Data | Finnhub, Yahoo Finance, NewsAPI and other configured providers | Market quotes and headlines |
| Video | YouTube | Third-party educational videos |
| Hosting | Vercel | Frontend deployment |
| Quality | Vitest, ESLint, TypeScript | Automated tests and static checks |

### What happens when you ask Ekon?

1. The client sends the conversation and relevant learner profile to the authenticated `chat` edge function.
2. The function validates the request, checks the user's message allowance and constructs the tutor context.
3. Gemini generates a response; a stock-quote tool is available when the question calls for a ticker quote.
4. The response is streamed back to the interface.

See [Ask Ekon](src/pages/AskEkon.tsx), the [chat function](supabase/functions/chat/index.ts) and the [tutor profile helper](src/lib/tutorProfile.ts).

### Repository guide

| Path | Purpose |
| --- | --- |
| [`src/pages/`](src/pages) | Application screens and main user flows |
| [`src/components/`](src/components) | Reusable interface components |
| [`src/data/`](src/data) | Curriculum, quiz questions and curated learning content |
| [`src/lib/`](src/lib) | Learning, analytics and application logic |
| [`src/features/challenge/`](src/features/challenge) | Weekly simulation, scenario engine and visualizations |
| [`supabase/functions/`](supabase/functions) | Backend functions and external API integrations |
| [`supabase/migrations/`](supabase/migrations) | Database schema and migration history |

## Running locally

The quickest way to experience the full project is the [live application](https://econology.app/). For developers, the frontend scripts in [package.json](package.json) are:

```bash
git clone https://github.com/nicholasportelli09/econology-1930cacb.git
cd econology-1930cacb
npm ci
npm run dev
```

A complete local environment requires a separately configured Supabase project, the database migrations, the relevant edge functions and the external services you intend to use. Configure the frontend with your own project's public settings in `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Provider secrets belong in the server-side function environment, never in the browser bundle or this README. Do not connect a development environment to the production user database. Some AI, news, market, authentication and email features require additional service configuration; cloning the repository alone does not provision them.

### Checks

```bash
npm test          # Vitest
npm run lint      # ESLint
npm run build     # Vite production build
```

Tests include the challenge's model and scenarios, lesson progress, savings calculations, tutor-profile handling and analytics logic. See [the test scripts](package.json) and [challenge tests](src/features/challenge/model.test.ts).

## Credits and limits

Econology is an independent project founded and developed by Nicholas Portelli. It began with a Lovable-generated scaffold and has been developed using AI coding assistants, including Claude Code through T3 Code, alongside open-source frameworks and libraries. Third-party APIs provide model inference, financial data, news and other supporting services. Curated videos retain their original creators' attribution.

- **Learning content, not investment advice:** the app is an educational tool, not a broker or an investment adviser.
- **AI tutor:** generated explanations can be incomplete or incorrect; important claims should be checked against reliable sources.
- **Market information:** quotes and headlines depend on external providers and may be delayed or unavailable. The challenge models hypothetical scenarios, not actual forecasts.
- **Privacy:** see the [privacy policy](https://econology.app/privacy) and [terms](https://econology.app/terms).
- **Repository:** the source is publicly readable. No repository-level license is currently included; third-party dependencies retain their respective licenses.

**[econology.app](https://econology.app/)** · [Nicholas Portelli](https://nicholasportelli.is-a.dev/)
