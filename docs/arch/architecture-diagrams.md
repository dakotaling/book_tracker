# Architecture diagrams

Backend diagrams for the target stack described in `ARCHITECTURE.md`. All diagrams are Mermaid, so GitHub renders them in place and coding agents can edit them as text. Each diagram names the stage where it becomes real; anything past your current stage is a plan, not a description.

## System overview (Stage 3+)

Everything runs on three managed platforms: Vercel (app, API, cron), Supabase (Postgres, auth), and GitHub Actions (bulk ETL). External services are called from the server only, and every external result is cached in our own tables.

```mermaid
flowchart LR
    subgraph Client
        B[Browser<br/>Next.js pages + book engine]
    end

    subgraph Vercel
        APP[Next.js App Router]
        API[API routes<br/>typed, API-first]
        RED[Affiliate redirect endpoint<br/>/go/:bookId/:vendor]
        CRON[Vercel cron<br/>dedup sweep, enrichment retries]
    end

    subgraph Supabase
        DB[(Postgres<br/>works / editions / authors<br/>shelves / links / clicks)]
        AUTH[Supabase Auth]
    end

    subgraph GitHub
        GHA[Actions: monthly ETL]
    end

    subgraph External
        OL[Open Library<br/>monthly CC0 dump]
        GB[Google Books API]
        ISBN[ISBNdb - paid fallback]
        SHOP[Bookshop.org / Awin]
        LIB[link.overdrive.com / WorldCat]
    end

    B --> APP --> API
    B -- buy click --> RED --> SHOP
    B -- borrow click --> LIB
    API --> DB
    APP --> AUTH
    CRON --> DB
    GHA -- filtered bulk load --> DB
    OL -- download dump --> GHA
    API -- sparse record only --> GB
    API -- gap fallback --> ISBN
```

Rules encoded here: Open Library is never called live in production (dump only, per their terms); OverDrive and Bookshop are links out, not API integrations; the browser never talks to external book APIs directly.

## Catalog ETL pipeline (Stage 3)

Runs as a scheduled GitHub Actions workflow, monthly. Idempotent and resumable: re-running a failed month is safe.

```mermaid
flowchart TD
    T[Monthly schedule trigger] --> DL[Download Open Library dump<br/>editions, works, authors]
    DL --> F[Filter to working subset<br/>English-language + has ISBN]
    F --> N[Normalize into staging tables]
    N --> U[Upsert into works / editions / authors<br/>Drizzle-managed schema]
    U --> IX[Refresh Postgres full-text indexes]
    IX --> DD[Queue dedup job]
    DD --> LOG[Write run log: counts, skips, failures]

    style F fill:#f6f3ec,stroke:#d8d2c4
```

The filter step is the budget control: the full 20M+ edition dump does not fit the free or Pro database tier and the MVP does not need it.

## Enrichment lookup (Stage 3)

Fires on the first user lookup of a sparse record. Cache-first, so no external API is ever hit twice for the same record.

```mermaid
sequenceDiagram
    participant U as User
    participant API as API route
    participant DB as Supabase Postgres
    participant GB as Google Books
    participant IS as ISBNdb

    U->>API: open book page
    API->>DB: fetch edition
    alt record complete or previously enriched
        DB-->>API: full record
    else sparse record, never enriched
        API->>GB: lookup by ISBN
        alt Google Books has it
            GB-->>API: metadata
        else gap remains
            API->>IS: fallback lookup
            IS-->>API: metadata
        end
        API->>DB: write enrichment + mark attempted
    end
    API-->>U: book page
```

Marking the attempt matters: a record both APIs lack must not trigger a lookup on every page view. Vercel cron retries marked gaps on a slow schedule.

## Buy and borrow flows (Stage 5)

One redirect endpoint makes every affiliate click measurable per book page. The borrow side is pure URL construction from the user's saved home library.

```mermaid
sequenceDiagram
    participant U as User
    participant P as Book page
    participant R as /go redirect endpoint
    participant DB as Postgres
    participant V as Bookshop.org / Libro.fm

    U->>P: click Buy
    P->>R: /go/:bookId/:vendor
    R->>DB: log click (book, vendor, timestamp)
    R->>V: 302 with affiliate + Awin params
    V-->>U: vendor page, ~30-day cookie
```

```mermaid
flowchart LR
    S[Signup: pick home library once] --> T[(library_systems table<br/>OverDrive subdomain patterns)]
    P[Book page] --> RES[Library resolver]
    T --> RES
    RES --> L1[link.overdrive.com deep link per ISBN]
    RES --> L2[WorldCat link]
```

Click-through on these links is wedge metric 1 (>5% target) and the home-library picker is wedge metric 2 (>30% of actives in week one). Instrument both from the day they ship.

## Deployment pipeline (Stage 1+)

No servers, no Terraform. Git is the deployment interface.

```mermaid
flowchart LR
    DEV[Commit / PR] --> GH[GitHub]
    GH -- every PR --> PREV[Vercel preview URL]
    GH -- merge to main --> PROD[Vercel production]
    GH -- monthly schedule --> ETL[Actions ETL run]
    ETL --> SB[(Supabase)]
    PROD --> SB
```

## Keeping these current

Edit this file in the same PR as the change it describes. If a diagram and `ARCHITECTURE.md` disagree, `ARCHITECTURE.md` wins; fix the diagram.
