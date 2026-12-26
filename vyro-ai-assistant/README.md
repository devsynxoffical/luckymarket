# VYRO AI Sales Assistant (demo)

A sales assistant for a jewellery, flowers and gifts store. It answers customers on WhatsApp and on a web chat in English and Arabic, recommends products with live prices, stock and photos from Odoo 18, applies the offers configured in Odoo, checks delivery areas, creates the order with a payment link and hands over to a person when it should. Staff work in a dashboard: live inbox, instructions, answers, offers, delivery zones, automations and analytics.

Everything runs without any AI key. See "The AI behind it" below.

## What is inside

| Part | Folder | What it does |
|---|---|---|
| Bot service | `apps/bot` | WhatsApp (Baileys) and web chat channels, message pipeline, AI agent with 13 tools, jobs, REST API and live connection for the dashboard |
| Dashboard | `apps/dashboard` | Next.js 15, English and Arabic (RTL), responsive. Overview, Inbox, Instructions, Answers library, Products, Offers, Delivery zones, Automations, Analytics, Settings |
| Shared code | `packages/core`, `packages/db`, `packages/odoo` | Config and types, Postgres schema (Drizzle), typed Odoo JSON-RPC client |
| Scripts | `scripts` | Odoo demo data, website catalog import, demo reset, terminal chat, conversation eval |
| Tests | `tests`, `e2e`, `scripts/eval` | 50 unit and Odoo integration tests, 4 browser smoke tests, 40 scripted conversations |
| Deploy | `docker-compose.yml`, `Dockerfile`, `Caddyfile`, `deploy/backup.sh` | One server, HTTPS by Caddy, nightly backups |

Services: `odoo` + `odoo-db`, `app-db`, `bot`, `dashboard`, `caddy`, `backup`.

## The AI behind it

`AI_PROVIDER=auto` (the default) picks the first that is configured:

| Mode | How to switch it on | Cost | Notes |
|---|---|---|---|
| Built-in engine | nothing, it is the default | free, no key, no internet | Rule based understanding and fixed reply wording in English and Gulf Arabic. Covers the whole demo script. It never invents a product or price because every number comes from an Odoo tool call |
| Free cloud model | `AI_BASE_URL=https://api.groq.com/openai/v1`, `AI_API_KEY=<key>`, `AI_MODEL=llama-3.3-70b-versatile` | free tier | Any OpenAI compatible API works (Groq, OpenRouter) |
| Local model | `AI_BASE_URL=http://localhost:11434/v1`, `AI_API_KEY=ollama`, `AI_MODEL=<model>` | free | Ollama on your own machine |
| Claude | `ANTHROPIC_API_KEY=<key>` | paid | Best Arabic and the most natural conversations. Models from `AI_MODEL` and `AI_MODEL_FAST` |

All modes use the same tools, the same instructions from the dashboard and the same safety rules. If a model call fails, the built-in engine answers that turn, so the customer never sees an error.

What needs a key:

- Voice notes on WhatsApp need `GROQ_API_KEY` (Whisper). Without it the assistant politely asks the customer to type. The web chat has a microphone button that uses the browser's own dictation (Chrome, Edge, Safari), so the voice step of the demo works there without a key.
- Understanding a photo ("do you have something like this?") needs a model that can see images. Without one the assistant asks what the customer is looking for.

## Quick start on your machine

You need Node 22, pnpm 10 and Docker.

```bash
pnpm install
```

```bash
docker compose -f docker-compose.dev.yml up -d
```

Wait about two minutes until Odoo answers on http://localhost:8069, then load the demo data. The first run installs the Odoo apps and takes 5 to 10 minutes.

```bash
pnpm odoo:seed
```

Start the bot (it creates its own database tables and the two dashboard users on first start):

```bash
pnpm dev:bot
```

In a second terminal start the dashboard:

```bash
pnpm dev:dashboard
```

| What | Address | Login |
|---|---|---|
| Web chat | http://localhost:4000 | none |
| Dashboard | http://localhost:3000 | `admin@vyro.demo` / `vyro-demo-2026` (admin), `agent@vyro.demo` / `vyro-agent-2026` (agent) |
| Odoo | http://localhost:8069 | `admin` / `admin` |

No `.env` file is needed for this. To change something, copy `.env.example` to `.env`, keep only the lines you want and set `NODE_ENV=development`.

Chat from the terminal without a browser:

```bash
pnpm chat "I want a gift for my wife's birthday, budget 30"
```

## Useful commands

| Command | What it does |
|---|---|
| `pnpm demo:reset` | Puts the demo back to its starting state: Odoo orders, carts and coupons removed, stock and offers restored, assistant database emptied and filled with the defaults. Takes about 40 seconds. Restart the bot afterwards |
| `pnpm odoo:seed` | Full Odoo setup (apps, fields, catalog, stock, offers, customers, carts). Safe to run again |
| `pnpm catalog:scrape https://store.example` | Reads a client website into `catalog.json` (up to 150 products, respects robots.txt, 1 request per second). Review the file, then run `pnpm odoo:seed` to import it |
| `pnpm eval` | Runs the 40 scripted conversations and writes `eval-report.html` |
| `pnpm test` | Unit tests and Odoo integration tests (the Odoo ones are skipped when Odoo is not running) |
| `pnpm test:e2e` | Browser smoke tests of the dashboard. Bot and dashboard must be running |
| `pnpm lint` | ESLint plus the text rules: no em dash, no secret values, same UI strings in both languages |
| `pnpm typecheck` | TypeScript check of every package, the scripts and the tests |

## Demo data

- 40 products in 5 categories (bracelets, rings, necklaces, flowers, gift cards) with English and Arabic names, drawn placeholder photos, sizes and materials. 4 products are out of stock and 3 have fewer than 3 left.
- Offers in Odoo: "Bracelet + Ring 15% off" (the cheaper piece), free delivery from 30 OMR, "Birthday 10%" coupon program.
- Delivery zones: Al Khuwair and Qurum 1.500, Bawshar and Muttrah 2.000, Seeb 2.500, Al Amerat 3.000. Flowers are not delivered to Nizwa, Salalah and Sohar. Jewellery and gift cards ship there by courier.
- Test customer "Demo Tester" with a birthday today and an open website cart. Set `DEMO_TEST_PHONE` to your own WhatsApp number before seeding so the automations reach your phone.
- Store name, currency, phone region and time zone come from `.env`. The catalog prices are written for OMR.

## Demo script

The full guide for the client is in [DEMO_GUIDE.md](DEMO_GUIDE.md) (English and Arabic). Short version:

1. Send "السلام عليكم" or "Hi".
2. "I want a gift for my wife's birthday, budget 30": 2 to 3 suggestions with photos.
3. "Is the first one silver? What sizes?"
4. "Do you have the Crystal Tennis Bracelet?": out of stock, similar options.
5. Add a bracelet and a ring: the 15% bundle offer and the correct total.
6. Flowers to Nizwa: polite refusal with the areas served. Then Qurum: fee and delivery time.
7. Confirm: order number and payment link. Pay with the Odoo demo provider and see the order in Odoo.
8. "My order arrived broken": apology and handover. Staff takes over in the Inbox and replies.
9. Add the instruction "Free gift wrapping this week for all orders" and ask the assistant about gift wrapping.
10. Automations, Birthday greeting, "Run now": message with a real Odoo coupon code. Use the code at checkout.
11. Automations, Abandoned cart reminder, "Run now": the reminder arrives.
12. Analytics: conversations, funnel, top products, reasons for not buying.
13. Send a voice note in Arabic.

Run `pnpm demo:reset` before every rehearsal.

## WhatsApp

1. Set `WHATSAPP_ENABLED=true` and restart the bot.
2. Dashboard, Settings, WhatsApp, "Connect": scan the QR code with the demo phone (WhatsApp, Linked devices).
3. The session is stored in the `baileys_auth` volume (locally in `data/baileys_auth`). If it is lost, scan again.

Rules that are built in: automated messages go only to customers who wrote first and did not opt out, one message every 20 to 40 seconds, at most `AUTOMATION_DAILY_LIMIT` per day, and "STOP" or "إيقاف" unsubscribes. When WhatsApp is not connected, "Run now" delivers the message to a web chat and the dashboard shows a link to open it.

Use a number that has been used normally for a few days. This is the unofficial linked device connection: fine for a demo, for production move to the WhatsApp Business API.

## Deploy on a server

One VPS with Ubuntu 24.04, 4 vCPU, 8 GB RAM and Docker.

1. Point `admin.<domain>`, `chat.<domain>` and `odoo.<domain>` to the server.
2. `cp .env.example .env` and fill it in: the domain, the three public addresses, `APP_DB_PASSWORD`, `ODOO_DB_PASSWORD`, `AUTH_SECRET` (`openssl rand -base64 48`), the dashboard passwords. For the first start set `ODOO_API_KEY=admin`.
3. Start everything:

```bash
docker compose up -d --build
```

4. When Odoo is up (first start takes a few minutes), load the demo data:

```bash
docker compose exec bot pnpm odoo:seed
```

5. In Odoo change the password of `admin`, create an API key (Preferences, Account Security), put it into `ODOO_API_KEY` and run `docker compose up -d` again.
6. Open `https://admin.<domain>`, log in, set the store name, logo and colours in Settings, connect WhatsApp.

Backups: the `backup` service writes a compressed `pg_dump` of both databases to `./backups` every night at 03:00 and keeps 7 days. One backup right now:

```bash
docker compose exec backup bash /backup.sh once
```

The bot REST API is not reachable from the internet (Caddy answers 404 on `chat.<domain>/api`). Only the dashboard server calls it inside the compose network.

## Deploy on Railway

The demo also runs on Railway as four services in one project:

| Service | Source | Notes |
|---|---|---|
| `db` | image `postgres:16` | volume on `/var/lib/postgresql/data`, set `PGDATA=/var/lib/postgresql/data/pgdata`. Holds both databases (`vyro_app` and `vyro`) |
| `odoo` | image `odoo:18` | volume on `/var/lib/odoo`, variables `HOST`, `PORT`, `USER`, `PASSWORD` for the database, `RAILWAY_RUN_UID=0`, public domain on port 8069 |
| `bot` | this repository, root directory `/vyro-ai-assistant` | start command `pnpm start:bot`, health check `/health`, volume on `/data`, `PORT=4000`, public domain on port 4000 |
| `dashboard` | this repository, root directory `/vyro-ai-assistant` | start command `pnpm start:dashboard`, health check `/login`, `PORT=3000`, `AUTH_TRUST_HOST=true`, `AUTH_URL` set to its public address |

Odoo start command: `/entrypoint.sh odoo -d vyro --no-database-list --without-demo=all --proxy-mode`. Do not add `--db-filter` here: both databases live on one Postgres server and a loose filter makes Odoo show a database picker.

Both Node services use the same variables as `.env.example`. Inside the project they reach each other on `db.railway.internal:5432`, `odoo.railway.internal:8069` and `bot.railway.internal:4000`. Load the demo data once by setting the pre-deploy command of `bot` to `pnpm odoo:seed`, deploying, and then removing the command again. `pnpm demo:reset` as a one time pre-deploy command gives a clean demo later.

## Quality checks

`pnpm eval` runs 40 conversations (2 per situation in section 12.1 of the spec) through the real pipeline with real tools against Odoo and checks:

| Check | Target |
|---|---|
| Invented products or prices | 0 |
| Wrong totals (summary and order compared with Odoo) | 0 |
| Reply in the customer's language | 100% |
| Handover on complaint or refund | 100% |
| Rubric average (accuracy, task, language, brevity, flow) | at least 4.5 of 5 |

The rubric is rule based, not a human or model judgement, and the scripted conversations were tuned against the built-in engine. Read the transcripts in `eval-report.html` and have a native speaker review the Arabic before showing a client.

## Security and privacy

- Passwords are stored with bcrypt, sessions last 12 hours, login is rate limited.
- Agents cannot open Settings or export data. Every staff action is written to the audit log (Settings, Logs).
- A customer can be deleted with all messages (Inbox, customer panel). Production logs do not contain full message texts.
- The assistant stops after 20 automatic replies to one customer in 10 minutes and alerts staff.
- Secrets live only in `.env`, which is not committed. With the default `AUTH_SECRET` the services refuse to start on a public address.

## Troubleshooting

| Problem | What to do |
|---|---|
| Bot says Odoo is not reachable | Check http://localhost:8069 (or `docker compose logs odoo`). The assistant then tells customers a colleague will follow up and creates a handover |
| `pnpm odoo:seed` stops with a lock error during the first run | Odoo is still installing an app. Run it again |
| Products missing in the chat | Dashboard, Products, "Sync now", or restart the bot. The catalog is read from Odoo every 10 minutes |
| WhatsApp shows "disconnected" | Settings, WhatsApp, "Connect" and scan again. Check that the phone is online |
| An automation is "Skipped" | The message says why: customer did not write first, opted out, already sent, or daily limit reached |
| Voice note not understood on WhatsApp | Set `GROQ_API_KEY`, or use the microphone button in the web chat |
| Dashboard login fails after changing `.env` | The two users are created only when missing. Change passwords in Settings, Team |
| Payment page opens on `localhost` on a phone | Set `ODOO_PUBLIC_URL` to an address the phone can reach |

## Not in this demo

Instagram (milestone M9 of the spec), dark mode, real payment providers, WhatsApp Business API, multi store. The spec lists these as out of scope or optional.
