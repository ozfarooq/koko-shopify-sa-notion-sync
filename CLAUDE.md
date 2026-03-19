# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Listens for new Shopify orders via webhook and inserts them into a Notion database with **Status = NEW**. Built with Node.js + TypeScript + Express.

Future: Will also sync with Splendid Account (SA) — the `SO-XXXXXX` order number from SA will replace the Shopify `#XXXX` as the Notion page title once that API is available.

## Commands

```bash
npm install          # install dependencies
npm run dev          # run with ts-node (development)
npm run build        # compile TypeScript to dist/
npm start            # run compiled output
```

## Environment Variables

Copy `.env.example` to `.env` and fill in:

| Variable | Description |
|---|---|
| `SHOPIFY_WEBHOOK_SECRET` | Webhook signing secret from Shopify app settings |
| `NOTION_TOKEN` | Notion internal integration secret |
| `NOTION_DATABASE_ID` | `fc614a93436847869a2de5e39da16368` (already known) |
| `PORT` | Server port (default: 3000) |

## Architecture

```
Shopify (orders/create webhook)
    ↓ POST /webhooks/orders/create
src/index.ts         — Express server, raw body middleware
src/webhookHandler.ts — HMAC verification, Shopify payload parsing
src/notionClient.ts  — Notion API client, creates database page
    ↓
Notion Database (Status = NEW)
```

**Key design note:** The webhook route uses `express.raw()` (not `express.json()`) so the raw body bytes are preserved for Shopify HMAC signature verification with `crypto.timingSafeEqual`.

## Notion Field Mapping

| Notion Field | Shopify Source |
|---|---|
| Name (title) | `order.name` (e.g. `#1001`) |
| Customer | `billing_address.name` or `customer.first_name + last_name` |
| Phone | `customer.phone` or `billing_address.phone` |
| Address | `billing_address.address1` |
| Place | `billing_address.city` |
| Amount (PKR) | `total_price` |
| Advance Paid (PKR) | Sum of successful `sale`/`capture` transactions |
| Balance Due (PKR) | Amount − Advance Paid |
| Order Date | `created_at` |
| Delivery Date | Not in standard Shopify payload — left empty |
| Product | Formatted line items: `SKU \| Title \| Variant [xN]` |
| Measurements | `note_attributes` entry named `measurements` |
| Payment Notes | `payment_gateway` + order `note` |
| Special Instructions | `note` |
| Status | Hardcoded `NEW` |

## Credential Setup

### Shopify
1. Admin → Settings → Apps and sales channels → Develop apps
2. Create app → Configuration → Admin API scopes: enable `read_orders`
3. Webhooks → Add webhook → Topic: `Order creation` → URL: `https://YOUR_DOMAIN/webhooks/orders/create`
4. Copy the **Signing secret** into `SHOPIFY_WEBHOOK_SECRET`

### Notion
1. Go to [notion.so/my-integrations](https://www.notion.so/my-integrations) → New integration
2. Copy the **Internal Integration Secret** into `NOTION_TOKEN`
3. Open the Notion database → ··· menu → Connections → Add the integration
4. `NOTION_DATABASE_ID` is already set: `fc614a93436847869a2de5e39da16368`

### Local development (exposing webhook)
```bash
npx ngrok http 3000
# Use the generated https URL as your Shopify webhook endpoint
```

## Notion Property Names

If Notion API returns property-not-found errors, check that the property names in `src/notionClient.ts` exactly match the column names in the Notion database (case-sensitive). The title column name may differ from `"Name"` — check via the Notion API or UI.
