# Bot REST API (used by the dashboard)

Base URL: `BOT_INTERNAL_URL` (default `http://localhost:4000`). All routes are JSON and live under `/api`.

## Auth

The API is server to server only. The dashboard server sends:

- `Authorization: Bearer <internalApiToken(AUTH_SECRET)>` (helper in `@vyro/core`)
- `x-user-id: <users.id>` and `x-user-role: admin|agent` of the logged-in staff member

Browsers never call the bot API directly. Client components go through the Next.js proxy route `/api/bot/[...path]`, which checks the session and adds the headers. Routes marked (admin) return 403 for agents. Errors are `{ "error": "message" }` with a 4xx or 5xx status.

All types below are exported from `@vyro/core` (`packages/core/src/types.ts`). Media and image URLs in responses are absolute.

## Routes

| Method and path | Body | Returns |
|---|---|---|
| POST `/api/auth/verify` | `{ email, password }` | `{ user: UserView }`, 401 on bad login, 429 when rate limited |
| GET `/api/branding` | | `Branding` |
| GET `/api/overview` | | `OverviewData` |
| GET `/api/analytics?days=7\|14\|30` | | `AnalyticsData` |
| GET `/api/conversations?filter=all\|needs_human\|bot\|closed&q=` | | `ConversationListItem[]` |
| GET `/api/conversations/:id` | | `ConversationDetail` (also clears unread) |
| POST `/api/conversations/:id/takeover` | | `ConversationListItem` |
| POST `/api/conversations/:id/return-to-bot` | | `ConversationListItem` |
| POST `/api/conversations/:id/resolve` | | `ConversationListItem` |
| POST `/api/conversations/:id/reopen` | | `ConversationListItem` |
| POST `/api/conversations/:id/messages` | `{ text }` | `MessageView` (sent as staff, takes over automatically) |
| POST `/api/conversations/:id/product-card` | `{ productId }` | `MessageView` |
| POST `/api/messages/:id/correction` | `{ answer, question? }` | `FaqEntry` (saved to the answers library) |
| GET `/api/instructions` | | `Instruction[]` |
| POST `/api/instructions` | `{ text, language, active, startsAt, endsAt }` | `Instruction` |
| PATCH `/api/instructions/:id` | partial of the above | `Instruction` |
| DELETE `/api/instructions/:id` | | `{ ok: true }` |
| POST `/api/test-session` | `{ draftInstruction?: { text, language } }` | `{ sessionId, url }` (url of the web chat page to embed in an iframe) |
| GET `/api/faq` | | `FaqEntry[]` |
| POST `/api/faq` | `{ question, answerEn, answerAr, active? }` | `FaqEntry` |
| PATCH `/api/faq/:id` | partial | `FaqEntry` |
| DELETE `/api/faq/:id` | | `{ ok: true }` |
| GET `/api/synonyms` | | `SynonymGroup[]` |
| POST `/api/synonyms` | `{ terms: string[] }` | `SynonymGroup` |
| PATCH `/api/synonyms/:id` | `{ terms }` | `SynonymGroup` |
| DELETE `/api/synonyms/:id` | | `{ ok: true }` |
| GET `/api/products?q=&category=&stock=all\|in\|out` | | `{ products: CatalogProduct[], categories: string[], lastSyncAt: string \| null, odooUrl: string }` |
| POST `/api/products/sync` | | `{ ok: true, count: number, ms: number }` |
| GET `/api/offers` | | `{ offers: OfferView[] }` |
| GET `/api/automations` | | `{ configs: AutomationConfig[], runs: AutomationRun[], testCustomer: { name: string, phone: string } \| null }` |
| PUT `/api/automations/:job` | partial `AutomationConfig` | `AutomationConfig` (job is `birthday` or `abandoned_cart`) |
| POST `/api/automations/:job/run-test` | `{ dryRun?: boolean, phone?: string }` | `AutomationRunResult` |
| GET `/api/delivery-zones` | | `DeliveryZone[]` |
| POST `/api/delivery-zones` | `DeliveryZone` without id | `DeliveryZone` |
| PATCH `/api/delivery-zones/:id` | partial | `DeliveryZone` |
| DELETE `/api/delivery-zones/:id` | | `{ ok: true }` |
| GET `/api/settings` (admin) | | `AppSettings` |
| PUT `/api/settings` (admin) | `{ branding?, storeFacts?, staffAlertNumber?, languages? }` | `AppSettings` |
| GET `/api/whatsapp/status` | | `WhatsAppStatus` |
| POST `/api/whatsapp/connect` (admin) | | `WhatsAppStatus` |
| POST `/api/whatsapp/pairing-code` (admin) | `{ phone }` | `{ code: string }` |
| POST `/api/whatsapp/logout` (admin) | | `WhatsAppStatus` |
| GET `/api/users` (admin) | | `UserView[]` |
| POST `/api/users` (admin) | `{ email, name, role, password }` | `UserView` |
| PATCH `/api/users/:id` (admin) | `{ name?, role?, password? }` | `UserView` |
| DELETE `/api/users/:id` (admin) | | `{ ok: true }` |
| DELETE `/api/customers/:id` (admin) | | `{ ok: true }` (removes messages and personal data) |
| GET `/api/export/conversations.csv` (admin) | | CSV file |
| GET `/api/audit-log?limit=100` (admin) | | `AuditEntry[]` |

## Realtime

socket.io namespace `/admin` on `BOT_PUBLIC_URL`. Connect with `auth: { token }` where the token comes from the dashboard route `GET /api/ws-token` (`{ token, url }`, signed with `signToken` from `@vyro/core`). Events are typed as `AdminSocketEvents`:

- `message:new` `{ conversationId, message }`
- `conversation:updated` `{ conversation }`
- `handover:new` `{ handover }`
- `whatsapp:status` `WhatsAppStatus`

## Web chat page

`BOT_PUBLIC_URL/` is the customer web chat test page. Query params: `embed=1` (no page chrome, for iframes), `session=<id>` (test session from `/api/test-session`), `lang=en|ar`.
