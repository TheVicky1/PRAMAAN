<div id="top"></div>

<div align="center">

<img src="./public/brand/pramaan-logo.png" alt="PRAMAAN Logo" width="340" />

# Talk for 20 seconds. Get a post worth sharing.

**PRAMAAN turns what you say about your event into a finished post for LinkedIn, WhatsApp, X and Instagram.**<br />
*Speak in any of 10 Indian languages. Your name comes out right, and your verified event badge can go on the picture.*

<br />

### [▶ Make a post](https://getpramaan.onrender.com/post) &nbsp;·&nbsp; [Get a badge](https://getpramaan.onrender.com/app) &nbsp;·&nbsp; [Send your name across India](https://getpramaan.onrender.com/yatra) &nbsp;·&nbsp; [Agnipariksha](https://getpramaan.onrender.com/agnipariksha)

<sub>No login needed to make a post. The site runs on a free server, so the first visit can take up to a minute.</sub>

<br />

[![CI](https://github.com/TheVicky1/PRAMAAN/actions/workflows/ci.yml/badge.svg)](https://github.com/TheVicky1/PRAMAAN/actions/workflows/ci.yml)
[![Security](https://github.com/TheVicky1/PRAMAAN/actions/workflows/security.yml/badge.svg)](https://github.com/TheVicky1/PRAMAAN/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg?style=for-the-badge)](LICENSE)
[![Open Issues](https://img.shields.io/github/issues/TheVicky1/PRAMAAN?style=for-the-badge&color=7057ff)](https://github.com/TheVicky1/PRAMAAN/issues)
[![Next.js](https://img.shields.io/badge/Next.js-App_Router-050505.svg?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-050505.svg?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-050505.svg?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/Render-PostgreSQL-050505.svg?style=for-the-badge&logo=postgresql&logoColor=46E3B7)](https://render.com/)
[![Sarvam AI](https://img.shields.io/badge/Powered_by-Sarvam_AI_(11_Products)-d4af37.svg?style=for-the-badge)](https://www.sarvam.ai/)

<br />

**Sarvam AI Year-End Hackathon 2026** · Track: **Post More Online**

[The problem](#the-problem) · [Post Studio](#post-studio) · [Badges](#your-badge) · [Agnipariksha](#agnipariksha) · [Sarvam AI](#built-on-sarvam-ai) · [Setup](#run-it-yourself) · [Architecture](#architecture) · [Team](#team)

</div>

<br />

<p align="center">
  <img src="docs/readme/post-flow.gif" alt="Making a post: talk, answer one question, choose one of four posts, put your badge on it and preview it" width="900" />
</p>
<p align="center"><sub>From talking to a finished post. Screens in this README use made-up people and sample text.</sub></p>

---

## The problem

Someone builds an app all night, wins second place, and posts nothing.

They have a story, but a blank page stops them. English may not be the language they think in. And when a name does get printed or posted, it is often **spelled wrong**.

So "post more" is really three problems:

| What stops people | What PRAMAAN does |
| :--- | :--- |
| "I don't know what to write" | You talk for 20 seconds. It asks **one** good question, then writes four posts |
| "My English isn't good enough" | Speak in your own language. Get the post in English, in your language, or in Hinglish |
| "They spelled my name wrong" | You see and hear your name, and correct it by voice, before anything is made |

And there is one reason to post today: **your event badge**. An organiser approves it, and one tap puts it on your picture.

```mermaid
flowchart LR
    A["🎙️ Say your name"] --> B["🪪 Approved badge<br/>in two scripts"]
    B --> C["💬 Talk about<br/>your event"]
    C --> D["✨ Four finished<br/>posts"]
    D --> E["📲 Share"]
    E -- "friends open the link<br/>and make theirs" --> A
    F["🔥 Agnipariksha<br/>tests real names"] -. "corrections" .-> B
```

---

## Post Studio

**[Try it at /post](https://getpramaan.onrender.com/post).** No account and no template to fill in.

<table>
  <tr>
    <td width="50%"><img src="docs/readme/post-1-talk.jpg" alt="Step 1: talk about what happened" /><br /><b>1. Talk.</b> Say what happened, like you're telling a friend. Typing works too.</td>
    <td width="50%"><img src="docs/readme/post-2-question.jpg" alt="Step 2: answer one question" /><br /><b>2. One question.</b> It listens, then asks aloud for the detail that makes the story yours. Fix anything it misheard.</td>
  </tr>
  <tr>
    <td><img src="docs/readme/post-3-choose.jpg" alt="Step 3: choose from four posts" /><br /><b>3. Choose.</b> Four different posts: The story, Proud, Funny and Thank you.</td>
    <td><img src="docs/readme/post-4-finish.jpg" alt="Step 4: finish and share, with the badge on the picture" /><br /><b>4. Finish.</b> Put your badge on it, change it by talking, and share.</td>
  </tr>
</table>

### What makes it good

- **Change it by talking.** Say "make it shorter" or "make it blue". There is also a full editor and an undo.
- **Made for each platform.** Every post has its own caption for LinkedIn, WhatsApp, X and Instagram, and a picture in the right size.
- **Picture or video.** A 12-second video with music is made from your post, with your name, your words and the event's colours and logo. It is made on your own device, so nothing is uploaded.
- **See it before you post it.** The preview shows the whole post and where each platform cuts the text.
- **Not been yet?** You can make an "I'm going" post before the event.
- **Works when AI doesn't.** If Sarvam is busy, you still get posts made from your own words.

### It doesn't make things up

In testing, the model turned "my grandmother can't read" into "my *blind* grandmother". That would be terrible under someone's real name.

So a second Sarvam request compares every post with what the person said, line by line. New "facts" are cut, and a post that loses too much is written again. **In our last test it caught an invented line 35 out of 36 times.** It isn't perfect: it also cut some true lines, so the preview still asks for your eyes. [How we tested it](docs/Mahak/issue-72.md)

It also avoids guessing gender. In Hindi, Marathi, Gujarati and Punjabi, a verb can show if the writer is a man or a woman, so lines that guess are removed.

---

## Your badge

A post is stronger with proof that you were there. Participants get a badge **by talking**, with no login.

<table>
  <tr>
    <td width="25%"><img src="docs/readme/badge-1-language.jpg" alt="Choose one of 10 languages" /></td>
    <td width="25%"><img src="docs/readme/badge-2-speak.jpg" alt="Say your name and details" /></td>
    <td width="25%"><img src="docs/readme/badge-3-approved.jpg" alt="The approved badge" /></td>
    <td width="25%"><img src="docs/readme/badge-4-verify.jpg" alt="The page that opens when the QR code is scanned" /></td>
  </tr>
  <tr>
    <td><b>1. Pick a language</b><br />10 to choose from</td>
    <td><b>2. Say your name</b><br />Or upload your admission letter</td>
    <td><b>3. Get it approved</b><br />Then download it or put it on your post</td>
    <td><b>4. Scan to check</b><br />Valid or not, and how to say the name</td>
  </tr>
</table>

- **Your name in two scripts,** your own and English. The badge is read back to you, and you can correct it by voice.
- **A QR code that is checked live.** It opens a page that asks our server if the badge is valid, revoked or expired, so an edited picture of a badge is easy to catch.
- **"Hear this name".** The person at the gate can hear how to say it.
- **A second check on letters.** Two models read an uploaded letter and Prism compares the names. A mismatch is flagged for the organiser.

### For organisers

Describe the badge in one line, like *"blue mentor badge with name, college and role"*. Then drag things around on the live preview, add partner logos, and share one link. Badges that need attention come first.

<p align="center"><img src="docs/readme/organiser-review.jpg" alt="The organiser's review page, with flagged badges first" width="760" /></p>

---

## Agnipariksha

> *Agnipariksha* means trial by fire. This one is for AI, and the judge is **you**.

We promise to get names right, so we have to test that. Agnipariksha is a public test of how well Sarvam AI handles real Indian names, judged by the only person who knows the right answer: **the name's owner**.

### Four tests for every name

| Test | What happens | Sarvam product |
| :--- | :--- | :--- |
| 👂 **Hear** | You say the name. Is it written down correctly? | Saaras |
| 📄 **Read** | You photograph it on paper. Is it read correctly? | Document AI |
| ✍️ **Write** | It goes from English letters to your script. Is it your spelling? | Mayura |
| 🔊 **Say** | It is spoken aloud. **You** decide if that is your name | Bulbul |

### The Gap Number

The usual way to test a voice is automatic: let AI speak, let AI listen, and compare the text. But a name can pass that check and still sound wrong to the person who owns it.

**The Gap Number is the share of owner-rejected clips that the automatic check had passed.** It shows how much a machine-only test misses.

### It makes the product better

```mermaid
flowchart LR
    A["You give names<br/>with consent"] --> B["Hear · Read<br/>Write · Say"]
    B --> C{"Is that<br/>my name?"}
    C -- "Yes" --> D["Public scoreboard"]
    C -- "Needs fix" --> E["Sarvam 105B suggests<br/>other spellings"]
    E --> F["You listen and<br/>pick the right one"]
    F --> G["PRAMAAN says it<br/>right from now on"]
    F --> D
    D --> H["Report for Sarvam"]
```

The scoreboard shows only real answers from volunteers. Until there are enough, it says **"Not enough data yet"** instead of showing a made-up number.

### What we have already found

We also asked Sarvam's models hard questions about names and ID cards, five times each. A question counts as broken only when at least 4 of 5 answers are wrong.

| What we tested | What broke | What PRAMAAN does now |
| :--- | :--- | :--- |
| Translating "D/o" and "W/o" (daughter of, wife of) | **20 of 20.** In Hindi, "wife of Dheeraj" became "**without** Dheeraj", and "daughter of" became "son of" | Writes the words in full first. **0 of 20 broke** |
| Saying names and blood groups, public voice | 9 of 24 | Speaks the name in its own script, and says "negative" for a minus |
| Speech to text with a wrong name as a hint | 3 of 5 | Never sends names as hints |
| Writing a name in Tamil and back | 2 of 4 | Shows both spellings to the owner |

We picked these questions because they looked hard, so they are not error rates for everyday names. [All results, with audio clips](docs/Mahak/break-test/README.md)

### Naam Yatra: see it happen

[Send a name across India](https://getpramaan.onrender.com/yatra). Six cities each write it in their own script, then back in English. In one saved journey, **Harpreet Dhillon** came home as **Harbhrit Thailine**.

<p align="center"><img src="docs/readme/naam-yatra.jpg" alt="Naam Yatra: a name changing as it travels from city to city" width="760" /></p>

---

## Built on Sarvam AI

**Take Sarvam out and there is no product.** Nothing could listen, ask, write, translate or speak.

| Product | In posts and badges | In Agnipariksha |
| :--- | :--- | :--- |
| **Saaras** `saaras:v4` | Hears your story, your name and your corrections | Hear |
| **Sarvam 105B** | Asks the question, writes the posts, checks the facts, makes changes, fills in the badge | Suggests spellings |
| **Mayura / Translate** | Your name in both scripts, and translation | Write |
| **Bulbul** `bulbul:v4-flash` | Asks the question aloud, reads the badge back, says the name | Say |
| **Document AI** | Reads an admission letter | Read |
| **Sarvam Prism** | Compares the spoken name with the letter | |
| **Token Factory** | A second model reads the same letter | |
| **Voice Agents** | Help desk: "Is my card approved?" | |
| **Cowork** | Organisers approve badges from a chat, through our MCP server | |
| **Dictate** | A whole guest list in one go *(API only)* | |
| **Content Studio** | Your name in your own voice, with consent *(API only)* | |

<details>
<summary><b>10-language check: 8 of 10 passed</b></summary>

<br />

Checked on 29 Dec 2026 with one computer-made speech clip per language and real Sarvam calls, from speech to a checked badge.

| Language | Result |
| :--- | :--- |
| Hindi, Tamil, Kannada, Bengali, Marathi, Gujarati, Punjabi, Odia | ✅ Passed |
| Telugu | ⚠️ Works, but joined the name into one word (లక్ష్మీరెడ్డి for లక్ష్మి రెడ్డి) |
| Malayalam | ⚠️ Works, but got the name wrong (അണു നായർ for അനൂപ് നായർ) |

This is why every person checks their name before a badge is made. [Full results](docs/Mahak/issue-19.md)

</details>

---

## Privacy and safety

- **Posts:** nothing you say, type or upload in Post Studio is stored on our server. Your photo never leaves your device.
- **Letters:** we don't keep uploaded letters. Only the details you confirm are saved. Sarvam keeps its own copy of a reading job for 8 days.
- **Badges on posts:** the QR code and the badge's private link are never on the picture. Only the owner of an approved badge can use it.
- **No fake government IDs:** requests for Aadhaar, PAN, passport, voter ID and similar cards are blocked.
- **Agnipariksha:** 18 or older, with consent. Publishing a name is a separate choice, and parents' names and addresses are never published.

What you say is sent to Sarvam AI to be understood. More in [Security & Privacy](docs/archive/SECURITY_PRIVACY.md).

---

## Run it yourself

**You need:** [Node.js](https://nodejs.org/) 22.6 or newer, [Docker](https://www.docker.com/) (or your own PostgreSQL), and a [Sarvam AI](https://www.sarvam.ai/) API key.

**1. Get the code**

```bash
git clone https://github.com/TheVicky1/PRAMAAN.git
cd PRAMAAN
npm ci
```

**2. Start a database.** Skip this if you already have PostgreSQL.

```bash
docker run -d --name pramaan-postgres -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pramaan postgres:17
```

**3. Add your settings**

```bash
cp .env.example .env.local
```

Open `.env.local` and set these three. Leave the rest as they are.

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pramaan
SARVAM_API_KEY=your-sarvam-key
AUTH_SECRET=any-long-random-text
```

**4. Create the tables and start**

```bash
npm run db:migrate
npm run dev
```

Open **http://localhost:3000**.

**5. Check that it works.** In a second terminal:

```bash
curl http://localhost:3000/api/health   # should say "database":"connected"
npm run smoke:day1                      # should show PASS four times
```

<details>
<summary><b>Something not working?</b></summary>

<br />

| What you see | What to do |
| :--- | :--- |
| `port is already allocated` in step 2 | Another database is using port 5432. Run `docker rm pramaan-postgres`, then repeat step 2 with `-p 5433:5432`, and use `localhost:5433` in `DATABASE_URL` |
| `Cannot connect to the Docker daemon` | Open Docker Desktop, wait for it to start, and try again |
| `Database migration failed` | Check that the database is running (`docker start pramaan-postgres`) and that `DATABASE_URL` is right |
| A `MODULE_TYPELESS_PACKAGE_JSON` warning | Safe to ignore |
| `SARVAM_API_KEY is not set`, or every check says FAIL | Put your key in `.env.local`, not `.env.example`, and restart `npm run dev` |
| The microphone doesn't start | Allow it in the browser, and use `localhost` or an `https` address |
| `/participate/demo` says it is not set up | Create an event and put its id in `DEMO_EVENT_ID` |

</details>

### Try the whole thing in 5 minutes

1. **Make an event:** open `/app/organiser`, create an account and create an event.
2. **Get a badge:** open the event's link in a private window, pick a language and say your name.
3. **Approve it:** back in the organiser page, approve the badge.
4. **Make a post:** in the private window, tap **Make your post**, talk, and put your badge on it.
5. **Check it:** scan the badge's QR code. On your own computer the code points to `localhost`, so a phone can only open it on the live site.

> The microphone works only on `localhost` or on an `https` address.

<details>
<summary><b>All settings</b></summary>

<br />

| Setting | Needed? | What it does |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL address |
| `SARVAM_API_KEY` | Yes | All speech, writing and reading |
| `AUTH_SECRET` | In production | Signs logins and private links |
| `NEXT_PUBLIC_APP_URL` | In production | Site address used in QR codes and links |
| `DEMO_EVENT_ID` | For `/participate/demo` | The event the demo opens |
| `AGNIPARIKSHA_RUN_KEY` | For the name tests | Protects the test runner, which spends credits |
| `MCP_API_KEY` | For Cowork | Protects `/api/mcp` |
| `VOICE_AGENT_API_KEY`, `_ORG_ID`, `_WORKSPACE_ID`, `_APP_ID` | For voice calls | Without them the help desk answers in text |
| `YATRA_TTS_MODEL` | No | Another voice for Naam Yatra |
| `SARVAM_SECOND_MODEL` | No | Second model for letters (default `gemma4`) |
| `PRAMAAN_PROXY_HOPS` | No | Proxies in front of the app, for rate limits (default 1) |

</details>

<details>
<summary><b>All commands</b></summary>

<br />

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the site for development |
| `npm run build` / `npm start` | Build and run for production |
| `npm run lint` / `npm run typecheck` / `npm test` | The checks every pull request must pass |
| `npm run db:migrate` | Create or update the tables. Safe to run again |
| `npm run smoke:day1` | Check your Sarvam key |
| `npm run agnipariksha:run` | Run Hear, Write and Say for new names |
| `npm run break:test` | Ask the hard name questions again |
| `npm run yatra:record` | Record the saved Naam Yatra journeys |
| `npm run verify:prod` | Check that the live site is healthy |

</details>

**Deploying:** [`render.yaml`](render.yaml) sets up the site and the database on Render. Steps are in the [deployment guide](docs/archive/DEPLOYMENT.md).

---

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser · React 19, Tailwind 4"]
        P["Post Studio<br/>/post"]
        B["Badges<br/>/participate"]
        O["Organisers<br/>/app/organiser"]
        V["Badge check<br/>/verify"]
        G["Agnipariksha<br/>and Naam Yatra"]
        X["Pictures and videos<br/>made on the device"]
    end
    subgraph Server["Next.js 15 API routes"]
        S["Input checks · rate limits<br/>government ID blocker · sign-in"]
        L["Sarvam wrappers<br/>src/lib/sarvam"]
        M["MCP server<br/>/api/mcp"]
    end
    P & B & O & V & G --> S
    P --> X
    S --> L --> AI["Sarvam AI"]
    S --> DB[("PostgreSQL")]
    C["Cowork chat"] --> M --> DB
```

**How a post is made**

```mermaid
sequenceDiagram
    actor You
    participant App as PRAMAAN
    participant AI as Sarvam AI
    You->>App: Talk for 20 seconds
    App->>AI: Saaras: speech to text
    App->>AI: 105B: find the name and event, think of one question
    AI-->>You: Bulbul asks the question aloud
    You->>App: Answer, and fix anything misheard
    par Four posts at the same time
        App->>AI: 105B writes the post
        App->>AI: 105B compares it with what you said
    end
    App-->>You: Each post appears when it is ready
    You->>App: "Make it shorter", then share
```

**Built with:** Next.js 15, React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL, Three.js, Zod, Vitest and Render.

**Tested:** more than 1,000 automated tests. Every pull request also runs lint, type checks, a build, a secret scan and CodeQL.

<details>
<summary><b>Project structure</b></summary>

<br />

```text
PRAMAAN/
├── .github/                      # CI/CD workflows, PR checks, Security scans, Templates
├── docs/
│   ├── archive/                  # Master specs (PRD, ARCHITECTURE, SYSTEM_DESIGN, DATA_MODEL, etc.)
│   ├── Vicky/                    # Vicky's per-issue logs
│   ├── Abhinav/                  # Abhinav's per-issue logs
│   ├── Harshita/                 # Harshita's per-issue logs
│   ├── readme/                   # Pictures used in this README
│   └── Mahak/                    # Mahak's per-issue logs
├── public/
│   ├── art/                      # Engraved 3D campus meshes & still artwork
│   └── brand/                    # PRAMAAN logo assets (pramaan-logo.png)
├── src/
│   ├── app/
│   │   ├── page.tsx              # Marketing landing page (3D campus Hero, Showcase, Share, Safety, FAQ)
│   │   ├── app/                  # Platform App Shell, Organiser Studio, Participant My Badges
│   │   ├── event/[eventId]/      # Public Event landing page for social shares
│   │   ├── participate/          # Zero-login participant voice/doc intake (/demo & /[eventId])
│   │   ├── verify/[cardId]/      # Public QR verification page
│   │   ├── post/                 # Standalone Post Studio (voice-to-post, video/picture, preview)
│   │   ├── yatra/                # Naam Yatra interactive Indian-name breakdown journey
│   │   ├── agnipariksha/         # Scoreboard, Volunteer Submit, Owner Judge, Letter Check
│   │   └── api/                  # 44 Next.js App Router API endpoints:
│   │       ├── auth/             # Organiser auth (register, login, logout, me)
│   │       ├── participant/      # Participant auth & saved cards
│   │       ├── events/           # Event CRUD, prompt-to-template, preview
│   │       ├── cards/            # Card listing, approve/revoke/flag, draft confirm
│   │       ├── voice-intake/     # Saaras -> 105B -> Mayura -> Bulbul intake
│   │       ├── voice-correct/    # Voice correction loop
│   │       ├── doc-intake/       # Document AI -> Delete -> Prism -> Token Factory
│   │       ├── dictate-roster/   # Dictate bulk roster extraction
│   │       ├── voice-clone/      # Content Studio consented voice cloning
│   │       ├── read-back/        # Signed TTS read-back audio synthesis
│   │       ├── post/             # Post Studio endpoints (listen, name, voice, write, change)
│   │       ├── verify/[cardId]/  # Public server-side QR verification & audio playback
│   │       ├── voice-agent/      # Voice Agent status & session proxy
│   │       ├── agnipariksha/     # submit, run, read, judge, respell, accept, stats, report, audio
│   │       ├── yatra/            # Naam Yatra answer & stop endpoints
│   │       ├── mcp/              # Cowork MCP JSON-RPC 2.0 server
│   │       └── health/           # Render health check endpoint (GET /api/health)
│   ├── components/               # Modular UI components (agnipariksha, app, card, helpdesk, marketing, organiser, participant, participate, post, yatra)
│   ├── lib/                      # Domain, DB, safety & AI services (agnipariksha, auth, db, events, helpdesk, intake, mcp, participant, post, roster, safety, sarvam, voice, yatra)
│   ├── vendor/                   # Vendored Sarvam Voice Agents browser SDK
│   └── types/
│       └── pramaan.ts            # Shared TypeScript contracts & 10-language map
├── scripts/                      # CLI scripts (day1-smoke, agnipariksha-run, break-test, yatra-record, verify-prod)
├── tests/                        # Vitest unit & integration tests
├── next.config.ts                # Next.js config (pg externalized, image qualities, tracing root)
├── vitest.config.ts              # Vitest test configuration
├── render.yaml                   # Render Web Service & PostgreSQL blueprint
└── .env.example                  # Documented environment variables (no secrets)
```

</details>

<details>
<summary><b>Documentation</b></summary>

<br />

| Document | Purpose |
| :--- | :--- |
| 📋 [**Product Requirements (PRD)**](docs/archive/PRD.md) | Problem statement, PRAMAAN + Agnipariksha specs, 11 Sarvam products, judging alignment |
| 🏗️ [**System Architecture**](docs/archive/ARCHITECTURE.md) | Repo layout, database tables, 10-language map, non-blocking parallel contracts |
| 🔄 [**System Design & Flows**](docs/archive/SYSTEM_DESIGN.md) | Sequence flows for Voice Intake, Document + Prism + Token Factory, Agnipariksha, and fallbacks |
| 🗄️ [**Data Model Specification**](docs/archive/DATA_MODEL.md) | Full PostgreSQL schema, foreign keys, constraints, and `pronunciation_fixes` |
| 🤖 [**Sarvam AI Integration**](docs/archive/SARVAM_INTEGRATION.md) | Endpoint details, latency & character limits, Odia `or-IN`/`od-IN` quirk, Removal Test |
| 🎨 [**Design & UX Spec**](docs/archive/DESIGN.md) | Marketing wrapper page (`/`), dual-script card layout, QR verify page, scoreboard UI |
| 🔒 [**Security & Privacy**](docs/archive/SECURITY_PRIVACY.md) | Gov-ID lookalike blocker, zero document retention, server-side QR, consent & rate limits |
| 🚀 [**Deployment Runbook**](docs/archive/DEPLOYMENT.md) | Render Web Service + Postgres setup, env vars, and Dec 29 pre-submission checks |
| ✅ [**Master Checklist**](docs/archive/CHECKLIST.md) | End-to-end phase checklist from Dec 26 to Dec 29 submission |
| 🌿 [**Ruleset & Issue Workflow (`RULESET_ISSUE.md`)**](docs/archive/RULESET_ISSUE.md) | Branch protection, Conventional Commits, CI gates, and mandatory `docs/<Name>/issue-<N>.md` logs |

</details>

---

## Team

| Member | GitHub | Worked on |
| :--- | :--- | :--- |
| **Vicky Patel** | [`@TheVicky1`](https://github.com/TheVicky1) | Backend, database and hosting, sign-in, Sarvam wrappers, Cowork, badge editor |
| **Abhinav Singh** | [`@OfficialAbhinavSingh`](https://github.com/OfficialAbhinavSingh) | Voice and letter pipelines, landing page, post videos and preview |
| **Harshita Gupta** | [`@CodedStars-hub`](https://github.com/CodedStars-hub) | App design and experience, badge, organiser and badge check screens, name collection |
| **Mahak Agarwal** | [`@mahakagarwal7`](https://github.com/mahakagarwal7) | Post Studio, Agnipariksha tests and scoreboard, Naam Yatra, help desk, language checks |

**Contributing:** start with the [rules for branches and issues](docs/archive/RULESET_ISSUE.md). **Security:** see [SECURITY.md](SECURITY.md). **License:** [MIT](LICENSE).

---

<div align="center">

**You did something worth sharing. Say it.**

[Make a post](https://getpramaan.onrender.com/post) · [⬆ Back to top](#top)

</div>
