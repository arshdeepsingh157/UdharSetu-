# UdharSetu

Retail billing & udhaar (credit) management web app for small Indian shopkeepers.

## Stack

- **Monorepo**: pnpm workspaces
- **Frontend**: React + Vite (`artifacts/udharsetu`)
- **Backend**: Express + TypeScript (`artifacts/api-server`)
- **Database**: PostgreSQL via Drizzle ORM (`lib/db`)
- **API contract**: OpenAPI spec (`lib/api-spec`) → Orval-generated React Query hooks (`lib/api-client-react`) and Zod schemas (`lib/api-zod`)
- **Auth**: Replit Auth (OIDC) via `lib/replit-auth-web` and `artifacts/api-server/src/{lib,middlewares,routes}/auth*`
- **UI**: shadcn/ui, Tailwind, Recharts, sonner toasts, lucide-react icons, next-themes

## Routes

Public:
- `/login` — sign-in landing page
- `/portal` — customer-facing balance/ledger lookup by phone (no auth)

Protected (shopkeeper):
- `/` — dashboard with KPIs, sales trend, top products, top debtors
- `/billing` — POS (cash/credit) with cart, customer selector
- `/inventory` — products CRUD, low-stock badges
- `/customers` — customers list
- `/customers/:id` — customer ledger + record payment

## API endpoints (under `/api`)

Auth: `/auth/user`, `/login`, `/callback`, `/logout`, `/mobile-auth/*`
Products: `GET/POST/PUT/DELETE /products`
Customers: `GET/POST/PUT/DELETE /customers`, `POST /customers/:id/payment`
Billing: `POST /billing/create` (atomic — decrements stock, updates totalCredit)
Transactions: `GET /transactions`, `GET /transactions/:id`
Analytics: `/analytics/{summary,sales-trend,top-products,recent-activity,top-debtors}`
Portal (public): `GET /portal/lookup?phone=...`

## DB tables

- `users`, `sessions` — auth (mandatory for Replit Auth)
- `products`, `customers`, `transactions`, `transaction_items`, `payments`

## Conventions

- Currency: ₹ (INR), formatted with `en-IN` locale via `src/lib/format.ts`.
- All numeric DB columns use Drizzle `numeric` (string at the boundary) — converted to JSON numbers in `artifacts/api-server/src/lib/serializers.ts`.
- Frontend imports API hooks/types only from `@workspace/api-client-react`.
- Auth hook: `useAuth()` from `@workspace/replit-auth-web` (UI never says "Replit").

## Common commands

- `pnpm --filter @workspace/api-spec run codegen` — regenerate hooks/schemas after spec changes
- `pnpm --filter @workspace/db run push --force` — push schema changes to the DB
- `pnpm run typecheck` — full project typecheck
