# Vario CRM v2

Fresh rebuild of the Vario CRM dashboard. TypeScript, Tailwind v4, shadcn-style primitives, Lovable/Linear/Vercel design language.

## Run

```bash
cd vario-crm-v2
npm install
npm run dev
```

Opens on **http://localhost:3001** (port 3000 left for the v1 project).

## Stack

- **React 19** + **TypeScript 5** + **Vite 8**
- **Tailwind CSS v4** (CSS-variable-driven theme via `@theme inline`)
- **Radix UI** primitives (Slot, Dialog, Popover, Tooltip, Tabs, Select, DropdownMenu)
- **class-variance-authority** + **clsx** + **tailwind-merge** for component variants
- **Recharts** for charts
- **Lucide React** (latest, 0.469) for icons
- **React Router 7**

## Architecture

```
src/
├── app/                      # Route-level pages (Dashboard, etc.)
├── components/
│   ├── ui/                   # shadcn-style primitives (Button, Card, Badge, Input)
│   └── layout/               # AppShell, Sidebar, Topbar
├── features/                 # Composed feature components (per domain)
│   └── dashboard/            # StatCard, TrendChart, RecentConversations, …
├── data/                     # Mock data (will be swapped for Supabase calls)
├── hooks/                    # Custom hooks (TBD)
├── lib/utils.ts              # `cn()`, formatters, fallbacks
├── styles/globals.css        # Theme tokens (light + dark) + reset
├── types/index.ts            # Shared TS types
└── main.tsx                  # Entry + router
```

## Design tokens

All colors live in `src/styles/globals.css` as CSS variables on `:root` (light) and `.dark` (override).

- Brand: indigo `#6366F1`
- Surfaces: `#FAFAF9` warm off-white / `#FFFFFF` cards
- Soft pastel KPI accents: emerald · blue · amber · purple · rose
- Hairline borders only (`#E7E5E4`), 12px card radius

## Theme switch

Toggle the `dark` class on `<html>`. The Topbar Sun/Moon button does this and persists to `localStorage`.

## Status of port

- ✅ Foundation, theme, layout, sidebar, topbar
- ✅ Dashboard page (KPIs, area chart, recent conversations, top products bar, orders table)
- ⏳ Messenger / Alerts / Orders / Map / Customers / Analytics / Inventory / Pages / Users / Sandbox / Database / Settings
  → all currently render a clean Placeholder card. Port them one at a time.

## Next steps

1. Hook up Supabase by copying `src/lib/supabase.js` from the v1 project and converting to TypeScript.
2. Replace `src/data/mock.ts` imports with real Supabase queries (or keep the file as fallback when RLS blocks).
3. Build out each placeholder page following the Dashboard pattern.
