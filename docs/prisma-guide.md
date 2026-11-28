# Prisma ব্যবহারের গাইড (এই প্রজেক্টের জন্য)

এই গাইডটা তাদের জন্য, যারা প্রথমবার Prisma ব্যবহার করছেন। এখানে ধাপে ধাপে দেখানো হয়েছে কীভাবে মডেল (model) আর স্কিমা (schema) লিখতে হয়, কীভাবে মাইগ্রেশন (migration) চালাতে হয়, আর কোন কাজে কোন কমান্ড লাগে।

> **আগে যা করা থাকতে হবে:** ডাটাবেস কানেকশন সেটআপ শেষ হতে হবে। না হলে আগে [database-setup.md](database-setup.md) দেখুন। ডাটা মডেলের পুরো নিয়মকানুন আছে [database.md](database.md)-তে।

---

## ১. Prisma আসলে কী?

Prisma হলো একটা **ORM** (Object-Relational Mapping)। সহজ কথায়, SQL না লিখে TypeScript কোড দিয়েই PostgreSQL ডাটাবেসের সাথে কাজ করার একটা টুল।

Prisma-র তিনটা অংশ:

| অংশ                | কাজ                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| **Prisma Schema**  | `schema.prisma` ফাইল। এখানে লিখবেন ডাটাবেসে কোন কোন টেবিল থাকবে, প্রতিটা টেবিলে কোন কলাম থাকবে।         |
| **Prisma Migrate** | স্কিমা বদলালে সেই পরিবর্তন SQL ফাইল (মাইগ্রেশন) বানিয়ে ডাটাবেসে প্রয়োগ করে।                             |
| **Prisma Client**  | স্কিমা থেকে তৈরি হওয়া TypeScript কোড, যেটা দিয়ে কোডে কুয়েরি করবেন (`prisma.product.findMany()`)।     |

মূল ধারণাটা হলো: **স্কিমা ফাইলই আসল সত্য।** আগে স্কিমায় পরিবর্তন করবেন, তারপর Prisma সেটা ডাটাবেস আর TypeScript কোডে পৌঁছে দেবে।

---

## ২. এই প্রজেক্টে Prisma-র ফাইলগুলো কোথায়

```
server/
├── prisma.config.ts            # Prisma CLI-র সেটিংস: স্কিমা কোথায়, মাইগ্রেশন কোথায়, DATABASE_URL
├── .env                        # DATABASE_URL (গোপন, কখনো commit করবেন না)
├── prisma/
│   ├── schema.prisma           # মডেল লেখার জায়গা (এখানেই সবচেয়ে বেশি কাজ করবেন)
│   ├── migrations/             # Prisma-র বানানো SQL মাইগ্রেশন (commit করতে হবে)
│   └── seed.ts                 # শুরুর ডাটা (প্রথম admin, স্যাম্পল প্রোডাক্ট)। এখনো বানানো হয়নি
└── src/
    ├── generated/prisma/       # Prisma Client (অটো-জেনারেটেড, হাতে এডিট করবেন না, commit হয় না)
    └── lib/prisma.ts           # একটাই PrismaClient, পুরো সার্ভার এটা ব্যবহার করে
```

**মনে রাখবেন:** সব `npx prisma ...` কমান্ড **`server/` ফোল্ডার থেকে** চালাতে হবে, কারণ `prisma.config.ts` ওখানে আছে। আর `npm install` সবসময় **রিপোর রুট** থেকে।

```bash
cd server
```

---

## ৩. পুরো কাজের ধারা (সবচেয়ে গুরুত্বপূর্ণ অংশ)

যখনই ডাটাবেসে কিছু বদলাতে চাইবেন (নতুন টেবিল, নতুন কলাম, কলাম মুছে ফেলা), প্রতিবার এই ধাপগুলো এই ক্রমে করবেন:

```
১. schema.prisma এডিট করুন
        ↓
২. npx prisma format              (ফাইল সাজানো + ভুল ধরা)
        ↓
৩. npx prisma migrate dev --name <নাম>   (SQL মাইগ্রেশন বানানো + ডাটাবেসে প্রয়োগ)
        ↓
৪. npx prisma generate            (TypeScript Client আপডেট)
        ↓
৫. কোডে নতুন মডেল ব্যবহার করুন
        ↓
৬. schema.prisma + migrations/ ফোল্ডার commit করুন
```

> ⚠️ **Prisma 7-এর একটা বড় পরিবর্তন:** আগের ভার্সনে `migrate dev` নিজে থেকেই `generate` চালাত। **Prisma 7-এ আর চালায় না।** তাই ধাপ ৪ (`npx prisma generate`) কখনো বাদ দেবেন না। বাদ দিলে কোডে নতুন মডেল (যেমন `prisma.product`) খুঁজে পাওয়া যাবে না।

---

## ৪. কোন কমান্ড কখন ব্যবহার করবেন

| কখন                                                       | কমান্ড                                                  |
| --------------------------------------------------------- | ------------------------------------------------------- |
| স্কিমা লেখার পর ফাইল সাজাতে ও ভুল ধরতে                       | `npx prisma format`                                     |
| শুধু ভুল আছে কিনা দেখতে                                      | `npx prisma validate`                                   |
| ডাটাবেস কানেকশন ও মাইগ্রেশনের অবস্থা দেখতে                     | `npx prisma migrate status`                             |
| স্কিমা বদলের পর মাইগ্রেশন বানাতে ও প্রয়োগ করতে (ডেভেলপমেন্টে)    | `npx prisma migrate dev --name <নাম>`                   |
| মাইগ্রেশন বানাতে কিন্তু এখনই প্রয়োগ না করতে (হাতে SQL যোগ করার জন্য) | `npx prisma migrate dev --create-only --name <নাম>`     |
| স্কিমা বা মাইগ্রেশনের পর TypeScript Client আপডেট করতে          | `npx prisma generate`                                   |
| শুরুর ডাটা (seed) ঢোকাতে                                     | `npx prisma db seed`                                    |
| ব্রাউজারে ডাটা দেখতে ও এডিট করতে                              | `npx prisma studio`                                     |
| লোকাল ডাটাবেস পুরো মুছে নতুন করে সব মাইগ্রেশন চালাতে           | `npx prisma migrate reset` (⚠️ সব ডাটা মুছে যাবে)       |
| প্রোডাকশন/সার্ভারে মাইগ্রেশন প্রয়োগ করতে                        | `npx prisma migrate deploy`                             |

**যে কমান্ড এই প্রজেক্টে ব্যবহার করবেন না:**

- `npx prisma db push`: এটা মাইগ্রেশন ফাইল ছাড়াই সরাসরি ডাটাবেস বদলে দেয়। এতে মাইগ্রেশনের ইতিহাস থাকে না, আর হাতে লেখা CHECK constraint মুছে যেতে পারে। শেয়ার করা বা প্রোডাকশন ডাটাবেসে **কখনোই না।**
- প্রোডাকশনে `migrate dev` বা `migrate reset`: এগুলো শুধু লোকাল ডেভেলপমেন্টের জন্য। প্রোডাকশনে শুধু `migrate deploy`।

---

## ৫. মডেল কীভাবে লিখবেন

### ৫.১ মডেল মানে কী

`schema.prisma`-তে প্রতিটা `model` মানে ডাটাবেসের একটা **টেবিল**, আর মডেলের প্রতিটা লাইন মানে একটা **কলাম**।

```prisma
model Product {
  id   String @id @default(uuid()) @db.Uuid
  name String
}
```

প্রতিটা লাইনের তিনটা অংশ: **ফিল্ডের নাম** (`name`), **টাইপ** (`String`), আর **অ্যাট্রিবিউট** (`@id`, `@default(...)`, যেগুলো `@` দিয়ে শুরু)।

### ৫.২ সাধারণ টাইপগুলো

| Prisma টাইপ | মানে                    | উদাহরণ                          |
| ----------- | ----------------------- | ------------------------------- |
| `String`    | লেখা (টেক্সট)            | নাম, slug, ইমেইল                 |
| `Int`       | পূর্ণসংখ্যা               | স্টক, দাম (পয়সায়)                |
| `Boolean`   | true / false            | `isActive`                      |
| `DateTime`  | তারিখ ও সময়              | `createdAt`                     |
| `String?`   | `?` মানে ফাঁকা থাকতে পারে (null) | ঐচ্ছিক নোট                  |
| `Product[]` | `[]` মানে অনেকগুলো (relation) | একটা প্রোডাক্টের অনেক variant |

### ৫.৩ সাধারণ অ্যাট্রিবিউটগুলো

| অ্যাট্রিবিউট              | মানে                                                         |
| ------------------------ | ------------------------------------------------------------ |
| `@id`                    | এটা primary key                                              |
| `@default(uuid())`       | নতুন রো তৈরির সময় অটো UUID বসবে                                |
| `@default(now())`        | নতুন রো তৈরির সময় বর্তমান সময় বসবে                              |
| `@updatedAt`             | রো আপডেট হলেই সময় অটো বদলাবে                                   |
| `@unique`                | এই কলামে একই মান দুইবার থাকতে পারবে না                           |
| `@map("price_cents")`    | ডাটাবেসে কলামের নাম কী হবে                                     |
| `@@map("products")`      | ডাটাবেসে টেবিলের নাম কী হবে (দুটো `@@` মানে পুরো মডেলের জন্য)       |
| `@@index([...])`         | দ্রুত খোঁজার জন্য ইনডেক্স                                       |
| `@db.Uuid`, `@db.Timestamptz` | Postgres-এর নির্দিষ্ট কলাম টাইপ                          |

### ৫.৪ এই প্রজেক্টের নিয়ম (অবশ্যই মানতে হবে)

[database.md](database.md) অনুযায়ী:

1. **প্রতিটা টেবিলে `id` হবে UUID:** `@id @default(uuid()) @db.Uuid`
2. **প্রতিটা টেবিলে `createdAt` আর `updatedAt` থাকবে**, টাইপ `@db.Timestamptz`।
3. **নামকরণ:** TypeScript-এ মডেল PascalCase (`Product`), ফিল্ড camelCase (`priceCents`)। ডাটাবেসে snake_case (`products`, `price_cents`), যা `@map` আর `@@map` দিয়ে করা হয়।
4. **টাকা সবসময় পূর্ণসংখ্যায় (cents/পয়সা):** `priceCents Int`। কখনো `Float` বা `Decimal` না।
5. **নির্দিষ্ট কয়েকটা মানের জন্য `enum`** ব্যবহার করুন (যেমন অর্ডারের স্ট্যাটাস)।
6. **ডিলিট:** ডিফল্ট `Restrict`। প্যারেন্ট ছাড়া যে রো-র কোনো মানে নেই (যেমন variant), শুধু সেখানে `Cascade`।

### ৫.৫ সম্পূর্ণ উদাহরণ: Product আর ProductVariant

`server/prisma/schema.prisma` ফাইলে, generator আর datasource ব্লকের **নিচে** যোগ করুন:

```prisma
model Product {
  id          String   @id @default(uuid()) @db.Uuid
  name        String
  slug        String   @unique
  description String
  priceCents  Int      @map("price_cents")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz

  variants ProductVariant[]

  @@index([isActive, createdAt])
  @@map("products")
}

model ProductVariant {
  id        String   @id @default(uuid()) @db.Uuid
  productId String   @map("product_id") @db.Uuid
  sku       String   @unique
  size      String
  stock     Int      @default(0)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz

  product Product @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@unique([productId, size])
  @@map("product_variants")
}
```

### ৫.৬ Relation (দুই টেবিলের সম্পর্ক) বোঝা

উপরের উদাহরণে **একটা Product-এর অনেকগুলো ProductVariant** থাকতে পারে (one-to-many):

- `Product`-এ `variants ProductVariant[]` আছে। এটা ডাটাবেসে কোনো কলাম না, শুধু কোডে সম্পর্কটা বোঝানোর জন্য।
- `ProductVariant`-এ `productId` হলো আসল কলাম (foreign key)।
- `@relation(fields: [productId], references: [id])` মানে: এই টেবিলের `productId`, `Product` টেবিলের `id`-কে নির্দেশ করে।
- `onDelete: Cascade` মানে: Product ডিলিট হলে তার variant-গুলোও ডিলিট হবে।

### ৫.৭ Enum উদাহরণ

```prisma
enum OrderStatus {
  PENDING
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
}

model Order {
  // ...
  status OrderStatus @default(PENDING)
}
```

এই প্রজেক্টের সব মডেল ও enum-এর পূর্ণ তালিকা আছে [database.md](database.md)-এর "Schema" অংশে। সেখান থেকে মডেল কপি করার সময় শুধু উপরের `generator` আর `datasource` ব্লক কপি করবেন না, কারণ ওগুলো Prisma-র পুরনো ভার্সনের। এই প্রজেক্টের `schema.prisma`-তে এখন যে ব্লক আছে, সেটাই ঠিক।

---

## ৬. মাইগ্রেশন কীভাবে চালাবেন

### ৬.১ মাইগ্রেশন মানে কী

মাইগ্রেশন হলো একটা SQL ফাইল, যেখানে লেখা থাকে ডাটাবেসে কী বদলাতে হবে (`CREATE TABLE ...`, `ALTER TABLE ...`)। Prisma আপনার স্কিমা আর ডাটাবেসের বর্তমান অবস্থা তুলনা করে নিজেই এই SQL লিখে দেয়।

প্রতিটা মাইগ্রেশন `server/prisma/migrations/<তারিখ-সময়>_<নাম>/migration.sql` ফোল্ডারে থাকে। ডাটাবেসে `_prisma_migrations` নামে একটা টেবিল থাকে, যেখানে Prisma মনে রাখে কোন মাইগ্রেশন চালানো হয়ে গেছে।

### ৬.২ সাধারণ মাইগ্রেশন (বেশিরভাগ সময় এটাই)

উপরের Product মডেল যোগ করার পর:

```bash
cd server
npx prisma format
npx prisma migrate dev --name add-products
npx prisma generate
```

যা ঘটবে:

1. Prisma একটা নতুন ফোল্ডার বানাবে: `prisma/migrations/20261129120000_add_products/migration.sql`
2. সেই SQL আপনার লোকাল ডাটাবেসে চালাবে।
3. `generate` চালানোর পর কোডে `prisma.product` আর `prisma.productVariant` ব্যবহার করা যাবে।

**মাইগ্রেশনের নাম** ছোট আর কাজ বোঝায় এমন রাখুন: `add-products`, `add-order-note`, `remove-legacy-field`।

pgAdmin-এ যাচাই করুন: ডাটাবেসে right-click → **Refresh** → **Schemas → public → Tables**। সেখানে `products`, `product_variants` আর `_prisma_migrations` দেখা যাবে।

### ৬.৩ হাতে SQL যোগ করতে হলে (`--create-only`)

Prisma কিছু জিনিস স্কিমায় লিখতে পারে না: যেমন **CHECK constraint** (স্টক কখনো মাইনাস হবে না), **partial index**, আর **extension** (`citext`)। এগুলো মাইগ্রেশন SQL-এ হাতে যোগ করতে হয়:

```bash
# ১. মাইগ্রেশন বানান, কিন্তু এখনই প্রয়োগ করবেন না
npx prisma migrate dev --create-only --name add-stock-check
```

```sql
-- ২. বানানো migration.sql ফাইল খুলে শেষে যোগ করুন:
ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_stock_non_negative" CHECK ("stock" >= 0);
```

```bash
# ৩. এবার প্রয়োগ করুন, তারপর Client আপডেট করুন
npx prisma migrate dev
npx prisma generate
```

**প্রথম মাইগ্রেশনে** (`init`) অবশ্যই সবার উপরে এই লাইনটা যোগ করবেন, কারণ `users` টেবিলের ইমেইল কলাম `citext` ব্যবহার করে:

```sql
CREATE EXTENSION IF NOT EXISTS citext;
```

এই প্রজেক্টের সব হাতে লেখা constraint-এর তালিকা আছে [database.md](database.md)-এর "Constraints Prisma can't express" অংশে।

### ৬.৪ মাইগ্রেশনের নিয়ম

- ✅ `prisma/migrations/` ফোল্ডার সবসময় commit করুন।
- ❌ একবার কোথাও চালানো হয়ে গেছে এমন মাইগ্রেশন ফাইল **কখনো এডিট করবেন না।** ভুল থাকলে নতুন মাইগ্রেশন বানিয়ে ঠিক করুন।
- ❌ মাইগ্রেশন ফোল্ডার হাতে ডিলিট করবেন না।
- ❌ হাতে লেখা CHECK constraint বা index মুছে দেয় এমন মাইগ্রেশন commit করবেন না। Prisma এগুলোর কথা জানে না, তাই প্রতিটা নতুন `migration.sql` একবার চোখ বুলিয়ে নিন।

### ৬.৫ লোকাল ডাটাবেস সব মুছে নতুন করে শুরু করতে

ডেভেলপমেন্টের সময় ডাটাবেস গোলমাল হয়ে গেলে:

```bash
npx prisma migrate reset
npx prisma generate
npx prisma db seed
```

⚠️ `migrate reset` লোকাল ডাটাবেসের **সব ডাটা মুছে** ফেলে সব মাইগ্রেশন আবার চালায়। Prisma 7-এ এটা নিজে থেকে seed চালায় না, তাই শেষে `db seed` আলাদা করে চালাতে হয়।

### ৬.৬ প্রোডাকশনে মাইগ্রেশন

প্রোডাকশন সার্ভারে নতুন মাইগ্রেশন বানানো হয় না, শুধু commit করা মাইগ্রেশনগুলো প্রয়োগ করা হয়:

```bash
npx prisma migrate deploy
npx prisma generate
```

---

## ৭. কোডে Prisma ব্যবহার করা

### ৭.১ সবসময় `lib/prisma.ts` থেকে import করুন

```ts
import { prisma } from '../lib/prisma.js';
```

- কখনো নিজে `new PrismaClient()` বানাবেন না। বারবার বানালে ডাটাবেসের কানেকশন শেষ হয়ে যাবে।
- relative import-এ `.js` এক্সটেনশন বাধ্যতামূলক (`nodenext` module resolution)।

### ৭.২ কোথায় কুয়েরি লিখবেন

[architecture.md](architecture.md) অনুযায়ী, Prisma কুয়েরি **শুধু `server/src/models/`** ফোল্ডারে লিখবেন। controller বা route-এ সরাসরি `prisma` ব্যবহার করবেন না।

```
route → controller → service → model (এখানে prisma)
```

### ৭.৩ সাধারণ কুয়েরির উদাহরণ

```ts
// server/src/models/product-model.ts
import { prisma } from '../lib/prisma.js';
import type { Product } from '../generated/prisma/client.js';

// সব active প্রোডাক্ট, নতুনগুলো আগে
export async function listActiveProducts(): Promise<Product[]> {
  return prisma.product.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });
}

// slug দিয়ে একটা প্রোডাক্ট, সাথে তার variant-গুলো
export async function findProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: { variants: true },
  });
}
```

| কাজ                     | মেথড                                         |
| ----------------------- | -------------------------------------------- |
| অনেকগুলো খোঁজা            | `findMany({ where, orderBy, take, skip })`   |
| unique ফিল্ড দিয়ে একটা খোঁজা | `findUnique({ where: { id } })`              |
| শর্ত দিয়ে প্রথমটা খোঁজা     | `findFirst({ where })`                       |
| নতুন বানানো              | `create({ data: { ... } })`                  |
| আপডেট করা               | `update({ where: { id }, data: { ... } })`   |
| ডিলিট করা               | `delete({ where: { id } })`                  |
| গণনা করা                 | `count({ where })`                           |
| সম্পর্কিত ডাটা সাথে আনা     | `include: { variants: true }`                |
| শুধু কিছু কলাম আনা         | `select: { id: true, name: true }`           |

একাধিক কুয়েরি একসাথে (হয় সব সফল, নয়তো কোনোটাই না) চালাতে `prisma.$transaction(...)` ব্যবহার হয়। এই প্রজেক্টে transaction শুধু **service**-এ থাকে। চেকআউটের transaction-এর উদাহরণ আছে [database.md](database.md)-তে।

### ৭.৪ নিরাপত্তার নিয়ম

- কোনো ইউজারের ডাটা খোঁজার সময় সবসময় `where`-এ মালিক (`userId`) দিয়ে ফিল্টার করুন। ইউজার আইডি নেবেন শুধু `req.user` থেকে, কখনো request body থেকে না।
- raw SQL লাগলে শুধু `$queryRaw` বা `$executeRaw` (tagged template) ব্যবহার করবেন। `$queryRawUnsafe` কখনো না।

---

## ৮. Seed (শুরুর ডাটা)

`server/prisma/seed.ts` ফাইলে প্রথম admin ইউজার আর কিছু স্যাম্পল প্রোডাক্ট বানানোর কোড থাকবে (ফাইলটা এখনো বানানো হয়নি)। `prisma.config.ts`-এ আগেই সেট করা আছে যে seed চালাবে `tsx prisma/seed.ts`।

```bash
npx prisma db seed
```

- seed এমনভাবে লিখুন যেন বারবার চালালেও সমস্যা না হয় (`upsert` ব্যবহার করুন)।
- admin ইউজার শুধু seed-এ বা admin action-এ তৈরি হয়, অন্য কোথাও না।

---

## ৯. Prisma Studio দিয়ে ডাটা দেখা

```bash
npx prisma studio
```

ব্রাউজারে একটা পেজ খুলবে, যেখানে সব টেবিলের ডাটা দেখা, যোগ করা আর এডিট করা যায়। pgAdmin-এর চেয়ে সহজ, কারণ এখানে relation-গুলোও ক্লিক করে দেখা যায়।

---

## ১০. প্রথমবার পুরো প্রক্রিয়া: একটা চেকলিস্ট

প্রথম মডেল যোগ করার সময় এই ক্রমে করুন:

- [ ] `server/` ফোল্ডারে আছেন (`cd server`)
- [ ] `npx prisma migrate status` চালিয়ে দেখুন কানেকশন ঠিক আছে কিনা
- [ ] `schema.prisma`-তে মডেল লিখুন (৫ নম্বর অংশ দেখুন)
- [ ] `npx prisma format` চালান, কোনো error নেই নিশ্চিত হোন
- [ ] `npx prisma migrate dev --create-only --name init` চালান
- [ ] `migration.sql`-এর সবার উপরে `CREATE EXTENSION IF NOT EXISTS citext;` আর দরকারি CHECK constraint যোগ করুন
- [ ] `npx prisma migrate dev` চালান
- [ ] `npx prisma generate` চালান
- [ ] pgAdmin-এ Refresh করে টেবিলগুলো দেখুন
- [ ] রুট থেকে `npm run typecheck` চালিয়ে নিশ্চিত হোন TypeScript ঠিক আছে
- [ ] `schema.prisma` আর `prisma/migrations/` commit করুন (`.env` আর `src/generated/` না)

---

## ১১. সাধারণ সমস্যা ও সমাধান

| সমস্যা                                                              | কারণ ও সমাধান                                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| কোডে `Property 'product' does not exist on type 'PrismaClient'`       | মাইগ্রেশনের পর `npx prisma generate` চালানো হয়নি। চালান।                                                           |
| `Cannot find module '../generated/prisma/client.js'`                 | Client কখনো generate করা হয়নি। `server/` থেকে `npx prisma generate` চালান।                                        |
| `Environment variable not found: DATABASE_URL`                      | রুট থেকে কমান্ড চালিয়েছেন, অথবা `server/.env` নেই। `server/` থেকে চালান।                                           |
| `P1013: The provided database string is invalid`                    | `.env`-এ `DATABASE_URL` ভুল লেখা (যেমন `DATABASE_URL=` দুইবার লেখা)। ফরম্যাট: `postgresql://USER:PASSWORD@HOST:PORT/DB` |
| `P3014: could not create the shadow database`                       | ডাটাবেস রোলের **Create databases** পারমিশন নেই। [database-setup.md](database-setup.md)-এর ধাপ ২ দেখুন।               |
| `Drift detected: Your database schema is not in sync`               | কেউ মাইগ্রেশন ছাড়া ডাটাবেস বদলেছে (যেমন `db push` বা pgAdmin-এ হাতে)। লোকালে `npx prisma migrate reset` চালান।        |
| মাইগ্রেশন চালাতে গিয়ে বলছে ডাটা মুছে যাবে                                | যে কলাম/টেবিল মুছছেন তাতে ডাটা আছে। নিশ্চিত হলে তবেই এগোন, নাহলে `Ctrl+C` চাপুন।                                      |
| `migrate dev`-এর পর seed ডাটা নেই                                     | Prisma 7-এ seed অটো চলে না। `npx prisma db seed` আলাদা করে চালান।                                                 |
