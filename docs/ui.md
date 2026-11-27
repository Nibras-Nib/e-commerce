# JEWELT.shop UI

The UI is built with **shadcn/ui** on **Tailwind CSS v4**. The storefront takes its visual cues from Shopify storefronts: clean, product-first, lots of whitespace. The products and their photos are the main attraction; the interface stays quiet around them.

This doc covers component conventions, layout patterns and design tokens. Anything marked **TBD** has not been decided yet. Don't invent a value for it in code: decide it, record it here, then build.

## Current setup

What is already configured in the repo:

| Item                 | Value                                                                                      | Where                       |
| -------------------- | ------------------------------------------------------------------------------------------ | --------------------------- |
| shadcn style         | `radix-nova`                                                                               | `client/components.json`    |
| Base color           | `neutral` (grayscale palette, OKLCH values)                                                | `client/src/index.css`      |
| Font                 | Geist Variable for body and headings (`--font-heading` = `--font-sans`)                    | `client/src/index.css`      |
| Icons                | Lucide (`lucide-react`)                                                                    | `client/components.json`    |
| Theme location       | `@theme inline` and `:root` / `.dark` CSS variables (Tailwind v4 has no `tailwind.config`) | `client/src/index.css`      |
| Installed primitives | `button`                                                                                   | `client/src/components/ui/` |
| Dark mode            | `.dark` variables and `dark:` variant exist; whether the store ships dark mode is **TBD**  | `client/src/index.css`      |
| Routing              | **TBD** (no router installed yet)                                                          |                             |
| Data table library   | **TBD** (shadcn's data-table recipe uses TanStack Table; not installed)                    |                             |
| Form library         | **TBD** (shadcn's form recipe uses React Hook Form + Zod resolver; not installed)          |                             |
| Charts               | **TBD** (none installed; shadcn charts use Recharts)                                       |                             |

## Design principles

- **Product first.** Product images are the largest, most prominent element on every storefront page. Chrome (headers, borders, badges) stays minimal.
- **Whitespace over dividers.** Separate sections with spacing before reaching for borders, cards or background fills.
- **Restrained color.** The palette is neutral. Color is reserved for meaning: the primary action, destructive actions, status. Brand accent color: **TBD**.
- **Consistent tokens.** Use theme tokens (`bg-background`, `text-muted-foreground`, `rounded-lg`, the spacing scale), never raw hex values or one-off pixel sizes.
- **Accessible by default.** Keep the Radix primitives' keyboard and focus behavior; every interactive element has a visible focus ring, and every image has meaningful `alt` text (decorative ones get `alt=""`).

## Component conventions

### Where things live

```
client/src/
├── components/
│   ├── ui/            # shadcn primitives: Button, Input, Sheet, Table, …
│   └── layout/        # App-wide shells: storefront header/footer, admin sidebar
├── features/
│   └── [feature]/     # catalog/, cart/, checkout/, auth/, admin-orders/, …
└── pages/             # One component per route; composes features
```

### shadcn primitives (`components/ui/`)

- Add primitives with the CLI from `client/`: `npx shadcn@latest add <component>`. Don't hand-write a primitive shadcn already provides.
- Primitives are **generic**. They know nothing about products, carts or orders, and never fetch data.
- Treat generated files as owned code, but keep edits small. Prefer adding a **variant** with `cva` (e.g. a new `Button` size) over forking a primitive or overriding it with long class lists at every call site.
- File names stay as shadcn generates them (kebab-case, e.g. `dropdown-menu.tsx`).
- ESLint's react-refresh rule is off for this folder, since primitives export variants alongside components.

### Feature components (`features/[feature]/`)

- A feature component **composes primitives** into something domain-specific: `ProductCard` is built from an image, text and `Button`; `CartDrawer` is built from `Sheet`, a list of `CartLineItem`s and a `Button`.
- Feature components own their data needs: API calls and hooks live in the same feature folder.
- Style through props and variants first, then `className` with `cn()` for layout-level tweaks (spacing, grid placement). Don't restyle a primitive's internals from the outside.
- A component used by two or more features moves to `components/` (or `components/layout/` if it's a page shell). Features don't import from each other.
- Files are kebab-case, components PascalCase: `ProductCard` lives in `features/catalog/product-card.tsx`.

```tsx
// features/catalog/product-card.tsx
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ProductCard({ product, className }: ProductCardProps): JSX.Element {
  return (
    <article className={cn('group flex flex-col gap-3', className)}>
      {/* image, name, price, quick add */}
    </article>
  );
}
```

### Pages (`pages/`)

- One component per route. A page arranges features inside a layout shell and stays thin: no data fetching logic of its own beyond reading route params.

### Shared rules

- Merge classes with `cn()` from `@/lib/utils`. Prettier sorts Tailwind classes, including inside `cn()` and `cva()` calls.
- Icons come from Lucide only. Icon-only buttons need an `aria-label`.
- Prices arrive from the API as integer cents (see [database.md](database.md)). Format them with one shared helper; never do money math in components. Currency and locale: **TBD**.

## Storefront layouts

The storefront shell (`components/layout/`) is a header (logo, navigation, search, account, cart button), the page content in a centered container, and a footer. Container max width and side padding: **TBD**. Header behavior on scroll (static vs sticky): **TBD**.

### Product grid (catalog, collections, search results)

- A responsive CSS grid of `ProductCard`s with generous gaps. Columns per breakpoint: **TBD**.
- `ProductCard`: image on top filling the card width, then product name, then price. No card border or shadow by default; whitespace separates cards.
- Product image aspect ratio: **TBD** (must be one consistent ratio across the grid). Hover effect (second image, slight zoom, none): **TBD**.
- Out-of-stock and sale badges: style **TBD**; they must not cover much of the image.
- Filtering and sorting controls sit above the grid. Filters in a sidebar vs a `Sheet` on mobile: **TBD**.
- Pagination vs "load more" vs infinite scroll: **TBD**.

### Product detail

- Two columns on large screens: **media gallery** on one side, **product info** on the other. Single column on small screens, media first.
- Product info, top to bottom: name, price, size selector (one option per `ProductVariant`; sold-out sizes shown disabled), quantity, **Add to cart** as the primary button, then description.
- The size selector reflects stock from the API; the client never decides availability on its own.
- Gallery behavior (thumbnails, carousel, zoom): **TBD**. Whether the info column is sticky while scrolling: **TBD**.

### Cart drawer

- Opening the cart slides in a drawer built on shadcn `Sheet` from the side of the screen. Side: **TBD**. Adding to cart opens the drawer: **TBD**.
- Contents: list of line items (thumbnail, name, size, unit price, quantity stepper, remove), then subtotal, then a primary **Go to cart** button that opens the cart page, where the order is placed.
- Works the same for guests and signed-in customers: no login prompt anywhere in the shopping flow. Signing in is optional, and a guest cart is merged into the account on login (see [auth.md](auth.md)).
- Quantity changes go to the API; totals shown are the server's numbers. Optimistic updates: **TBD**.
- Empty state: short message and a link back to shopping.

### Cart page and order form

Payment is **cash on delivery** only for now, so there is no payment step: the cart page **is** the checkout. Customers review their items and submit their contact details, and the support team calls them to confirm before shipping (flow in [database.md](database.md), payments in [payments.md](payments.md)). Show "Cash on delivery" as the payment method on the form and the confirmation. Don't show SSLCommerz anywhere until it's built.

- Two columns on large screens: **cart lines and order summary** (line items with quantity controls, subtotal, shipping, total) and the **order form**. On small screens the cart lines come first, then the form.
- Order form fields: **name**, **phone**, optional **email**, **shipping address** (multi-line), optional **note**. Signed-in customers get their name and email prefilled. Saved addresses: **TBD**.
- Explain the next step right above the submit button, e.g. "Our team will call you on this number to confirm your order before shipping." Exact wording: **TBD**.
- Submit button: **Place order**. Disable it while submitting so a double click can't place two orders.
- Fields validate with the Zod schemas from `@ecommerce/shared`, so client and server agree on the rules. Phone format rules: **TBD**. The server recomputes all totals.
- Errors show inline next to the field, plus a summary at the top for server errors such as "out of stock" or "too many orders, try again later".
- After success, show an **order confirmation** view: the unique order ID (`orderNumber`), items, total, the phone number we'll call, and what happens next. Make the order ID prominent, since customers quote it on support calls. Signed-in customers can also find the order in their order history.

### Guest orders after checkout

- Guests **can't track or reopen past orders**: there is no order lookup page and no guest order history. The confirmation view is the only time a guest sees the order, so it shows the order ID prominently and suggests noting it down.
- The confirmation can invite guests to create an account so future orders appear in an order history. Wording and placement: **TBD**.
- Signed-in customers find all their orders in their account's order history.

## Admin layouts

The admin area is a separate shell: a **sidebar** for navigation (shadcn `Sidebar`, which the existing `--sidebar-*` tokens already style) and a content area with a page header (title, primary action). Admin routes live under **`/admin`** (route list and guard rules in [admin.md](admin.md)). On the client, admin routes and navigation are shown only when the user from `GET /api/v1/auth/me` has `role === 'ADMIN'`; this is display-only (see [auth.md](auth.md)) (the server enforces the role regardless; see [database.md](database.md)). Admin is denser than the storefront: smaller spacing and more data per screen is fine.

### Data tables (orders, products, customers)

- Built from shadcn `Table` following shadcn's data-table pattern (library **TBD**, see setup above).
- Toolbar above the table: search, filters (e.g. order status), bulk actions.
- Columns are sortable where the API supports it. Row click opens the detail view; row actions live in a `DropdownMenu` at the end of the row.
- Pagination below the table, driven by the server. Page size: **TBD**.
- Statuses (order status, stock levels) render as `Badge`s. Status-to-color mapping: **TBD**.
- **Support order queue:** the default orders view lists `PENDING` orders oldest first, showing order number, contact name, a tap-to-call phone link (`tel:`), item count, total and time since placed. Guest orders are marked as guest.
- **Order detail (support):** contact details, shipping address, customer note, items, an editable internal support note, the payment method and payment status, and actions that match the allowed transitions (Start processing, Ship, Mark delivered, Cancel) plus **Mark payment received** for delivered COD orders. Order status and payment status show as two separate badges. Cancel asks for confirmation with an `AlertDialog`, since it releases reserved stock.
- Loading uses `Skeleton` rows; empty and error states have their own message.

### Forms (product editor, settings)

- Built from shadcn form primitives (`Field`/`Form`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`), library **TBD**.
- Validation reuses the Zod schemas from `@ecommerce/shared`.
- Group related fields into sections with a heading and short description. Layout of sections (stacked vs label-left/field-right): **TBD**.
- Prices are entered in currency units and converted to cents before sending. Variant rows (size, SKU, stock, price override) are edited inline in the product form.
- Save and cancel actions: placement (bottom vs sticky bar) **TBD**. Destructive actions confirm with an `AlertDialog`.

### Stat cards (dashboard)

- A row of `Card`s at the top of the dashboard, one metric each: label, value, and optional change versus the previous period.
- Metrics: the basic set defined in [admin.md](admin.md) (orders awaiting a call, orders today, revenue, delivered-but-unpaid COD, low stock). Charts below the cards: **TBD**.
- Money values use the shared price formatter; numbers are right-aligned or tabular (`tabular-nums`) where they're compared.

## Design tokens

Tokens live in `client/src/index.css`: CSS variables in `:root` / `.dark`, exposed to Tailwind through `@theme inline`. Change a token there, never by hard-coding values in components. When a TBD below is decided, add the value to `@theme` and update this table.

### Type scale

| Token / class                          | Value                          | Status                                  |
| -------------------------------------- | ------------------------------ | --------------------------------------- |
| `font-sans`                            | `'Geist Variable', sans-serif` | Decided                                 |
| `font-heading`                         | Same as `font-sans`            | Decided (separate heading font **TBD**) |
| Size scale (`text-xs` … `text-9xl`)    | Tailwind defaults              | In use as default; custom scale **TBD** |
| Product name in grid                   | **TBD**                        |                                         |
| Product name on detail page            | **TBD**                        |                                         |
| Price                                  | **TBD**                        |                                         |
| Page headings (h1–h3)                  | **TBD**                        |                                         |
| Body text                              | **TBD**                        |                                         |
| Font weights in use                    | **TBD**                        |                                         |
| Letter spacing / line height overrides | **TBD**                        |                                         |

### Spacing

| Token / class                    | Value                                 | Status            |
| -------------------------------- | ------------------------------------- | ----------------- |
| Spacing base (`--spacing`)       | Tailwind default (`0.25rem` per step) | In use as default |
| Page container max width         | **TBD**                               |                   |
| Page side padding per breakpoint | **TBD**                               |                   |
| Gap between storefront sections  | **TBD**                               |                   |
| Product grid gap                 | **TBD**                               |                   |
| Admin content spacing            | **TBD**                               |                   |

### Radius

| Token                 | Value                       | Status                                    |
| --------------------- | --------------------------- | ----------------------------------------- |
| `--radius`            | `0.625rem`                  | Decided (shadcn default; revisit **TBD**) |
| `rounded-sm`          | `calc(var(--radius) * 0.6)` | Decided                                   |
| `rounded-md`          | `calc(var(--radius) * 0.8)` | Decided                                   |
| `rounded-lg`          | `var(--radius)`             | Decided                                   |
| `rounded-xl`          | `calc(var(--radius) * 1.4)` | Decided                                   |
| `rounded-2xl`         | `calc(var(--radius) * 1.8)` | Decided                                   |
| `rounded-3xl`         | `calc(var(--radius) * 2.2)` | Decided                                   |
| `rounded-4xl`         | `calc(var(--radius) * 2.6)` | Decided                                   |
| Product image corners | **TBD** (square vs rounded) |                                           |

### Breakpoints

| Token              | Value            | Status                   |
| ------------------ | ---------------- | ------------------------ |
| `sm`               | `40rem` (640px)  | Tailwind default, in use |
| `md`               | `48rem` (768px)  | Tailwind default, in use |
| `lg`               | `64rem` (1024px) | Tailwind default, in use |
| `xl`               | `80rem` (1280px) | Tailwind default, in use |
| `2xl`              | `96rem` (1536px) | Tailwind default, in use |
| Custom breakpoints | **TBD**          |                          |

Design mobile first: unprefixed classes are the mobile layout, and `sm:`/`md:`/`lg:` add to it.

### Color

The `neutral` palette and semantic tokens (`background`, `foreground`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `chart-1`–`5`, `sidebar-*`) are defined in `index.css`. Always use the semantic class (`bg-primary`, `text-muted-foreground`), never a raw color.

Still **TBD**: brand accent color, success/warning colors for statuses, sale-price color.

## Open decisions

A summary of the TBDs above, to settle before building the relevant screens:

- Routing library; form library; data table library; charts.
- Dark mode for the storefront and/or admin.
- Brand accent and status colors.
- Type roles (product name, price, headings, body) and any custom scale or heading font.
- Container width, side padding, section and grid spacing.
- Product image aspect ratio, corners and hover effect; grid columns per breakpoint.
- Catalog filters placement and pagination style.
- Product gallery behavior and sticky info column.
- Cart drawer side, auto-open on add, optimistic updates.
- Order form: saved addresses, phone format rules, wording of the next-step message.
- Currency and locale for price formatting.
- Admin page size, status colors, form section layout.
