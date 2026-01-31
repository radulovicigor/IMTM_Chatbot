# 🏛️ RAG Chatbot - Naučno-istraživački institut

Inteligentni chatbot asistent za pretragu i razgovor o dokumentima instituta. Koristi RAG (Retrieval-Augmented Generation) pristup za pružanje tačnih odgovora sa citiranim izvorima.

## ✨ Funkcionalnosti

- 💬 **Chat interfejs** - Prirodan razgovor o sadržaju dokumenata
- 📄 **Upload PDF-ova** - Podrška za više dokumenata odjednom
- 🔍 **Semantička pretraga** - Pronalazi relevantne informacije po značenju
- 📚 **Citirani izvori** - Svaki odgovor uključuje izvore (dokument, stranica, pasus)
- 🛡️ **Anti-halucinacija** - Striktna pravila protiv izmišljanja informacija
- 🌐 **Podrška za crnogorski/srpski** - Optimizovano za lokalne jezike

## 🛠️ Tehnologije

- **Frontend & Backend**: Next.js 14+ (App Router) + TypeScript
- **UI**: Tailwind CSS
- **AI**: OpenAI API (GPT-4.1-mini + text-embedding-3-small)
- **Vector Database**: LanceDB (embedded, lokalno)
- **PDF Parsing**: pdf-parse

## 📋 Preduslovi

- Node.js 18+
- npm ili yarn
- OpenAI API ključ

## 🚀 Instalacija

### 1. Klonirajte ili raspakirajte projekat

```bash
cd "Chatbot institut"
```

### 2. Instalirajte zavisnosti

```bash
npm install
```

### 3. Konfigurišite environment varijable

Kopirajte primjer i uredite `.env` fajl:

```bash
copy env.example .env
```

Uredite `.env` fajl i unesite vaš OpenAI API ključ:

```env
# OpenAI API ključ (OBAVEZNO)
OPENAI_API_KEY=sk-your-actual-api-key-here

# Model za chat 
GPT_MODEL=gpt-5.2

# Model za embeddings (opciono)
EMBED_MODEL=text-embedding-3-small

# Veličina chunk-a u karakterima (opciono)
CHUNK_SIZE=1000

# Preklapanje chunk-ova (opciono)
CHUNK_OVERLAP=200

# Broj rezultata pretrage (opciono)
TOP_K=5

# Minimalni score relevantnosti (opciono)
MIN_RELEVANCE_SCORE=0.3
```

### 4. Pokrenite development server

```bash
npm run dev
```

Aplikacija će biti dostupna na: **http://localhost:3000**

## 📖 Korištenje

### Web interfejs

1. Otvorite **http://localhost:3000** - Chat stranica
2. Kliknite **Admin** dugme → Upload dokumenata
3. Upload-ujte PDF fajlove
4. Vratite se na chat i postavljajte pitanja

### CLI Indeksiranje (bulk upload)

Za brzo indeksiranje više PDF-ova:

```bash
# Stavite PDF-ove u data/pdfs folder, zatim:
npm run ingest:folder -- ./data/pdfs

# Ili specificirajte drugi folder:
npm run ingest:folder -- ./moji-dokumenti
```

## 🧪 Testiranje

### Korak 1: Upload dokumenta

1. Idite na `/admin`
2. Upload-ujte PDF (npr. godišnji izvještaj instituta)
3. Sačekajte da se procesira

### Korak 2: Testirajte chat

Otvorite `/` i postavite pitanja:

```
Pitanje 1: "Koji su glavni projekti instituta?"
Pitanje 2: "Ko je direktor instituta?"
Pitanje 3: "Koje su oblasti istraživanja?"
```

### Korak 3: Provjerite izvore

- Svaki odgovor treba imati sekciju "📚 Izvori"
- Izvori pokazuju: naziv dokumenta, stranica (ako je dostupna), snippet

### Test anti-halucinacije

Postavite pitanje o nečemu što NIJE u dokumentima:

```
"Koliko zaposlenih ima Microsoft?"
```

Očekivani odgovor: "Na osnovu dostupnih dokumenata u bazi, nemam dovoljno informacija..."

## 📁 Struktura projekta

```
Chatbot institut/
├── app/
│   ├── page.tsx              # Chat UI
│   ├── layout.tsx            # Root layout
│   ├── globals.css           # Globalni stilovi
│   ├── admin/
│   │   └── page.tsx          # Admin panel (upload + lista)
│   └── api/
│       ├── ingest/route.ts   # PDF upload & procesiranje
│       ├── docs/route.ts     # Lista dokumenata
│       └── chat/route.ts     # Chat endpoint (streaming)
├── lib/
│   ├── types.ts              # TypeScript tipovi
│   ├── config.ts             # Konfiguracija
│   ├── openai.ts             # OpenAI klijent
│   ├── vectorstore.ts        # LanceDB operacije
│   ├── pdf.ts                # PDF parsing
│   ├── chunk.ts              # Chunking logika
│   ├── prompts.ts            # System prompts
│   └── rate-limit.ts         # Rate limiting
├── scripts/
│   └── ingest-folder.ts      # CLI za bulk indeksiranje
├── data/
│   ├── pdfs/                 # Sačuvani PDF-ovi
│   └── lancedb/              # Vector database
├── package.json
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
└── README.md
```

## 🔧 API Endpoints

### POST /api/ingest
Upload i indeksiranje PDF-a.

**Request:** `multipart/form-data` sa `file` poljem

**Response:**
```json
{
  "success": true,
  "document_id": "uuid",
  "filename": "dokument.pdf",
  "chunks_count": 45,
  "pages_count": 12,
  "message": "Dokument uspješno indeksiran"
}
```

### GET /api/docs
Lista svih indeksiranih dokumenata.

**Response:**
```json
{
  "success": true,
  "documents": [
    {
      "document_id": "uuid",
      "filename": "dokument.pdf",
      "total_chunks": 45,
      "total_pages": 12,
      "created_at": "2024-01-15T10:30:00Z"
    }
  ],
  "count": 1
}
```

### DELETE /api/docs?id={document_id}
Briše dokument iz baze.

### POST /api/chat
Chat sa streaming odgovorom.

**Request:**
```json
{
  "message": "Pitanje korisnika",
  "history": [
    { "role": "user", "content": "Prethodno pitanje" },
    { "role": "assistant", "content": "Prethodni odgovor" }
  ]
}
```

**Response:** Server-Sent Events (SSE) stream

## ⚠️ Ograničenja

### PDF Page Mapping
- `pdf-parse` biblioteka ne vraća precizne granice stranica
- Broj stranice je **aproksimacija** bazirana na poziciji teksta
- Za preciznije mapiranje potrebna je kompleksnija integracija (pdfjs-dist)

### Rate Limiting
- 20 zahtjeva po minutu po IP adresi
- In-memory (resetuje se pri restartu servera)

### Veličina fajlova
- Max upload: 50MB po fajlu
- Preporučeno: dokumenti do 200 stranica

## 🔒 Bezbjednost

- API ključevi se čuvaju u `.env` (nije uključen u git)
- Rate limiting štiti od zloupotrebe
- Validacija ulaznih podataka
- Sanitizacija teksta

## 📝 Licenca

Interni projekat Naučno-istraživačkog instituta.

---

**Napomena:** Ovaj sistem koristi OpenAI API što znači da tekstovi dokumenata prolaze kroz OpenAI servere za generisanje embeddings-a i odgovora. Za potpuno lokalno rješenje, potrebna je integracija lokalnih LLM modela.

