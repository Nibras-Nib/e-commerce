# JEWELT.shop UI

> **Before building or editing any frontend UI, load the `frontend-design` skill** (`frontend-design:frontend-design`) and follow it alongside this doc. This covers new screens, restyles and component changes. Design decisions it leads to (tokens, type roles, layouts) are recorded here.

The UI is built with **shadcn/ui** on **Tailwind CSS v4**. The storefront takes its visual cues from Shopify storefronts: clean, product-first, lots of whitespace. The products and their photos are the main attraction; the interface stays quiet around them.

This doc covers component conventions, layout patterns and design tokens. Anything marked **TBD** has not been decided yet. Don't invent a value for it in code: decide it, record it here, then build.

## Current setup

What is already configured in the repo:

| Item                 | Value                                                                                      | Where                       |
| -------------------- | ------------------------------------------------------------------------------------------ | --------------------------- |
| shadcn style         | `radix-nova`                                                                               | `client/components.json`    |
| Base color           | `neutral` (grayscale palette, OKLCH values)                                                | `client/src/index.css`      |
| Font                 | Geist Variable for body and UI; Bodoni Moda Variable (`opsz` axis) for `font-heading`      | `client/src/index.css`      |
| Icons                | Lucide (`lucide-react`)                                                                    | `client/components.json`    |
| Theme location       | `@theme inline` and `:root` / `.dark` CSS variables (Tailwind v4 has no `tailwind.config`) | `client/src/index.css`      |
| Installed primitives | `button`                                                                                   | `client/src/components/ui/` |
| Dark mode            | `.dark` variables and `dark:` variant exist; whether the store ships dark mode is **TBD**  | `client/src/index.css`      |
| Routing              | React Router v7 (`react-router`, data mode: `createBrowserRouter` + `RouterProvider`)      | `client/src/App.tsx`        |
| Data table library   | **TBD** (shadcn's data-table recipe uses TanStack Table; not installed)                    |                             |
| Form library         | **React Hook Form** + `@hookform/resolvers/zod`, validating with the shared Zod schemas    | `client/src/features/auth/` |
| Charts               | **TBD** (none installed; shadcn charts use Recharts)                                       |                             |

## Design principles

- **Product first.** Product images are the largest, most prominent element on every storefront page. Chrome (headers, borders, badges) stays minimal.
- **Whitespace over dividers.** Separate sections with spacing before reaching for borders, cards or background fills.
- **Restrained color.** The identity is a jeweler's velvet display tray: peacock velvet, gold and a cool pearl ground (see Color below). Velvet is the primary action and the large brand surfaces (category tray, footer); gold is for the jewelry itself, numerals and link underlines, never body text on pearl.
- **No tracked all-caps labels.** Section headings are sentence case in `font-heading`. The `JEWELT` wordmark is the only uppercase, letterspaced text.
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
- Prices arrive from the API as integer cents (see [database.md](database.md)). Format them with one shared helper; never do money math in components. Currency and locale: **BDT, `en-BD`**, via `formatPrice(cents)` in `client/src/lib/format-price.ts` (whole taka, no decimals).

## Storefront layouts

The storefront shell (`components/layout/`) is a header (logo, navigation, search, account, cart button), the page content in a centered container, and a footer. Container: `mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`. Header is **static** (not sticky): wordmark centered, **Shop** and **My orders** on the left, the account menu and cart icon on the right. The cart icon carries a velvet count badge (units in the cart, from the server's `itemCount`) and an `aria-label` such as "Cart, 3 items". Routes render inside `components/layout/storefront-layout.tsx`.

### Home page

- **Hero:** headline, sub-line and **Shop all jewelry** on the left; the **category tray** on the right (stacked below on mobile). The tray (`features/catalog/category-tray.tsx`) is a velvet panel with six recessed slots, one per category, each holding gold line art (`category-icon.tsx`) and linking to `/products?category=<slug>`. It replaces a separate category strip. The page passes the tray into `Hero` so the two features stay independent.
- **Featured pieces:** the product grid below (horizontal scroll-snap on mobile).
- **How ordering works:** four numbered steps (add to bag, place order, we call to confirm, pay on delivery). Numerals are used because it is a real sequence.
- **Motion:** one load moment only, where the tray pieces settle into their slots (`.tray-piece` in `index.css`), off under `prefers-reduced-motion`.

### Product grid (catalog, collections, search results)

- A responsive CSS grid of `ProductCard`s with generous gaps. Columns per breakpoint: 2 on mobile, 3 at `md`, 4 at `lg`. Gap `gap-4 md:gap-6`.
- `ProductCard`: image on top filling the card width, then product name, then price. No card border or shadow by default; whitespace separates cards.
- Product image aspect ratio: **4:5** (`aspect-[4/5] object-cover`), square corners, on a `bg-muted` backdrop. Hover effect: slight zoom (`group-hover:scale-105`).
- Out-of-stock and sale badges: style **TBD**; they must not cover much of the image.
- Filtering and sorting controls sit above the grid: the category filter is a **velvet ribbon** of chips (the selected one recessed like a tray slot, horizontally scrollable on mobile), with the sort select beside the page heading. Filter, sort and page live in the URL (`/products?category=rings&sort=price-asc&page=2`).
- Cards list the sizes under the price; sold-out sizes are muted and struck through. Single-size products show no size list, only "Sold out" when unavailable.
- **Numbered pagination**, 24 per page: previous/next plus first, last and the current page with its neighbours; the current page is underlined in gold. Empty state: "No <category> yet." with **Show all jewelry**; past the last page: **Back to page 1**.

### Product detail

- Two columns on large screens: **media gallery** on one side, **product info** on the other. Single column on small screens, media first.
- Product info, top to bottom: category breadcrumb, name, price (follows the selected size's price), size selector (one option per `ProductVariant`; sold-out sizes disabled and struck through; "only N left" when 3 or fewer remain), **Add to cart** as the primary button, then description. A single available size is preselected. Quantity is chosen in the cart (cart feature), not here.
- **Add to cart** with no size chosen shows "Choose a size first." and moves focus to the sizes; with every size sold out the button reads **Sold out** and is disabled. Otherwise it adds one of the size to the cart and shows "Adding…" while the request runs. On success a toast (sonner, `<Toaster />` in `StorefrontLayout`) offers **View cart**; on failure (sold out, over the limit) it shows the server's message as an error toast.
- Unknown or archived slugs show "We couldn't find that piece." with **Browse all jewelry**.
- The size selector reflects stock from the API; the client never decides availability on its own.
- Gallery: a 4:5 main image with thumbnails below it (a column beside it on `lg`); clicking a thumbnail swaps the main image. No carousel or zoom yet. The info column is **sticky** on `lg`.

### Cart drawer

**Not built yet.** The cart icon links straight to the cart page for now.

- Opening the cart slides in a drawer built on shadcn `Sheet` from the side of the screen. Side: **TBD**. Adding to cart opens the drawer: **TBD**.
- Contents: list of line items (thumbnail, name, size, unit price, quantity stepper, remove), then subtotal, then a primary **Go to cart** button that opens the cart page, where the order is placed.
- Works the same for guests and signed-in customers: no login prompt anywhere in the shopping flow. Signing in is optional, and a guest cart is merged into the account on login (see [auth.md](auth.md)).
- Quantity changes go to the API; totals shown are the server's numbers. **No optimistic updates:** a line's controls are disabled while its change is on its way, and the cart re-renders from the server's response.
- Empty state: short message and a link back to shopping.

### Cart page and order form

Payment is **cash on delivery** only for now, so there is no payment step: the cart page **is** the checkout. Customers review their items and submit their contact details, and the support team calls them to confirm before shipping (flow in [database.md](database.md), payments in [payments.md](payments.md)). Show "Cash on delivery" as the payment method on the form and the confirmation. Don't show SSLCommerz anywhere until it's built.

- Two columns on large screens: **cart lines and order summary** (line items with quantity controls, subtotal, shipping, total) and the **order form**. On small screens the cart lines come first, then the form.
- Order form fields: **name**, **phone**, optional **email**, **shipping address** (multi-line), optional **note**. Signed-in customers get their name and email prefilled. Saved addresses: **TBD**.
- Explain the next step right above the submit button: "We'll call you on this number to confirm your order before we ship it. You pay in cash when it arrives."
- Cart lines (`features/cart/`): thumbnail, name (links to the product), size, unit price, line total, a − / + stepper and **Remove**. The stepper's `+` stops at the line's `maxQuantity` and `−` at 1.
  - A line whose stock dropped below its quantity says "Only N available in this size." with a **Change to N** button.
  - A sold-out or archived line is greyed out with "No longer available. Remove it to place your order."
  - **Place order** stays disabled until every line is fine (`canCheckout`).
- The order summary (subtotal, delivery "Free", payment "Cash on delivery", total) sits on a **velvet panel** with gold type. The confirmation's order number uses the same treatment.
- Submit button: **Place order**. Disable it while submitting so a double click can't place two orders.
- Fields validate with the Zod schemas from `@ecommerce/shared`, so client and server agree on the rules. Phone numbers are Bangladeshi mobiles such as `01712345678` (see [api.md](api.md)). The server recomputes all totals.
- Errors show inline next to the field, plus a summary at the top for server errors such as "out of stock" or "too many orders, try again later".
- After success, show an **order confirmation** view: the unique order ID (`orderNumber`), items, total, the phone number we'll call, and what happens next. Make the order ID prominent, since customers quote it on support calls. Signed-in customers can also find the order in their order history.

### Guest orders after checkout

- Guests **can't track or reopen past orders**: there is no order lookup page and no guest order history. The confirmation view is the only time a guest sees the order, so it shows the order ID prominently and suggests noting it down.
- The confirmation invites guests to create an account, below **Keep shopping**: "Create an account to see your future orders in one place." An order placed as a guest is not attached to an account created later.
- Signed-in customers find all their orders under **My orders**. Their confirmation has a **Track this order** button that opens the order.

### My orders (signed-in customers)

- **Header button.** Signed in, **My orders** is a link to `/orders`, underlined when active, like **Shop**. Below `sm` it's a `Package` icon with an `aria-label`. For a guest, or while the session is being checked, it's shown **disabled** (muted, `aria-disabled`, not a link) in a focusable span. A tooltip on hover or keyboard focus reads "Sign in or create an account to track your orders." (shadcn `Tooltip`).
- **Route guard.** `/orders` and `/orders/:orderNumber` render only for signed-in users (`features/orders/require-signed-in.tsx`). A guest is sent to `/login?redirect=…` and comes back afterwards. This is display only: the API's `requireAuth` protects the data.
- **List** (`/orders`, newest first):
  - A hairline-divided list. Each row links to the order and shows "Order 1042", the date ("5 Dec 2026"), the piece count, the payment method, the total and a status pill.
  - 10 per page, with **Newer** / **Older** and "Page N of M".
  - Empty state: "You haven't placed an order yet." with **Browse jewelry**.
- **Detail** (`/orders/:orderNumber`):
  - **Back to my orders**, then the order number and status pill, and the date placed.
  - A four-step progress bar: Placed → Confirmed → On the way → Delivered. Cancelled orders show a short note instead.
  - The items, with thumbnail and product link only while the piece is still for sale, then the delivery details.
  - A velvet panel with subtotal, delivery, payment method, payment status (with the paid date once paid) and total.
  - An unknown number, or one from another account, shows "We couldn't find that order."
- **Customer wording for statuses** (`features/orders/order-labels.ts`):
  - Order: Awaiting confirmation, Confirmed, On the way, Delivered, Cancelled (and Paid, for future online payments).
  - Payment: Not paid yet, Paid, Payment failed, Refunded. Method: Cash on delivery.
- **Storefront status colors.**
  - Awaiting confirmation: a gold-deep outline.
  - Confirmed and On the way: a velvet outline.
  - Delivered: filled velvet with gold-soft text.
  - Cancelled: muted, struck through.
- **Cart page link.** Signed-in users see **View my orders** in the cart page's heading row, in the cart, empty and confirmation states. Guests don't see it.

## Admin layouts

The admin area is a separate shell (`components/layout/admin-layout.tsx`): a **velvet sidebar** for navigation (shadcn `Sidebar`; the layout overrides the `--sidebar-*` variables with `--velvet-deep`, gold-soft text and a thin gold bar on the active item, so the storefront's tokens are untouched) and a content area with a page header (Bodoni title, short description, primary action). On phones the sidebar becomes a sheet opened from a top bar. Admins reach it from **Admin** in the account dropdown. Admin routes live under **`/admin`** (route list and guard rules in [admin.md](admin.md)). On the client, admin routes and navigation are shown only when the user from `GET /api/v1/auth/me` has `role === 'ADMIN'`; this is display-only (see [auth.md](auth.md)) (the server enforces the role regardless; see [database.md](database.md)). Admin is denser than the storefront: smaller spacing and more data per screen is fine.

### Data tables (orders, products, customers)

- Built from shadcn `Table`, server-paginated (20 per page) with the shared `components/admin/table-pager.tsx` ("Showing 21–40 of 132", Previous / Next). No data-table library yet.
- Toolbar above the table: quick-view pills (selected pill is filled velvet) and a search box. Filters live in the URL, so a view can be bookmarked. Bulk actions: **TBD**.
- Row click opens the detail view; the first cell is also a real link, for keyboard and middle-click. Numbers use `tabular-nums` and are right-aligned.
- Order status pills use the storefront's logic with staff wording: **Pending** gold (needs a call), Processing / Shipped velvet outline, **Delivered** filled velvet, Cancelled muted and struck through. Payment: Not paid muted, **Paid** gold-soft fill, and **Cash due** (delivered, unpaid COD) gold, so cash to reconcile stands out.
- **Orders table** columns: order, placed (date and time), customer (name, Guest tag, `tel:` phone), items, total, payment method, payment status, order status. Quick views: All orders, Awaiting call (PENDING, oldest first), Processing, Shipped, Delivered cash due, Cancelled.
- **Products table** columns: card photo, name and slug, category, price, sizes, in stock (red when an in-store product has none), In store / Hidden, updated. Filters: visibility pills, category select, search by name, slug or SKU.
- **Support order queue:** the default orders view lists `PENDING` orders oldest first, showing order number, contact name, a tap-to-call phone link (`tel:`), item count, total and time since placed. Guest orders are marked as guest.
- **Order detail (support):** contact details, shipping address, customer note, items, an editable internal support note, the payment method and payment status, and actions that match the allowed transitions (Start processing, Ship, Mark delivered, Cancel) plus **Mark payment received** for delivered COD orders. Order status and payment status show as two separate badges. Cancel asks for confirmation with an `AlertDialog`, since it releases reserved stock.
- Loading uses `Skeleton` rows; empty and error states have their own message.

### Forms (product editor, settings)

- Built from shadcn form primitives (`Field`/`Form`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`), library **TBD**.
- Validation reuses the Zod schemas from `@ecommerce/shared`.
- Group related fields into sections with a heading and short description. Layout of sections (stacked vs label-left/field-right): **TBD**.
- Prices are entered in taka and converted to cents before sending (`features/admin-products/money.ts`). On create, size rows (size, SKU, stock, optional price) are part of the form; on the edit page each size is its own inline row with Save, and stock saves with `expectedStock` so a sale made meanwhile shows up as a conflict instead of being overwritten.
- Sections sit label-left / fields-right on wide screens (a 14rem description column), stacked on narrow ones. The save button sits at the bottom, right-aligned, under a rule.
- **Product editor** (`/admin/products/:id`): header with name, In store / Hidden, View in store, and Hide from store / Show in store; then Photos, Sizes and stock, and Details.
- **Photo manager:** an upload row (file, required description, Upload) above a grid of photos in order. The first is labelled **Card photo**. Each card has an inline description field, Move earlier / Move later arrow buttons (keyboard-friendly, instead of drag), Make card photo, and Delete with an `AlertDialog`. The browser checks type and the 8 MB limit before uploading.
- Destructive actions (cancel an order, remove a size, delete a photo, hide a product) confirm with an `AlertDialog`.

### Stat cards (dashboard)

- A row of `Card`s at the top of the dashboard, one metric each: label, value, and optional change versus the previous period.
- Metrics: the basic set defined in [admin.md](admin.md) (orders awaiting a call, orders today, revenue, delivered-but-unpaid COD, low stock). Charts below the cards: **TBD**.
- Money values use the shared price formatter; numbers are right-aligned or tabular (`tabular-nums`) where they're compared.

## Design tokens

Tokens live in `client/src/index.css`: CSS variables in `:root` / `.dark`, exposed to Tailwind through `@theme inline`. Change a token there, never by hard-coding values in components. When a TBD below is decided, add the value to `@theme` and update this table.

### Type scale

| Token / class                          | Value                                                                                                    | Status                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `font-sans`                            | `'Geist Variable', sans-serif`                                                                           | Decided                                                   |
| `font-heading`                         | `'Bodoni Moda Variable'`, serif                                                                          | Decided: headings, product names, wordmark, step numerals |
| Size scale (`text-xs` … `text-9xl`)    | Tailwind defaults                                                                                        | In use as default; custom scale **TBD**                   |
| Product name in grid                   | `font-heading text-lg font-medium`                                                                       | Decided                                                   |
| Product name on detail page            | **TBD**                                                                                                  |                                                           |
| Price                                  | `text-sm text-muted-foreground tabular-nums`                                                             | Decided                                                   |
| Page headings (h1–h3)                  | Home h1 `font-heading clamp(3rem,9vw,6.5rem)`, `opsz` 96; section h2 `font-heading text-3xl md:text-4xl` | Decided (storefront)                                      |
| Body text                              | **TBD**                                                                                                  |                                                           |
| Font weights in use                    | **TBD**                                                                                                  |                                                           |
| Letter spacing / line height overrides | **TBD**                                                                                                  |                                                           |

### Spacing

| Token / class                    | Value                                 | Status            |
| -------------------------------- | ------------------------------------- | ----------------- |
| Spacing base (`--spacing`)       | Tailwind default (`0.25rem` per step) | In use as default |
| Page container max width         | `max-w-7xl` (80rem)                   | Decided           |
| Page side padding per breakpoint | `px-4 sm:px-6 lg:px-8`                | Decided           |
| Gap between storefront sections  | `py-16 md:py-24`                      | Decided           |
| Product grid gap                 | `gap-4 md:gap-6`                      | Decided           |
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
| Product image corners | Square (no radius)          |                                           |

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

Brand tokens (decided), exposed as Tailwind colors (`bg-velvet`, `text-gold`, …):

| Token           | Value                    | Use                                                       |
| --------------- | ------------------------ | --------------------------------------------------------- |
| `--velvet`      | `oklch(0.34 0.045 192)`  | Category tray surface; also `--primary` (primary buttons) |
| `--velvet-deep` | `oklch(0.27 0.035 192)`  | Tray slots, footer                                        |
| `--gold`        | `oklch(0.73 0.1 80)`     | Jewelry line art on velvet, tray rim                      |
| `--gold-soft`   | `oklch(0.86 0.07 85)`    | Text on velvet (tray labels, footer wordmark)             |
| `--gold-deep`   | `oklch(0.55 0.09 75)`    | Gold on pearl: link underlines, step numerals, focus ring |
| `--background`  | `oklch(0.952 0.006 125)` | Pearl page ground                                         |
| `--foreground`  | `oklch(0.22 0.015 190)`  | Ink                                                       |

Still **TBD**: success/warning colors for statuses, sale-price color.

## Open decisions

A summary of the TBDs above, to settle before building the relevant screens:

- Data table library; charts.
- Dark mode for the storefront and/or admin.
- Sale-price color.
- Remaining type roles (product detail name, body sizes).
- Container width, side padding, section and grid spacing.
- Cart drawer side and auto-open on add (the drawer isn't built yet).
- Order form: saved addresses.
