# UNDERMAP

**Bengaluru Underground Infrastructure Protection Platform**

UNDERMAP is a GIS web application for planning excavations in Bengaluru and protecting the utilities already underground: water, sewage, gas, electrical, telecom/fibre and stormwater. Contractors plan trenches and spot pits on the map. The platform screens each plan against registered infrastructure, protected structures, buildings and water bodies. Civic administrators review the resulting permit applications. Every excavation is then tracked from approval to verified completion.

```
npm install
npm run dev        → http://localhost:5173
```

No accounts, API keys or Docker are needed to run it locally. Without Supabase settings, the app starts a bundled API server backed by an embedded **PostgreSQL 17 + PostGIS** database (PGlite). That database runs the *same* migrations and Row Level Security policies that you deploy to Supabase.

---

## First run: no demo data, no default accounts

UNDERMAP ships with **no sample data and no default credentials**.

1. On first start the database is empty and every page redirects to **/setup**.
2. The first person to register becomes the **Super Administrator**. The server creates the account and the installation record in one locked transaction, so two simultaneous registrations cannot both succeed: the second gets HTTP 409.
3. After that, public administrator registration is permanently closed. The administrator creates organisations and invites users. Contractor self-registration is **off** by default. When it is enabled (Settings → Registration), new contractor accounts start **inactive** until an administrator activates them.
4. The browser is recorded as a *device* using a random installation identifier stored locally, for the audit trail. This is not fingerprinting, and it never replaces signing in.

### Data policy

- Nothing is fabricated: no random coordinates, simulated sensor values, invented KPIs or placeholder permits.
- Empty modules show genuine empty states. For example, the zero-strike KPI reads *Insufficient Historical Data* until enough verified excavations exist, and network health reads *Live Sensor Integration Not Available.* until a real device reports.
- Money is always labelled **Estimated Cost**. Every rate shows its source type: configured estimate, official published rate (requires a citation) or a user-entered contract rate.
- Absence of records is never treated as "clear ground". Screening reports *Data Verification Required* instead.
- Test fixtures exist only in automated tests, which use in-memory databases thrown away after each run.

---

## Modules

| Module | What it does |
|---|---|
| **GIS Map & Planning** | Leaflet map centred on Bengaluru. **Basemaps:** Google Roadmap, Satellite, Hybrid and Terrain through the Map Tiles API when a key is configured; otherwise OpenStreetMap, Esri Light Gray, Esri World Imagery, Esri Imagery with roads and labels, and OpenTopoMap. A failing provider falls back automatically. **3D:** a tilted, rotatable view on Google vector maps when a Map ID is configured. **Search:** live Bengaluru search over places, roads, record codes and "lat, lng" input, using Google Places (New), then Photon, then rate-limited Nominatim. A coverage banner separates basemap coverage from *registered infrastructure* coverage. |
| **Excavation planning** | **Linear A→B** trenches (A/B markers, bends, drag to edit) and **Spot Pits** (length and orientation). Trench width becomes a Turf-buffered corridor. Screening runs live while you edit. **Scan buildings & water (OSM)** stores OpenStreetMap buildings, schools, hospitals, offices and water bodies through Overpass. **Find safer alternatives** generates offset and road-following (OSRM) alignments, re-screens each one, and shows only those that are genuinely better, in cyan with an equal-length tolerance. |
| **Conflict detection** | Server-side PostGIS screening of the corridor against registered utilities (horizontal and vertical clearances per utility), protected structures, OSM obstacles and approved safe-dig corridors. Results are *No Potential Conflict Detected*, *Potential Conflict*, *High-Priority Engineering Review Required* or *Data Verification Required*. **Blocking findings stop submission on the backend**, with the reasons listed. Every result is labelled a preliminary warning. |
| **Permit management** | Queue with search, status and screening filters, sorting and pagination. The detail view shows the screening snapshot, Estimated Cost, notes, GPR readiness and the decision. Reviewers can approve (with conditions), request changes or reject. Approval is refused for blocked routes. Permit numbers look like `UMP-2026-00001`. |
| **Field readiness** | 10-item **GPR (400 MHz) checklist** with notes and a PDF export. It is required before submitting routes that need field verification. **Depth cross-section** (0.5–3.5 m) with known utility depths and *Depth Not Verified* markers. **CBYD site-pack PDF.** **Helplines:** BESCOM 1912, GAIL 1906, BWSSB 1916, BBMP 1533 and emergency 112, with a note to verify them. |
| **Voice announcements** | Screening results are spoken in English, then Kannada, then Hindi, with Mute, Stop and Replay. Languages without an installed voice are skipped and reported, never faked. |
| **Excavation tracking** | Approved → Excavation Ready → Started → In Progress → Dig Completed → Post-Dig Inspection → Verified Completed → Closed. Authorities can suspend and resume, with a reason. The post-dig report records actual depth, material, bedding, restoration, utility-strike declaration and attachments, then goes through authority verification. |
| **Utility infrastructure** | Existing-asset register with provenance (source, reference, verification status, operational status). **GeoJSON import** with per-feature error reporting. Safe-dig corridors are drawn as dashed green polygons; they count as *approved* only with authority, reference and date. Protected structures can also be registered. |
| **Cost engine (INR)** | Configurable rate table (materials, trenching per method, ROW charges, restoration, GPR, CGST/SGST), each rate with its source. Estimates show line items, duration, excavated volume and, for trenchless work, CO₂ savings. |
| **Dashboard & reports** | KPIs computed from the database: pending permits, active digs, registered span, Estimated CapEx, zero-strike safety (only after a minimum sample), open blocking findings and sensor reporting. Charts, CSV export and a print view. |
| **Network health** | Registered SCADA/IoT devices push readings to `POST /api/telemetry/ingest` with a per-device key that is shown once. Only received values are displayed. |
| **Administration** | Organisations, contractors, users (invite, activate, role), utility categories, clearances, thresholds, pricing, registration policy, audit log and notifications. |

### Roles (enforced by the database, not only the UI)

| | Super Admin | Civic Administrator (utility authority) | Contractor | Network Engineer | Viewer |
|---|---|---|---|---|---|
| View registered / approved infrastructure | ✓ | ✓ | ✓ | ✓ | ✓ |
| Plan routes and pits, submit permits (assigned projects) | ✓ | ✓ | ✓ | ✓ | – |
| Review permits, suspend works, verify completion | ✓ | own organisation only, never their own submission | – | – | – |
| Register / import existing infrastructure, corridors, structures, sensors | ✓ | ✓ (own organisation) | – | – | – |
| Edit another organisation's approved infrastructure | – | – | – | – | – |
| Users, organisations, pricing, settings | ✓ | – | – | – | – |

Users can never change their own role. A contractor who tries to save an "existing" record has it stored as a proposal tied to one of their projects.

---

## Architecture

```
React 19 + TypeScript + Vite 8 + Tailwind 4 (Radix, Lucide, Recharts, Leaflet/react-leaflet, Turf, jsPDF)
        │  src/lib/api.ts  (typed calls to database functions)
        ▼
src/lib/backend ── Supabase JS  (when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set)
              └─ local API      (otherwise: server/ → Express 5 + PGlite on 127.0.0.1:8787, proxied at /api)
        ▼
PostgreSQL + PostGIS  ← supabase/migrations/*.sql (single source of truth, applied once each, in order)
```

- **The database is the API.** Business operations are PostgreSQL functions returning JSON, for example `screen_route`, `submit_permit`, `review_permit`, `advance_lifecycle` and `kpi_stats`. They are called through `supabase.rpc()` or, locally, through `POST /api/rpc/:fn`, which uses PostgREST's named-argument contract. Function names starting with `_` are never callable.
- **Row Level Security** is on for every table. API roles can only `SELECT` what RLS allows. Every write goes through a `SECURITY DEFINER` function that validates input and checks authorisation. Local mode applies RLS too: each request runs with `SET LOCAL ROLE` and Supabase-compatible JWT claims.
- **Auth (local mode):** bcrypt passwords and HS256 JWTs. Login and setup/registration are rate-limited. E-mail verification links are written to `data/mail-outbox.log`, because local mode has no SMTP.
- **Uploads (local mode):** JPEG, PNG, WebP or PDF up to 10 MB. Content is sniffed, files are stored outside the web root with a SHA-256 hash, and downloads are authorised per request.
- **Audit log:** every create, update, submit, review, lifecycle step, import, pricing change and administrative action is written to `activity_logs` by the database.

### Migrations

`supabase/migrations/2026121100000{1..6}` hold the original schema. `…7_platform_schema` removes the old fictional demo dataset and adds the Bengaluru platform tables (installation, devices, corridors, obstacles, permits, GPR, lifecycle, post-dig reports, pricing, sensors, attachments). `…8_platform_functions` holds the API, `…9_registration_hardening` adds the sign-up rules, and `…10_planning_depth_guard` adds the backend 0.5–3.5 m planned-depth rule. Migrations are recorded once applied. To change behaviour, add a new migration; never edit an applied one.

---

## Scripts

| Command | |
|---|---|
| `npm run dev` | API server (watch mode) and Vite dev server |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm start` | Serve `dist/` and the API from one process (local mode) on http://127.0.0.1:8787 |
| `npm run typecheck` / `npm run lint` | `tsc -b` / Oxlint with `--deny-warnings` (empty `catch` blocks are errors) |
| `npm test` | Vitest: unit tests plus database, security and workflow tests against an in-memory PostgreSQL + PostGIS |
| `npm run test:e2e` | Playwright on desktop, tablet and mobile against an isolated stack. First run: `npx playwright install chromium` |
| `npm run db:reset` | Delete the local database. It is re-created **empty** on the next start (first-run setup again) |
| `npm run db:inspect` | Print table counts of the local database |

## Testing

```
npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e
```

- **Unit tests** (`tests/unit`) cover CSV and formula-injection guards, geodesic length, GeoJSON conversion, the permission matrix, form validation, the password policy, and the login page. That includes checks for no demo credentials and the redirect to setup on a new installation.
- **Database / security tests** (`tests/db/api.test.ts`) start from an **empty** in-memory database. They check:
  - Empty initial state and race-safe first-admin creation.
  - Internal functions are hidden; public sign-ups are inactive.
  - No self-elevation of roles; tables are read-only for API roles.
  - Data-gap screening; provenance is required for existing records.
  - Blocking near a registered gas main, and the backend depth range.
  - Cross-organisation isolation and the GPR gate.
  - Sourced cost estimates; permit listing and review (authority-only, reason required, conditions).
  - The full lifecycle including suspension and post-dig verification.
  - The KPI minimum sample, corridors, GeoJSON import, and telemetry with device keys.
  - Every read API for every role, and the audit trail.
- **End-to-end tests** (`tests/e2e`) start their own API and web server on ports 8788 and 5174 with an in-memory database. `global-setup.ts` performs first-run setup through the real HTTP API and creates fixtures with per-run passwords written to the OS temp directory. The tests then:
  - Log in with each role, and check role restrictions, forged tokens and that setup cannot be repeated.
  - Open every module with zero console errors; check KPI and health empty states, basemap switching and search.
  - Run the full UI flow: plan a route → *Data Verification Required* → submission refused until the GPR checklist is done → permit submitted → hidden from another contractor → approved with conditions → excavation tracking.
  - Check responsive layouts.

  Test output goes to the OS temp directory, because OneDrive sync locks trace files inside the project folder.

---

## Deploying with Supabase

1. Create a Supabase project. PostGIS is enabled by the first migration.
2. Link and push the schema with the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
3. Deploy the user-invitation function. It is the only code that uses the service-role key, and only on Supabase's servers:
   ```
   supabase functions deploy admin-create-user
   ```
4. **Authentication settings:**
   - Set the Site URL and add `<your-url>/reset-password` and `<your-url>/verify-email` as redirect URLs.
   - Configure SMTP.
   - Public e-mail sign-up may stay enabled. The database makes every self-registered account inactive with the lowest role. The first account claims the installation through `claim_first_admin`, and later ones need administrator activation.
5. **Storage:** create a private bucket named `attachments`. Add policies that let authenticated users upload only under their own `<user-id>/` prefix and read objects only when `attachment_access()` allows it. Files are recorded with `register_attachment`.
6. Build the frontend with the public values only:
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon public key>
   VITE_GOOGLE_MAPS_API_KEY=<browser key, referrer-restricted>   # optional
   VITE_GOOGLE_MAPS_MAP_ID=<vector map id>                       # optional, for 3D
   npm run build      # deploy dist/ to any static host with SPA fallback to index.html
   ```

The **service-role key must never be placed in a `VITE_` variable or anywhere in the frontend.**

Single-server deployment without Supabase: `npm run build && npm start`. Set `UNDERMAP_JWT_SECRET` and `APP_ORIGIN`, and put the server behind an HTTPS reverse proxy. The API listens only on 127.0.0.1.

## Configuration (`.env`, see `.env.example`)

| Variable | Required? | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Only for Supabase mode | Public project URL and anon key |
| `VITE_GOOGLE_MAPS_API_KEY` | No | Google basemaps (Map Tiles API), Places (New) search, Maps JavaScript API |
| `VITE_GOOGLE_MAPS_MAP_ID` | No | Vector Map ID; enables the tilted 3D view |
| `API_PORT`, `UNDERMAP_JWT_SECRET`, `UNDERMAP_DATA_DIR`, `UNDERMAP_DB`, `APP_ORIGIN` | No | Local API server settings |

## External configuration still required for production

These cannot be done from the codebase and need an operator:

1. **Google Maps Platform:** a browser API key restricted by HTTP referrer to your domains and to the Map Tiles API, Maps JavaScript API and Places API (New), plus a **vector Map ID** for 3D. Without them, the open basemaps and Photon/Nominatim search are used, and the 3D button explains why it is disabled.
2. **Production tile and geocoding capacity:** OpenStreetMap tiles, Nominatim, Photon, Overpass and the public OSRM demo router are community services with fair-use policies. They suit light, interactive use. For production traffic, use Google (above), a commercial provider, or self-hosted instances. Endpoints are in `src/components/map/mapConfig.ts`, `src/lib/geocode.ts`, `src/lib/overpass.ts` and `src/lib/planning.ts`.
3. **Supabase mode:** the SMTP, redirect URLs and `attachments` bucket policies described above. In Supabase mode, telemetry ingestion also needs an Edge Function that verifies the `X-Device-Key` header and calls `_ingest_readings` with the service role. Local mode already provides `POST /api/telemetry/ingest`.
4. **Rates and clearances:** the pricing table starts with clearly labelled *configured estimates*. Replace them with your BBMP/BWSSB schedule-of-rates or contract rates, and confirm the utility clearance table with the utility owners.
5. **Infrastructure data:** import the utilities' as-built or GIS data (GeoJSON) with its source. Until then, screening correctly reports *Data Verification Required*.
6. **Helpline numbers** are shown with a "verify validity" note. Confirm them with the utilities before go-live.

## Known limitations

- **Screening is preliminary 2D/2.5D GIS screening** using recorded depths. A map intersection is not a confirmed clash, and the absence of a record is not proof of clear ground. Verify on site with GPR, trial pits or utility locators.
- **Voice announcements** depend on the voices installed in the user's browser and operating system. Kannada and Hindi are skipped, and reported, when no voice exists.
- **Local mode has no e-mail.** Verification and password-reset links are written to `data/mail-outbox.log` and the server console.
- **Stored screenings are snapshots.** Changing thresholds, clearances or obstacle data does not re-screen permits already submitted. Open the route to see a fresh live screening.
