# Nutrimentation

<div align="center">
  <p><strong>Pocket Food Detective — a fast, India-first Next.js PWA for checking packaged snacks, spotting hidden sugar, salt & allergens, and discovering healthier everyday swaps.</strong></p>
</div>

<div align="center">
  <img src="docs/landing-page.png" alt="Nutrimentation landing page" width="900" />
</div>

---

## Features

* **Barcode Scanning & Photo Decode:** Scan product barcodes using the rear camera (`html5-qrcode`) or upload a packet photo (decoded purely in the browser at zero API cost).
* **Indian-First Allergy Guardrails:** Always-free, loud stop alerts covering Indian ingredient terms like *mungfali*, *maida*, *whey*, *sooji*, *badam*, *dahi*, and more.
* **Playful Visual Meters:** Converts raw grams/milligrams into sugar teaspoons (~4g = 1 tsp) and % of WHO daily sodium limits (adults vs kids).
* **Personalized Family Profiles:** Switch between adult and kid profiles covering goals like Diabetes-Friendly, PCOS, Heart Health, Low Sodium, Kid-Safe, Vegetarian, Vegan, and Skin-Safe.
* **Smart NutriBuddy Stories (Optional):** Multi-provider AI summaries (Gemini / Groq / OpenRouter fallback) with instant deterministic rule checks whenever AI is off, capped, or offline.
* **Bring Your Own Key (BYOK):** Optionally store your own text/vision API key in browser storage only — never saved to Firestore or logged on the server.
* **DPDP-Aligned Privacy:** Export your data as JSON, revoke other active sessions, or permanently delete your account from `/profile`.

---

## Missing Local Indian Barcodes, Serving Sizes & Older Data

Global databases like Open Food Facts have incomplete coverage for regional Indian snacks, kirana packs, small ₹5/₹10 sachets, and newly reformulated recipes. Nutrimentation handles this honestly — **it never guesses or hallucinates nutrition values:**

| Scenario | How Nutrimentation Handles It |
| :--- | :--- |
| **Barcode not in database (`404`)** | Explains that the local pack isn't catalogued yet and opens the **Label Photo OCR / Manual Entry** flow (1–2 quick photos of the nutrition table and ingredients list, or manual typing). |
| **Slow internet / database unreachable (`503` / offline)** | Never falsely claims the product doesn't exist. Falls back to any saved local copy with an **Offline** banner, or shows **Retry Lookup** + **Snap / Type Label Offline** (runs the deterministic scorer with zero internet). |
| **Per-serving vs Per-100g & Pack-size changes** | Many Indian packs list nutrition *per serve* (e.g., 2 biscuits / 16g or 1 sachet / 12.5g) and formulations can differ between sachet and family packs. In the label entry form, choose **Per 100g / ml** or **Per Serving** (auto-converted to per 100g for accurate scoring) plus an optional **Pack Size / Variant** note. On the verdict card, toggle **Per 100g**, **1 serve (Xg)**, or **Custom g**. |
| **Older / stale data (> 30 days)** | If a cached catalog record is older than 30 days and Open Food Facts can't be refreshed, the app keeps showing the record with a visible **Older data (>30 days)** warning banner instead of dropping it. Tap **Pack looks different?** to save an updated local label override and optionally submit it for community review. |
| **Local overrides persist** | Confirmed manual/OCR entries are saved to your device cache (30-day TTL) so rescanning the same local product opens immediately instead of showing "Not found" again. |

---

## Local-Only 30-Day History & Mall-Mode Performance

Scan history is stored **locally on your device** (not in Firestore) so `/scan` and `/history` load instantaneously even on older Android phones or inside low-signal supermarkets and malls:

* **30-Day Auto-Expiry:** Entries older than 30 days are automatically purged on read/write. Each item in `/history` shows its remaining days (`Xd left`), plus a one-tap **Clear all** option.
* **Bounded Memory & Storage:**
  * Scan history is scoped per signed-in user ID, deduplicated by barcode (preserving favorites), stripped of heavy images/summaries, and capped at **100 items** (~30–60 KB typical).
  * A compact local product cache holds up to **50 recently scanned products** (30-day TTL, no image blobs) so tapping **Recent Checks** works offline.
* **Blazing Fast on Older Devices & Slow Networks:**
  * Heavy camera (`html5-qrcode`) and label OCR flows are lazy-loaded via `next/dynamic` only when opened.
  * Label photos are compressed client-side to max `1024px` JPEG (`0.72` quality) and canvas backing memory is released immediately after export.
  * Client API calls enforce fast offline detection and explicit timeouts so requests never hang in dead zones.
  * A lightweight, zero-dependency service worker (`public/sw.js`) caches the app shell and static assets in production with an `/offline` fallback.

---

## Tech Stack

* **Framework:** [Next.js 16](https://nextjs.org/) (App Router, Turbopack) & React 19
* **Language & Validation:** TypeScript 5, [Zod 4](https://zod.dev/)
* **Styling & Icons:** [Tailwind CSS v4](https://tailwindcss.com/), `lucide-react`
* **Auth & Database:** [Firebase](https://firebase.google.com/) (Auth + Firestore) & `firebase-admin`
* **Barcode Scanning:** `html5-qrcode` (lazy-loaded client-side)
* **AI Providers (Optional):** `@google/genai`, `groq-sdk`, OpenRouter-compatible REST fallback
* **Testing:** [Vitest](https://vitest.dev/)

---

## Getting Started

### Prerequisites

* Node.js 18+ (20+ recommended)
* npm (uses the repository's `package-lock.json`)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SwastikShetty06/nutrimentation.git
   cd nutrimentation
   ```

2. **Install dependencies:**
   ```bash
   npm ci
   ```

3. **Configure environment variables:**
   Create `.env.local` in the project root:
   ```env
   # App URL
   NEXT_PUBLIC_APP_URL=http://localhost:3000

   # Firebase Client SDK
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id

   # Firebase Admin SDK (server routes)
   FIREBASE_PROJECT_ID=your_project_id
   FIREBASE_CLIENT_EMAIL=your_service_account_email
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

   # Optional AI Story / Label OCR Providers (comma-separated *_KEYS also supported)
   GEMINI_API_KEY=your_gemini_api_key
   GROQ_API_KEY=your_groq_api_key
   OPENROUTER_API_KEY=your_openrouter_api_key

   # Optional Billing (Razorpay)
   RAZORPAY_KEY_ID=your_razorpay_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_key_secret
   RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle and run TypeScript checks |
| `npm run start` | Serve the production build locally |
| `npm run lint` | Run ESLint across the repository |
| `npm test` | Run the Vitest unit test suite |

---

## Key Project Paths

```text
app/
  api/                  # Auth, product lookup, label OCR, summarize, export/delete, billing
  components/           # BarcodeScanner, LabelOcrFlow, ProductVerdictCard, UI primitives
  history/              # Local 30-day scan history & side-by-side compare
  lib/                  # localHistory, localProductCache, productLookup, units, scoring, apiClient
  product/[barcode]/    # Public SEO nutrition page with stale-data banner
  scan/                 # Authenticated scanner hub with lazy camera/OCR & local-first lookup
  offline/              # Offline fallback page served by public/sw.js
public/sw.js            # Lightweight offline-first PWA service worker
__tests__/              # Vitest unit tests
docs/landing-page.png   # Landing page screenshot used in this README
```

---

## Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/my-change`)
3. Run `npm test`, `npm run lint`, and `npm run build`
4. Open a Pull Request

---

## License

This project is licensed under the MIT License.
