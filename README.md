# Monorepo Template — Next.js 16 + NestJS 11 + Prisma 7

E-ticaret veya benzeri full-stack projeler için hazır iskelet. Storefront + admin paneli + API, paylaşımlı UI paketi, merkezi config preset'leri.

Bu README sadece "ne var, nasıl çalıştırılır" değil — **neden böyle kuruldu** sorusunun da cevabı. Her teknoloji seçiminin gerekçesi var, her tuzağın çözümü dokümante edildi. Yeni bir projede sıfırdan kurmak yerine bu template'i kullanırken aynı tuzaklara takılmaman için yazıldı.

---

## İçindekiler

1. [Stack](#stack)
2. [Mimari kararlar](#mimari-kararlar)
3. [Tuzaklar ve çözümleri](#tuzaklar-ve-çözümleri)
4. [İlk kurulum](#i̇lk-kurulum)
5. [Geliştirme komutları](#geliştirme-komutları)
6. [Yapı](#yapı)
7. [Yeni bir app eklerken](#yeni-bir-app-eklerken)

---

## Stack

| Katman | Teknoloji | Versiyon |
|---|---|---|
| Paket yöneticisi | pnpm | 10.33+ |
| Monorepo aracı | Turborepo | 2.9+ |
| Storefront | Next.js + React | 16.2 + 19.2 |
| Admin paneli | Next.js + React | 16.2 + 19.2 |
| UI bileşenleri | shadcn/ui (paylaşımlı `@repo/ui`) | new-york style |
| Stil | Tailwind CSS | 4.x |
| Backend | NestJS | 11.x |
| ORM | Prisma | 7.8+ (driver adapter pattern) |
| Veritabanı | PostgreSQL | 16-alpine (Docker) |
| TypeScript | TypeScript | 5.7+ |
| Test | Jest + ts-jest | NestJS default |
| Lint | ESLint 9 (flat config) | merkezi preset |

**Şu an template'te olmayan ama eklenmesi planlananlar:** Auth.js v5, BullMQ + Redis, dosya yükleme, e-mail servisi. Bunları kendi projende kurmak gerekecek; bu README onları kapsamıyor.

---

## Mimari kararlar

### Neden monorepo?

Storefront ve admin paneli aynı tasarım sistemini kullanıyor. Auth, validation, type tanımları, utility'ler iki uygulama arasında paylaşılıyor. Ayrı repo'larda tutarlılığı korumak imkansız — birinde değişen bir bileşen diğerinde unutulur, type'lar uyumsuzlaşır.

Monorepo'da:
- `packages/ui` paylaşımlı bileşen kütüphanesi (Button, Input, vs.)
- `packages/typescript-config` merkezi tsconfig preset'leri
- `packages/eslint-config` merkezi ESLint flat config'leri
- `apps/storefront`, `apps/admin`, `apps/api` her biri bunları workspace dep olarak kullanıyor

Bir bileşen değiştiğinde tek seferde değişir, her yerde geçerli olur.

### Neden Turborepo?

Alternatifleri (Nx, Rush) güçlü ama overkill. Turborepo sade: `turbo.json`'da task'ları tanımlarsın, dependency graph'ı kendisi anlar, paralel çalıştırır, cache tutar. `pnpm build` → tüm app'ler paralel derlenir, ikinci çalıştırmada cache hit ile saniyeler içinde biter.

Vercel'in ürettiği bir araç, Next.js ekosistemiyle birinci sınıf entegre.

### Neden pnpm?

- **Hız:** npm/yarn'a göre 2-3x hızlı install
- **Disk:** Aynı paket farklı projelerde global content-addressable store'da bir kez tutulur
- **Workspace:** Native workspace desteği, hoisting davranışı kontrol edilebilir
- **Güvenlik:** v10'dan itibaren postinstall script'leri default kapalı (`allowBuilds` ile explicit onay)

### Neden Next.js 16 ikisi için de?

Storefront SEO için SSR/SSG istiyor — Next.js doğal seçim. Admin paneli technically client-side bir SPA olabilirdi ama:
- Aynı stack iki app'te = bir öğrenme eğrisi, bir tooling
- App Router'ın server components'i admin'de de değerli (DB'den direct fetch, no API call)
- Auth, route protection, layout pattern'leri ortak

App Router (Pages Router değil) — Next.js 13+'in stratejik yönü, future-proof.

### Neden NestJS API için?

Express/Fastify tek başına bir route framework. NestJS:
- DI container ile modüler yapı
- Decorator-based validation (class-validator)
- Built-in modül sistemi (her domain kendi klasöründe)
- Test infrastructure'ı (TestingModule)
- OpenAPI desteği (Swagger entegrasyonu)
- Interceptor/Guard/Pipe pattern'leri

Tek başına bir Express projesi büyüdükçe yapı kaybeder. NestJS bu yapıyı baştan dayatır.

### Neden Prisma 7?

ORM seçimi: TypeORM, Drizzle, Prisma. Prisma'nın seçim sebebi:
- **Schema-first:** `schema.prisma` tek kaynak, type'lar buradan generate edilir
- **Migration tooling:** `prisma migrate dev` schema değişikliklerinden otomatik SQL üretir
- **Query API:** Type-safe, autocomplete'li, complex join'ler bile okunabilir
- **Driver adapter pattern (v6+):** Native pg client kullanılabilir (eskiden zorunluydu Prisma'nın kendi binary'si)

v7 spesifik kararlar:
- `moduleFormat = "cjs"` schema'da zorunlu (NestJS CJS runtime için)
- `prisma.config.ts` (artık `.mts`) — tuzaklı, aşağıda detay var
- Driver adapter `PrismaPg` ile native pg

### Neden shadcn/ui paylaşımlı paketle?

shadcn/ui bir UI library değil, "kopyala-yapıştır kütüphanesi". Bileşenler senin projende, sen sahibisin.

Monorepo'da `pnpm dlx shadcn add button` çalıştırıldığında bileşen `packages/ui/src/components/button.tsx`'e gider — her iki app de buradan import eder. Tek değişiklik, her yere yansır.

`components.json` her app'te ayrı ama içeriği aynı — shadcn CLI'ın hangi app'ten çağrıldığını anlaması için.

---

## Tuzaklar ve çözümleri

Her biri saatler kaybedebileceğin tuzaklar. Hepsini canlıda yaşayıp çözdük, dokümante ettik.

### Prisma 7'nin ESM/CJS karmaşası

**Sorun:** `prisma.config.ts` Prisma CLI tarafından **ESM runtime'ında** çalıştırılıyor. Yani `import.meta.dirname` gibi ESM-only syntax'ı kullanabiliyor (ve genellikle gerekiyor — monorepo'da `.env` kök dizinde, app dizinde değil).

Ama `apps/api/tsconfig.json` `module: CommonJS` ayarlı (NestJS CJS build yapıyor). TypeScript bu config'le `prisma.config.ts`'i de CJS context'inde değerlendiriyor:

```
error TS1470: The 'import.meta' meta-property is not allowed in 
files which will build into CommonJS output.
```

**Çözüm:** Dosyayı `prisma.config.mts` olarak yeniden adlandır. `.mts` uzantısı TypeScript için **dosya bazlı ESM override**'dir — tsconfig'in `module` ayarından bağımsız olarak bu dosya ESM context'inde değerlendirilir. Prisma CLI da `.mts` uzantısını native olarak destekliyor (resmi liste: `js, ts, mjs, cjs, mts, cts`).

```
apps/api/prisma.config.mts  ← .ts değil, .mts
```

ESLint için aynı dosyayı `apps/api/tsconfig.json`'ın `include`'una eklemek gerekiyor:

```json
"include": ["src/**/*", "test/**/*", "prisma.config.mts"]
```

Aksi halde `typescript-eslint` project service "bu dosya hangi tsconfig'e ait" sorusunu cevaplayamaz, parsing error verir.

### Prisma 7 driver adapter pattern zorunlu

**Sorun:** v6'da `new PrismaClient()` doğrudan çalışıyordu. v7'de aynı kod `Cannot connect` veya benzeri runtime hatası veriyor.

**Çözüm:** Driver adapter explicit kurulmalı:

```typescript
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
```

`@prisma/adapter-pg` ayrı bir paket, kurman gerek. PostgreSQL için bu, MySQL için `@prisma/adapter-mariadb`, vs.

### Prisma 7 generated client `.js` import'ları

**Sorun:** Generated client'ın iç dosyaları ESM convention'ı ile `.js` extension'ı kullanır:

```typescript
import { PrismaClientClass } from "./internal/class.js";
```

Ama dosya gerçekte `class.ts`. Jest bu `.js` import'ını çözemiyor:

```
Cannot find module './internal/class.js'
```

**Çözüm:** Jest config'inde `moduleNameMapper` ile `.js` → relative path:

```json
{
  "jest": {
    "moduleNameMapper": {
      "^(\\.{1,2}/.*)\\.js$": "$1"
    }
  }
}
```

Bu sadece test ortamında geçerli, runtime ve build'i etkilemiyor.

**Yapma:** `schema.prisma`'da `importFileExtension = "ts"` koymak — bu sadece `tsx` runtime'ı için, normal `nest build` + Node.js'te build'i kırar.

### NestJS .env'i otomatik okumuyor

**Sorun:** Prisma CLI `prisma.config.mts` üzerinden `.env`'i okuyor. Ama NestJS app ayrı bir process — kendi başına `.env`'i bilmiyor.

**Çözüm:** `@nestjs/config` paketini kur, `AppModule`'de global config olarak kaydet:

```typescript
ConfigModule.forRoot({
  isGlobal: true,
  envFilePath: '../../.env',  // monorepo root .env
});
```

Sonra herhangi bir service'te:

```typescript
constructor(private config: ConfigService) {}
const dbUrl = this.config.get<string>('DATABASE_URL');
```

`process.env.DATABASE_URL` direkt kullanmak da çalışır ama type safety için `ConfigService` daha doğru.

### Next.js 16: middleware yerine proxy

Next.js 16'da `middleware.ts` → `proxy.ts` yeniden adlandırıldı. Tutorial'ların büyük çoğunluğu hâlâ Next.js 15 yazımına göre — uyarlamak gerekiyor.

**Ek bir güvenlik notu — CVE-2025-29927:** Next.js middleware/proxy içinde yapılan auth kontrolleri `x-middleware-subrequest` header'ı ile bypass edilebiliyor. Auth.js'in `proxy.ts`'i sadece optimistic redirect için kullanılmalı; asıl yetkilendirme **server components ve route handler'ların içinde** `auth()` çağrısıyla yapılmalı.

### Tailwind 4 farklı çalışıyor

`tailwind.config.js` artık YOK. Config CSS dosyasında `@theme` direktifiyle yazılıyor:

```css
@import "tailwindcss";

@theme {
  --color-primary: #...;
  --font-sans: ...;
}
```

Tailwind 3 tutorial'ları birebir uygulanmaz — özellikle plugin kurulumu ve theme extension'ları farklı.

### Auth.js v5 peer dependency uyarısı

`next-auth`'un peerDependencies'i Next.js 16'yı resmi olarak listelemiyor (GitHub issue #13302). pnpm install sırasında peer dep warning gösterir ama:
- Install engellenmiyor
- Çalışmayı etkilemiyor
- Resmi destek gelene kadar bu uyarı normal

### pnpm 10 build script onayı

pnpm 10+ güvenlik için postinstall script'lerini default çalıştırmıyor. Bilinen güvenli paketleri `pnpm-workspace.yaml`'da explicit onaylamak gerekiyor:

```yaml
allowBuilds:
  '@prisma/engines': true
  prisma: true
  sharp: true
  unrs-resolver: true
```

Yeni bir paket kurulduğunda "ignored build scripts" warning çıkarsa `pnpm approve-builds` ile interaktif olarak onaylayabilirsin. Sadece tanıdığın paketleri onayla — bilmediğin paketin postinstall'ı malicious olabilir.

### `create-next-app` monorepo'da artık dosya bırakıyor

Yeni bir Next.js app eklediğinde `pnpm create next-app apps/admin` komutu app klasörünün içine **iki gereksiz dosya** bırakıyor:

1. `apps/admin/pnpm-workspace.yaml` — pnpm'i karıştırır, `ignoredBuiltDependencies` listesi kökle çakışır
2. `apps/admin/pnpm-lock.yaml` — kök lockfile zaten var, ikincisi conflict yaratır

**Mutlaka sil:**

```powershell
Remove-Item apps/admin/pnpm-workspace.yaml
Remove-Item apps/admin/pnpm-lock.yaml
```

Ayrıca Next.js dev server'ın "multiple lockfiles detected" warning'ini görüyorsan bu sebepten.

### Monorepo TypeScript preset'leri app-agnostic olmalı

`packages/typescript-config/*.json` içinde `outDir`, `rootDir` gibi **directory-relative** ayarlar KONULMAZ. Çünkü TypeScript bu path'leri preset dosyasının dizinine göre çözer, app dizinine göre değil — yanlış klasöre build eder.

App-spesifik ayarlar her app'in kendi `tsconfig.json`'ında olmalı. Preset'te sadece **language level, strictness, lib, decorator flag'leri** gibi dizinden bağımsız ayarlar kalır.

### Turborepo `globalEnv` deklarasyonu

Kod env değişkeni okuyorsa (`process.env.DATABASE_URL`, `process.env.PORT`, vb.), Turborepo'nun bunu `turbo.json`'da bilmesi gerekiyor. Aksi halde `turbo/no-undeclared-env-vars` lint warning'i + cache invalidation sorunu çıkar.

```json
{
  "globalEnv": ["DATABASE_URL", "PORT"]
}
```

Yeni env değişkeni eklediğinde bu listeye de eklemeyi unutma.

### `.next/dev/types` cache bozulması

Next.js dev server bazen `.next/dev/types/*.d.ts` dosyalarını yarım bırakıyor (özellikle Turbopack'in routes type generation'ında). `pnpm check-types` veya `pnpm build` aniden anlamsız parsing error verirse:

```powershell
Remove-Item -Recurse -Force apps/storefront/.next
# veya
Remove-Item -Recurse -Force apps/admin/.next
```

Bizim kodumuzda hata yok, cache bozuk. Silince Next.js yeniden generate eder.

---

## İlk kurulum

Bu template'i fresh bir projede kullanıyorsan:

### 1. Repo'yu kur

```powershell
git clone https://github.com/<your-username>/<your-project>.git
cd <your-project>
```

### 2. Bağımlılıkları yükle

```powershell
pnpm install
```

İlk install'da pnpm bilinmeyen postinstall script'leri için warning verebilir. `pnpm-workspace.yaml`'daki `allowBuilds` listesi şu anda `@prisma/engines`, `prisma`, `sharp`, `unrs-resolver`'ı kapsıyor — bu yeterli olmalı. Yeni warning gelirse `pnpm approve-builds` ile incele.

### 3. PostgreSQL'i Docker ile başlat

`docker-compose.yml` dosyası kökte hazır. Container adı `ecommerce-postgres`, host port 5433 (5432 default Postgres'inle çakışmasın).

```powershell
docker compose up -d
```

Healthy duruma gelmesini bekle:

```powershell
docker ps --filter "name=ecommerce-postgres"
```

`STATUS` sütununda `Up X seconds (healthy)` görmeli.

### 4. Environment variables

Kökteki `.env.example`'ı kopyala:

```powershell
Copy-Item .env.example .env
```

İçindeki değerleri kendi setup'ına göre düzenle. En kritik değişken `DATABASE_URL` — Docker container'a bağlanmalı.

### 5. Prisma migration'larını uygula

```powershell
cd apps/api
pnpm db:generate
pnpm db:migrate
```

`db:generate` Prisma Client'ı üretir, `db:migrate` schema'yı DB'ye uygular.

### 6. Health check

```powershell
cd ../..
pnpm dev
```

Üç app paralel başlar:
- API: http://localhost:3333
- Storefront: http://localhost:3000
- Admin: http://localhost:3002

API'nin health endpoint'ini test et:

```powershell
curl http://localhost:3333/health
```

DB write+read round-trip yapıp `{ status: "ok", db: ..., healthChecks: ... }` dönmeli.

---

## Geliştirme komutları

Hepsi monorepo kökünden çalıştırılır:

| Komut | Ne yapar |
|---|---|
| `pnpm dev` | Tüm app'leri watch mode'da başlatır |
| `pnpm build` | Tüm app'leri production build eder |
| `pnpm check-types` | TypeScript tip kontrolü (tüm paketler) |
| `pnpm lint` | ESLint tüm paketler |
| `pnpm test` | Jest test'leri (sadece api'de var şu an) |

Tek bir paketi hedeflemek için:

```powershell
pnpm --filter api dev
pnpm --filter storefront build
pnpm --filter @repo/ui check-types
```

Prisma komutları `apps/api` içinden:

```powershell
cd apps/api
pnpm db:generate    # Prisma Client'ı yeniden üret
pnpm db:migrate     # Yeni migration üret + uygula (dev)
pnpm db:deploy      # Migration'ları uygula (production)
pnpm db:studio      # Prisma Studio GUI'sini aç
```

---

## Yapı

```
ecommerce-platform/
├── apps/
│   ├── admin/              # Next.js 16, port 3002
│   ├── storefront/         # Next.js 16, port 3000
│   └── api/                # NestJS 11, port 3333
│       ├── prisma/
│       │   ├── schema.prisma
│       │   └── migrations/
│       └── prisma.config.mts   # .mts! .ts değil
├── packages/
│   ├── ui/                 # @repo/ui — paylaşımlı bileşenler
│   ├── eslint-config/      # @repo/eslint-config — ESLint preset'leri
│   └── typescript-config/  # @repo/typescript-config — tsconfig preset'leri
├── .env                    # gitignore'da, gizli
├── .env.example            # şablon, git'te
├── docker-compose.yml
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

**Önemli:** `.env` tek bir kaynak, monorepo kökünde. `apps/api/.env` veya `apps/storefront/.env` oluşturma — Prisma config monorepo kökünden okuyor, NestJS de `envFilePath: '../../.env'` ile aynı yere bakıyor. İkili kayıt karmaşa yaratır.

---

## Yeni bir app eklerken

```powershell
pnpm create next-app apps/<app-name>
```

`create-next-app` interaktif promptlarına standart cevaplar:
- TypeScript: **Yes**
- ESLint: **Yes**
- Tailwind CSS: **Yes**
- `src/` directory: **Yes**
- App Router: **Yes**
- Turbopack: **Yes**
- React Compiler: **No** (henüz olgun değil)
- Customize import alias: **No**

### Sonra yapılacaklar

1. **Gereksiz dosyaları sil:**
   ```powershell
   Remove-Item apps/<app-name>/pnpm-workspace.yaml
   Remove-Item apps/<app-name>/pnpm-lock.yaml
   ```

2. **`package.json`'ı düzenle:**
   - `scripts.dev`: `next dev -p <port>` (yeni bir port seç)
   - `scripts.start`: `next start -p <port>`
   - `scripts.lint`: `eslint .`
   - `scripts.check-types`: `tsc --noEmit` ekle
   - `devDependencies`'e şunları ekle:
     ```json
     "@repo/eslint-config": "workspace:*",
     "@repo/typescript-config": "workspace:*",
     "@repo/ui": "workspace:*"
     ```

3. **`tsconfig.json`'ı değiştir:**
   ```json
   {
     "extends": "@repo/typescript-config/nextjs.json",
     "compilerOptions": {
       "incremental": true,
       "paths": { "@/*": ["./src/*"] }
     },
     "include": [
       "next-env.d.ts",
       "**/*.ts",
       "**/*.tsx",
       ".next/types/**/*.ts",
       ".next/dev/types/**/*.ts",
       "**/*.mts"
     ],
     "exclude": ["node_modules"]
   }
   ```

4. **`next.config.ts`'e `transpilePackages` ekle:**
   ```typescript
   const nextConfig: NextConfig = {
     transpilePackages: ["@repo/ui"],
   };
   ```
   Aksi halde `@repo/ui`'dan import edilen bileşenler raw TypeScript olarak gelir, browser'a gitmez.

5. **`eslint.config.mjs`'i değiştir:**
   ```javascript
   import { nextJsConfig } from "@repo/eslint-config/next-js";
   export default nextJsConfig;
   ```

6. **`components.json` ekle** (shadcn CLI'ı kullanmak için):
   Mevcut bir app'in `components.json`'unu kopyala — path'ler tüm app'lerde aynı (göreli `../../packages/ui/...`).

7. **`pnpm install`** ile yeni workspace dep'lerini bağla.

### Port kullanımı

Şu anda kullanılan portlar:
- 3000 — storefront
- 3002 — admin
- 3333 — API
- 3001 — yedek/diğer projeler için boş bırakılmış
- 5433 — PostgreSQL (Docker)

Yeni app için 3003+ kullan.

---

## Stack güncellemesi

Bağımlılıkları topluca güncellemek için:

```powershell
pnpm update --recursive --interactive --latest
```

Major version güncellemeleri (örneğin Next.js 16 → 17) breaking change içerir, dikkatli incele:
- Migration guide oku
- Bir branch'te dene, monorepo kökünden full `check-types`, `lint`, `build`, `test` çalıştır
- Her app'i `dev` mode'da elle test et

---

## Kapanış notu

Bu template "her şeyi çözen sihirli bir başlangıç" değil. Sadece **bilinen tuzakları geçmiş**, çalışan bir baseline. Kendi projenin domain'ine ait kararları yine senin vermen gerek: hangi auth, hangi ödeme, hangi domain modelleri.

Ama Turborepo'yu kurmak, Prisma'yı NestJS ile entegre etmek, Tailwind 4'ün config sistemini anlamak için saatlerini harcamana gerek yok.

İyi geliştirmeler.
