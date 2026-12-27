# For Her Panamá

**Your beauty, one tap away.** For Her is a booking platform that connects women in Panama with verified beauty salons and certified at-home professionals (hair, face, nails, body). Built for the AWS **Amplify Your Ideas** hackathon (category: `#commercial-potential`).

*Español más abajo.*

## What it does

- **First launch in 3 languages** (Spanish, English, Brazilian Portuguese): many nationalities live in Panama.
- **Salon or at-home first:** the client chooses where she wants the service, then browses by **body zone** (Hair, Face, Nails, Body) or searches with synonyms ("uñas", "blower", "cera").
- **Map and results** recommended by proximity (0.5) and rating (0.3); the 0.2 for availability is a fixed value for now. Square pins for salons, round pins for at-home professionals.
- **Booking in a few taps:** service, day, time, professional and (at home) address. The **server** sets the price, end time and status: the browser never decides them.
- **Salons serve at their own location; independent professionals go to the client.** The database rejects overlapping bookings and confirmed events, for the client and for the independent professional.
- **Pay the business directly:** the client picks one of the methods it accepts (Yappy, cash, card, bank transfer or ACH Xpress). For Her does not charge clients.
- **Salon panel ("control tower"):** accept or decline requests, assign a professional, mark as paid, start, complete or no-show, reply to reviews, and a **value report** (new clients brought by For Her, completed bookings, revenue, average rating).
- **For Her Pro (`/pro/`)**, a second app for professionals: independents manage requests, services, promotions, photos and payments; salon stylists link with a code and see only their own day.
- **Photos:** salons upload a logo and a gallery (swipeable carousel); professionals upload a portrait and their work.
- **Promotions, coupons and gift cards** with codes validated on the server.
- **Verified before going live:** signing up is quick and asks for no documents. The owner then uploads them, For Her approves or returns each one in `/admin/`, and only then activates the account. The database rejects activation without them, and copies are deleted 90 days after review.
- **Certificates:** a new at-home service stays under review until For Her approves the professional's certificate in `/admin/`.
- **Emails in 3 languages** (verification, password reset, and confirmed, rescheduled, cancelled and reminder messages for appointments).
- **Account security:** two-step verification and passkeys.
- **5-star reviews** only for completed appointments, once per appointment.

## Architecture (AWS)

| Layer | Service |
|---|---|
| Web hosting | AWS Amplify Gen 3, Basic (free) plan |
| Database | Amplify managed PostgreSQL, with row level security on every table |
| Sign-in | Amplify Auth (email and password, two-step verification, passkeys; Google and Apple are shown as "coming soon") |
| API | Amplify Data API (PostgREST-compatible) from the browser |
| Business rules | PostgreSQL triggers: price, end time, state machine, one booking per slot |
| Email | Amazon SES, sent from a small Node server (`server/`) with an IAM user limited to one sender |
| Map | Amazon Location Service (Maps API v2, Standard style) drawn with MapLibre GL JS |

Security model: the browser only has the publishable key. Every table has grants, RLS and policies in `migrations/`. A client sees only her own appointments; a salon owner sees only her salon's appointments; reviews require a completed appointment.

## Try it without an account

```bash
npm ci
npm run dev
```

Open `/salon/?demo` (salon panel) or `/pro/?demo` (For Her Pro) on the address it prints. Both use sample data kept in the browser's memory: nothing is saved. The client app and `/admin/` need a backend.

Before pushing, run `npm run verificar`: it runs every pre-build check, builds the project and prints a short summary.

## Run it yourself

Requirements: Node.js 22.12+, the latest AWS CLI v2 (`aws amplifygen3`), an AWS account.

```bash
npm ci
aws amplifygen3 deploy            # creates the app, the backend, applies migrations/ and deploys to "preview"
```

Map: create an Amazon Location API key that only allows `geo-maps:GetTile` and `geo-maps:GetStaticMap` from your app's domains, then `aws amplifygen3 var set AMAZON_LOCATION_API_KEY <key> -e preview` and deploy again.

The deploy prints the `Visit:` URL. Local development with Docker: `aws amplifygen3 local run`.

## Demo data

`migrations/20261220170100_datos_demo.sql` and later migrations add 23 **fictitious** businesses: 12 salons and 11 independent professionals (made-up names, real Panama City neighborhoods). Their photos are licensed stock models, not real clients or professionals: see `docs/CREDITOS-FOTOS.md`. No reviews are pre-loaded. Pilot salons will appear with their real names only with written permission.

To try the salon panel with a real account on a preview deployment: open `/salon/`, create an account, and pick one under **Use a sample salon (test version only)**.

## Tests

`npm run pruebas` runs both suites on your machine and never touches preview or production. It starts a throwaway Amplify backend with `migrations/`, builds the site, serves it with the real `/api` server (no email is sent) and deletes the backend at the end. It needs Docker, AWS CLI v2, `psql` and Playwright (outside the repo: `PLAYWRIGHT=/path/to/playwright/index.mjs`).

- `scripts/prueba-e2e.mjs`: data, permissions between accounts, booking, double booking, promotions, certificates, photos and `/api`. Alone: `npm run pruebas -- e2e` (no Playwright).
- `scripts/qa-ciclo.mjs`: the same day of work in real browsers, across the client app, For Her Pro, the salon panel and administration. It uses the accounts the first one leaves ready. `PRUEBA_CAPTURAS=folder` saves a screenshot when a step stops.

Both can also run against the preview environment, never production: they check that the backend is the one the preview site uses.

```bash
SITIO_URL=https://preview-... AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... PRUEBA_PASSWORD=... node scripts/prueba-e2e.mjs
```

`scripts/prueba-documentos.sql` checks the document review cycle on a local database and rolls everything back.

It creates test accounts, so run it only against preview, never production.

## Branches and releases

One branch per task. Amplify deploys each pushed branch to a test environment. Merging into `main` does not publish to production: that is a separate step that the owner approves for each change. Project rules are in [CLAUDE.md](CLAUDE.md).

## Repository layout

```
amplify.jsonc        Amplify Gen 3 config (web build, API server, backend, sign-in)
migrations/          PostgreSQL schema, RLS policies and demo data
src/                 For Her, the client app (/)
src/salon/           Salon web panel (/salon)
src/pro/             For Her Pro (/pro/)
src/admin/           Internal administration (/admin/)
src/clave/           Forgotten password (/clave/)
src/alta/            Business sign-up
public/web/          Public website (/web)
website/             Files for the website's own Amplify project
server/              Node server for /api (appointment emails, notifications, public reviews)
correos/             Appointment emails in ES, EN and PT
email-templates/     Sign-in emails in ES, EN and PT
legal/               Legal texts (draft), published as website pages
scripts/             Pre-build checks, end-to-end tests, setup scripts
docs/                Photo credits, evidence of the AWS skill used
```

## Notifications (businesses)

Transactional outbox: a trigger writes a row in `notificaciones` in the same transaction that creates the booking, event request, cancellation or review. `POST /api/avisos/despachar` (called by the app right after, and by any open panel as a safety net) claims pending rows with `avisos_tomar()` and delivers them by Web Push (VAPID) and Amazon SES.

Set once per environment: `bash scripts/avisos-claves.sh preview`. Optional, for reminders when nobody has the app open: `bash scripts/avisos-programados.sh production` (Amazon EventBridge calls `/api/avisos/barrer`; it creates an IAM role, so read it first).

## License

Copyright (C) 2026 Norelis Castro.

The code is free software under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`): anyone who offers a modified copy as an online service must publish its source.

The license covers the code only. The "For Her" and "For Her Panamá" names, the butterfly logo and the demo salon logos are not licensed. Photos belong to their authors under the [Unsplash License](https://unsplash.com/license); see `docs/CREDITOS-FOTOS.md`.

---

## Español

For Her conecta a mujeres en Panamá con salones verificados y profesionales certificadas a domicilio. La clienta elige salón o domicilio, busca por zona del cuerpo, compara en el mapa, reserva en pocos toques y paga directo al negocio. El salón gestiona solicitudes, equipo, pagos y reseñas desde su panel web y ve cuántas clientas le trajo For Her.

Un salón atiende en su local; una profesional independiente va a donde la clienta. For Her es una plataforma: no es dueña de los salones, no emplea profesionales y no fija precios.

El código se publica con licencia AGPL 3.0. El nombre, el logo y las fotos quedan fuera de esa licencia.

**Para verla sin cuenta:** `npm ci`, luego `npm run dev`, y abre `/salon/?demo` o `/pro/?demo`. **Antes de subir cambios:** `npm run verificar`. Las reglas del proyecto están en [CLAUDE.md](CLAUDE.md).
