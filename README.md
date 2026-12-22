# For Her Panamá

**Your beauty, one tap away.** For Her is a booking platform that connects women in Panama with verified beauty salons and certified at-home professionals (hair, face, nails, body). Built for the AWS **Amplify Your Ideas** hackathon (category: `#commercial-potential`).

*Español más abajo.*

## What it does

- **First launch in 3 languages** (Spanish, English, Brazilian Portuguese): many nationalities live in Panama.
- **Salon or at-home first:** the client chooses where she wants the service, then browses by **body zone** (Hair, Face, Nails, Body) or searches with synonyms ("uñas", "blower", "cera").
- **Map and results** sorted by 0.5 proximity + 0.3 rating + 0.2 availability. Square pins for salons, round pins for at-home professionals.
- **Booking in a few taps:** service, day, time, professional and (at home) address. The **server** sets the price, end time and status: the browser never decides them.
- **Pay the salon directly** (Yappy or in person). For Her does not charge clients.
- **Salon panel ("control tower"):** accept or decline requests, assign a professional, mark as paid, start, complete or no-show, reply to reviews, and a **value report** (new clients brought by For Her, completed bookings, revenue, average rating).
- **For Her Pro (`/pro/`)**, a second app for professionals: independents manage requests, services, promotions, photos and payments; salon stylists link with a code and see only their own day.
- **Photos:** salons upload a logo and a gallery (swipeable carousel); professionals upload a portrait and their work.
- **Promotions, coupons and gift cards** with codes validated on the server.
- **Certificates:** a new at-home service stays under review until For Her approves the professional's certificate in `/admin/`.
- **Emails in 3 languages** (verification, password reset, confirmed appointment).
- **5-star reviews** only for completed appointments, once per appointment.

## Architecture (AWS)

| Layer | Service |
|---|---|
| Web hosting | AWS Amplify Gen 3, Basic (free) plan |
| Database | Amplify managed PostgreSQL, with row level security on every table |
| Sign-in | Amplify Auth (email and password; Google and Apple are next) |
| API | Amplify Data API (PostgREST-compatible) from the browser |
| Business rules | PostgreSQL triggers: price, end time, state machine, one booking per slot |
| Email | Amazon SES, sent from a small Node server (`server/`) with an IAM user limited to one sender |
| Map | Amazon Location Service (Maps API v2, Standard style) drawn with MapLibre GL JS |

Security model: the browser only has the publishable key. Every table has grants, RLS and policies in `migrations/`. A client sees only her own appointments; a salon owner sees only her salon's appointments; reviews require a completed appointment.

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

To try the salon panel: create an account, open **Profile → I'm a salon**, and pick a sample salon to manage.

## Tests

`scripts/prueba-e2e.mjs` signs in as test users and checks the whole journey against a deployed environment: booking, double booking, permissions between accounts, promotions, certificates, photos and emails.

```bash
AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... PRUEBA_PASSWORD=... node scripts/prueba-e2e.mjs
```

## Repository layout

```
amplify.jsonc        Amplify Gen 3 config (web build, API server, backend, sign-in)
migrations/          PostgreSQL schema, RLS policies and demo data
src/                 For Her, the client app (/)
src/salon/           Salon web panel (/salon)
src/pro/             For Her Pro (/pro/)
src/admin/           Internal review of certificates, directory and photos (/admin/)
public/web/          Public website (/web)
server/              Node server for the confirmed-appointment email (/api)
email-templates/     Sign-in emails in ES, EN and PT
scripts/             End-to-end test, test accounts, photo download, image format check
docs/                Photo credits, evidence of the AWS skill used
```

## License

Copyright (C) 2026 Norelis Castro.

The code is free software under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`): anyone who offers a modified copy as an online service must publish its source.

The license covers the code only. The "For Her" and "For Her Panamá" names, the butterfly logo and the demo salon logos are not licensed. Photos belong to their authors under the [Unsplash License](https://unsplash.com/license); see `docs/CREDITOS-FOTOS.md`.

---

## Español

For Her conecta a mujeres en Panamá con salones verificados y profesionales certificadas a domicilio. La clienta elige salón o domicilio, busca por zona del cuerpo, compara en el mapa, reserva en pocos toques y paga directo al salón (Yappy o en persona). El salón gestiona solicitudes, equipo, pagos y reseñas desde su panel web y ve cuántas clientas le trajo For Her.

For Her es una plataforma: no es dueña de los salones, no emplea profesionales y no fija precios.

El código se publica con licencia AGPL 3.0. El nombre, el logo y las fotos quedan fuera de esa licencia.

## Notifications (businesses)

Transactional outbox: a trigger writes a row in `notificaciones` in the same transaction that creates the booking, event request, cancellation or review. `POST /api/avisos/despachar` (called by the app right after, and by any open panel as a safety net) claims pending rows with `avisos_tomar()` and delivers them by Web Push (VAPID) and Amazon SES.

Set once per environment: `bash scripts/avisos-claves.sh preview`. Optional, for reminders when nobody has the app open: `bash scripts/avisos-programados.sh production` (Amazon EventBridge calls `/api/avisos/barrer`; it creates an IAM role, so read it first).
