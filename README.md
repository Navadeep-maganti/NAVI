# NAVI — Navigation Aware Vigilance Intelligence

**Context-Aware Personal Safety & Behavioral Intelligence Platform**

NAVI combines personalized spatial-temporal behavioral modeling, geospatial area-safety intelligence, travel-aware adaptation, user-declared activity sessions, and real-time emergency dispatch to surface genuine risks early while preventing false alarms.

---

## Architecture

```mermaid
flowchart LR
  Mobile["Mobile Client (Expo / React Native)"] <-->|"REST + Socket.IO"| API["Node.js / Express Backend (:5000)"]
  Share["Browser Live-Share Map (Leaflet + Esri)"] <-->|"Socket.IO + Share Token"| API
  API <-->|"Mongoose (2dsphere + TTL)"| DB[("MongoDB")]
  API <-->|"HTTP / JSON"| ML["FastAPI ML Service (:8000)"]
  OSM["OpenStreetMap Overpass API"] -->|"scripts/sync_osm_area_risk.py"| API
```

- **`frontend/`** — React Native (Expo + TypeScript) mobile app featuring an Obsidian & Warm Signal interface across 5 tabs (**Watch**, **Radar**, **Activity**, **Alerts**, **Circle**) plus **Preferences & Privacy**, background GPS tracking (`expo-task-manager`), push alerts, and multi-layer `react-native-maps` visualization (clusters, routine corridors, 7-day trails, and area safety zones).
- **`backend/`** — Express API, JWT authentication, Socket.IO real-time messaging, MongoDB persistence, context-aware decision engine, hysteresis/cooldown escalation service, travel-mode state machine, Nodemailer/webhook alerting, and browser live-share map view.
- **`ml_service/`** — FastAPI microservice using NumPy and scikit-learn (Haversine DBSCAN clustering, feature engineering, behavioral deviation scoring, rolling adaptive EMA learning, temporary trip learning, and environmental-behavioral risk fusion).
- **`scripts/`** — Real-world GPS trace replay (`replay_real_data.py`), OpenStreetMap area-risk sync (`sync_osm_area_risk.py`), ML evaluation (`evaluate_ml.py`), and demo/submission seeding (`reset_user_submission.js`, `seed_personal_routine.py`).

---

## End-to-End Monitoring & Decision Flow

```mermaid
flowchart TD
  Auth["1. Register / Login (/api/auth)"] --> Setup["2. Setup Preferences, Consent, Push Token & OTP-Verified Contacts"]
  Setup --> GPS["3. Foreground & Background GPS Updates (/api/location/update + timezoneOffsetMinutes)"]

  GPS -->|"Emits location:updated & live-share:location"| Share["Live Share Viewers (/share/:token - Leaflet + Esri)"]
  GPS -->|"After 50+ pts & 7+ days (2+ distinct days)"| Learn["4. DBSCAN Learning & Adaptive 30-Day EMA (excludes alert & trip windows)"]
  Learn --> Profile["Home Profile: Regular Places (<=250m), Routine Routes & Time Baselines"]

  Profile --> TravelCheck{"Distance from Home Clusters?"}
  GPS --> TravelCheck
  TravelCheck -->|"> 25 km (Travel Prompt)"| TravelMode["Travel Mode: Roaming or Local Pattern (12+ pts / 4+ hrs -> Temp Clusters)"]
  TravelCheck -->|"<= 5 km Return"| ReturnHome["Auto Return-Home Cleanup (Archive Completed Trip Window)"]
  ReturnHome --> Profile

  Profile --> Assess["5. Safety Assessment (/api/ml/safety-assessment)"]
  TravelMode --> Assess
  Area["Area Risk (OSM Safe Hubs -0.15 + Crowd Reports 30d TTL)"] --> Assess
  Session["Active Safe Session (/api/safe-sessions)"] --> Assess

  Assess -->|"Area + Behavioral + Unexpected Stillness (>=15m in 30m)"| Decision{"Context-Aware Decision Engine"}
  Decision -->|"Applies Daytime 0.75x Suppression, Session & Travel Adjustments"| RiskSplit{"Contextual Risk Level?"}

  RiskSplit -->|"low / moderate"| NoAlert["none / log_only (No Alert)"]
  RiskSplit -->|"elevated / critical"| Gate{"Hysteresis & Cooldown Gate"}

  Gate -->|"1st reading (<0.85) or within 300m safe / 30m escalated cooldown"| Hold["Hold / Suppress Duplicate Check-In"]
  Gate -->|"2 readings in 3m, >=0.85 critical, or +0.25 risk spike"| Checkin["6. Auto Check-In (pending_checkin • 60s-120s)"]

  Checkin -->|"User taps I'm Safe (+ custom duration)"| SafeCooldown["resolved_safe (300m / 45m+ Cooldown)"]
  Checkin -->|"User taps Need Help or 60-120s timeout"| Escalate["Escalate & Notify Verified Contacts (Email, Webhook, Socket.IO)"]

  ManualSOS["Manual SOS (5s Countdown -> /api/alerts/sos)"] --> Escalate
  Escalate --> Share
```

---

## Core Features & Handling Cases

### 1. Clustered Locations, Routine Paths & Adaptive Learning
- **Spatial DBSCAN Clustering:** Learns each user's recurring places using Haversine DBSCAN (`eps = 100 m`, `min_samples = 5`) with 95th-percentile familiar boundaries capped at `250 m` (`MAX_FAMILIAR_RADIUS_METRES`, minimum `100 m`).
- **Routine Corridors & Time Baselines:** Extracts recurring cluster-to-cluster transitions (within a `2-hour` trip gap), local-timezone hourly/weekday distributions (preserving client `timezoneOffsetMinutes`), and speed baselines.
- **Speed Decoupling:** Travel speed (`abnormalMovement`) is intentionally excluded from anomaly risk scoring so cycling, buses, trains, or highway drives do not cause false safety alerts.
- **Data Sufficiency & Multi-Day Guard:** Requires at least **50 valid checkpoints spanning 7+ days** before activating personal anomaly scoring (`profileReady: false` until ready), and requires clusters to appear on **2+ distinct calendar days** so one-off visits are not treated as permanent routines.
- **Rolling Adaptive Learning (30-Day EMA):** Automatically re-clusters stale profiles every 6 hours (or on demand via `POST /api/ml/behavior-profile/adapt`), blending baselines via Exponential Moving Average (`adaptationRate = 0.35`).
- **Returning-Home & Anomaly Exclusion:** Excludes escalated emergency alert windows (`-15m` to `+30m`) and archived trip windows (`completedTripWindows`) during re-clustering so vacations or past incidents never corrupt the user's home profile.

---

### 2. Area Safety Intelligence
- **Geospatial Area Risk (`AreaRisk`):** `2dsphere`-indexed zones score environmental risk using spatial decay (`1.0` inside `radiusMetres`, linear fade to `2× radius`), temporal multipliers (`dayMultiplier`, `nightMultiplier`, `weekendMultiplier`), late-night baseline (`22:00–05:00`), and low-GPS-confidence fallback (`accuracy > 50 m`).
- **Safe Hub Mitigation:** Verified safe hubs (`police`, `hospital`, `transit_station` with `baseRiskScore <= 0.1`) apply up to **`0.15` risk mitigation** when nearby.
- **Objective OpenStreetMap Sync:** `scripts/sync_osm_area_risk.py` imports Overpass API features—unlit paths (`lit=no`) and safe hubs (`police`, `hospital`, `public_transport=station`)—with mirror fallback and proper request headers into `POST /api/area-risk/official` (`X-Admin-Key` protected).
- **Spam-Resistant Crowd Reports with 30-Day Auto-Expiry:** User-submitted hazards (`POST /api/area-risk`) lock to `source: "crowd_report"`, start at low confidence (`0.25`), prevent duplicate submissions by the same user (`409 Conflict`), scale confidence up to `0.85` at `4+` distinct reporters, and expire automatically after **30 days** (`expiresAt` refreshed when corroborated).

---

### 3. Context-Aware Decision Engine & Anti-False-Alarm Handling
- **Daytime Location Suppression:** During daytime hours (`06:00` up to the user's `lateNightThreshold`, default `23:00`), `unusualLocation` is dampened (**`0.75×`**) so daytime errands or visiting new neighborhoods do not spam check-ins.
- **Personal Late-Night Threshold:** Respects each user's configured `lateNightThreshold` (`18–23`) when no physical hazard zones match (`before_user_late_night_threshold`).
- **Declared `SafeSession`:** Users can declare timed activities (`commute`, `jogging`, `cycling`, `night_shift`, `traveling`, `social_event`, `custom`) to suppress time/location alerts and dampen residual scores (`0.6×`) within a session anchor radius.
- **Unexpected Stillness Detection:** Flags prolonged stillness (**`>= 15 min` within `30 m`**) **only** when the user is both in an unfamiliar location (`unusualLocation >= 0.4`) and in an elevated-risk context (`env >= 0.45`, or `env >= 0.35` at night)—preventing false triggers at home, inside safe sessions, or while roaming in Travel Mode.
- **2-Reading Hysteresis + Extreme-Risk Bypass:** Requires **2 elevated readings within 3 minutes** (`HYSTERESIS_WINDOW_MS`) before issuing a check-in to filter transient GPS drift—while extreme critical scores (**`>= 0.85`**) bypass hysteresis immediately for zero delay in genuine danger.
- **Perimeter + Duration Safe Cooldown (with Risk-Spike Override):** Confirming *"I'm Safe"* pauses repeat check-ins within **`300 m`** for **`45 minutes`** (or a user-selected duration up to `12h`). If contextual risk spikes by **`+0.25` or more** inside that window, the cooldown is overridden immediately.
- **Post-Escalation Deduplication:** Suppresses duplicate check-in prompts for **`30 minutes`** after an active emergency escalation (`ESCALATED_COOLDOWN_MS`).

---

### 4. Auto Travel Detection & Temporary Trip Learning
- **Automatic Trip Detection:** Moving **`> 25 km`** outside all learned home clusters triggers a Travel Mode prompt (`travel:prompt` via Socket.IO + push notification, throttled to once per `12 hours`).
- **Roaming & Local Pattern Modes:**
  - **`roaming`:** Suppresses home-based `unusualLocation` and `unusualRoute` signals so out-of-town exploration relies on environmental risk + stillness checks.
  - **`local_pattern`:** Once **`12+` checkpoints spanning `4+` hours** accumulate during the trip, `learn_temporary_travel_profile` (`eps = 120 m`, `min_samples = 4`) clusters temporary stays (hotel/venue/office) and trip corridors without polluting the home profile.
- **Automatic Return-Home Cleanup:** Returning within **`5 km`** of any learned home cluster automatically ends Travel Mode, archives the trip window into `completedTripWindows`, and restores home vigilance.

---

### 5. Manual SOS, Escalation, Security & Privacy
- **Manual SOS & 5-Second Countdown:** Dashboard and Alerts screens launch a 5-second `SosCountdownModal` (`Cancel` / `Send Now`) -> `POST /api/alerts/sos` -> immediately starts live location sharing and notifies active `TrustedContact`s via Socket.IO, email (`Nodemailer`), and optional webhook (`ALERT_WEBHOOK_URL`).
- **Check-In Timeout Escalation:** Overdue `pending_checkin` alerts (`120s` standard, `60s` for `confirm_sos`) escalate automatically via a 30-second background sweep when `autoAlertTrustedContacts` is enabled.
- **Live Share Map View (`/share/:token`):** Public browser view rendered with Leaflet.js and Esri World Street Map tiles (`Referrer-Policy: origin`), receiving live `live-share:location` and `emergency:status` updates over Socket.IO.
- **Trusted Circle Permissions & OTP Verification:** Each contact supports 6-digit verification codes and independent `notifyOnEmergency` / `canViewLiveLocation` switches.
- **Security & Privacy Controls:**
  - Production startup guards (`JWT_SECRET` strength checks, `CORS_ORIGIN`, `trust proxy` for reverse proxies, graceful shutdown).
  - Rate limiters on `/api/auth` and `/api/ml`, Helmet headers, and `GET /health` checking MongoDB + ML connectivity.
  - Revoking `locationTrackingConsent` enforces `403` on `/api/location/update`; users can configure retention (`7`/`30`/`90` days) or permanently purge all GPS/profile/alert data via `DELETE /api/privacy/location-data`.

---

## Quick Start

### Option A: Docker Compose (Recommended)
```powershell
docker compose up --build
```
Starts MongoDB (`:27017`), FastAPI ML Service (`:8000`), and Node.js Backend (`:5000`) with built-in health checks. See [DEPLOYMENT.md](DEPLOYMENT.md) for production & EAS mobile build setup.

### Option B: Local Development
1. **Configure `backend/.env`** (copy from `backend/.env.example`) and **`frontend/.env`** (`EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000`).
2. **Start the ML service:**
   ```powershell
   cd ml_service
   python -m pip install -r requirements.txt
   python -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. **Start the backend:**
   ```powershell
   cd backend
   npm install
   npm start
   ```
4. **Start the mobile client:**
   ```powershell
   cd frontend
   npm install
   npx expo start
   ```

---

## API Overview

| Domain | Endpoints | Auth |
| :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/change-password`, `POST /api/auth/device-token` | Public / JWT |
| **Location** | `POST /api/location/update`, `GET /api/location/history` | JWT (`Bearer`) |
| **ML & Safety** | `GET /api/ml/behavior-profile`, `POST /api/ml/behavior-profile/learn`, `POST /api/ml/behavior-profile/adapt`, `POST /api/ml/safety-assessment`, `POST /api/ml/travel-mode/respond`, `GET /api/ml/travel-mode` | JWT (`Bearer`) |
| **Area Risk** | `POST /api/area-risk`, `GET /api/area-risk/nearby` | JWT (`Bearer`) |
| **Area Risk (Admin)** | `POST /api/area-risk/official`, `PATCH /api/area-risk/:id` | `X-Admin-Key` |
| **Safe Sessions** | `POST /api/safe-sessions`, `GET /api/safe-sessions/active`, `PATCH /api/safe-sessions/:id/end` | JWT (`Bearer`) |
| **Alerts & SOS** | `GET /api/alerts`, `POST /api/alerts/sos`, `POST /api/alerts/:id/respond`, `POST /api/alerts/:id/resolve`, `POST /api/alerts/process-escalations` | JWT (`Bearer`) |
| **Live Share** | `POST /api/live-share/start`, `POST /api/live-share/stop`, `GET /api/live-share/active`, `GET /api/live-share/view/:token`, `GET /share/:token` | JWT / Share Token |
| **Contacts & Prefs** | `/api/contacts`, `/api/contacts/:id/request-verification`, `/api/contacts/:id/verify`, `/api/preferences` | JWT (`Bearer`) |
| **Privacy & Health** | `GET /api/privacy`, `PATCH /api/privacy/consent`, `DELETE /api/privacy/location-data`, `GET /health` | JWT / Public |

---

## Testing, Seeding & Evaluation

- **Backend Unit & Security Tests:**
  ```powershell
  cd backend
  npm test
  ```
- **Frontend TypeScript Check:**
  ```powershell
  cd frontend
  npx tsc --noEmit
  ```
- **ML Precision, Recall & False-Positive Evaluation:**
  ```powershell
  python scripts/evaluate_ml.py
  ```
- **Sync OpenStreetMap Area Risk Data:**
  ```powershell
  python scripts/sync_osm_area_risk.py --lat 16.8333 --lon 81.5278 --radius 3000 --admin-key your-admin-key
  ```
- **Replay Real GPS Datasets (`.plt` / `.gpx` / `.csv` / `.zip`):**
  ```powershell
  python scripts/replay_real_data.py --input "path\to\Geolife\Data\000\Trajectory" --email user@example.com
  ```
- **Reset & Seed Submission Dataset:**
  ```powershell
  node scripts/reset_user_submission.js
  ```
