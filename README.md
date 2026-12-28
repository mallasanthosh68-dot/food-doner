# HarvestShare (food doner)

A community web app for donating surplus fresh food and booking remaining portions for local pickup — built with React, Vite, Express, Firebase Auth, Cloud Firestore, and Google Cloud Run.

**Live demo:** https://harvestshare-443877247415.asia-east1.run.app

## Features

- **Live Surplus Food Listings** — Browse remaining fresh food without a sign-in wall, complete with portion progress bars, urgency timers, search, category chips, dietary tags, and an *In stock only* toggle.
- **Atomic Portion Booking** — Reserve exact portions via backend Firestore transactions (`POST /api/bookings`) so concurrent bookings can never over-claim.
- **QR Pickup Pass & Quick Code Verifier** — Every confirmed reservation generates a scannable, downloadable offline PNG QR pass (`HARVESTSHARE|<code>|<bookingId>`), and donors get a fast `HS-XXXXXX` verification bar.
- **Auto-Release Holds & "I'm On My Way" Check-In** — Unconfirmed holds expire before closing and automatically release portions back to the listing; tapping **On my way** locks the hold.
- **Smart Waitlist** — Join waitlists on sold-out listings and get highlighted immediately when cancellations or expired holds reopen portions.
- **Food Safety & Shelf-Life Stamp** — Displays storage temperature (`Hot`, `Chilled`, `Room temp`), preparation time, allergens, and reheating tips.
- **Inverted Community Request Board** — Shelters, NGOs, hostels, and community groups post what they need today; donors pledge portions directly toward real demand.
- **Event / Bulk Rescue Mode & Impact Certificate** — Dedicated bulk batch flow (30–500 meals), live community impact ledger (portions rescued, est. kg saved, CO₂e avoided), and downloadable printable Impact Certificates.
- **Flash (<90m) Rescue & Distance Check** — Spot listings closing soon, take remaining bundles in one tap, check real distance via optional GPS pins, and launch Google Maps directions.
- **Scroll & 3D Scroll Animations** — Top scroll progress indicator, continuous 3D hero depth stage, scroll-driven 3D reveals (with `IntersectionObserver` fallback), and subtle pointer-driven 3D card tilt respecting `prefers-reduced-motion`.

## Project Structure

```text
├── public/images/          # Custom editorial food photography
├── src/
│   ├── components/         # BookDialog, DonateDialog, MyActivityDialog, RequestDialog, QrPass
│   ├── hooks/              # useScrollMotion (scroll progress + 3D parallax/reveal fallbacks)
│   ├── App.tsx             # Main HarvestShare application
│   ├── api.ts              # Authenticated backend API wrappers
│   ├── constants.ts        # Categories, tags, distance math, impact certificate generator
│   ├── firebase.ts         # Firebase Web SDK setup & Google Sign-In
│   ├── index.css           # Editorial warm design system & 3D scroll styles
│   └── types.ts            # TypeScript interfaces matching firebase-blueprint.json
├── server.js               # Express 5 API + static SPA server (Firebase Admin SDK)
├── firestore.rules         # Server-mediated security rules (audited 5/5)
├── firebase-blueprint.json # Firestore collection schema blueprint
├── package.json
├── vite.config.js
└── tsconfig.json
```

## Run Locally

### Prerequisites
- Node.js 22+
- A Google Cloud / Firebase project with Google Sign-In and Firestore enabled (the included `firebase-applet-config.json` points to the app's Firebase Web config; backend routes require Application Default Credentials such as `gcloud auth application-default login` or `GOOGLE_APPLICATION_CREDENTIALS`).

### Commands

```bash
npm install
npm run build
npm start
```

Open `http://localhost:8080` in your browser.

For frontend development with hot reload:

```bash
npm run dev
```

To lint Firestore security rules:

```bash
npm run lint:rules
```
