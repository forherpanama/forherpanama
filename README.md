# For Her Panamá

**Your beauty, one tap away.** For Her is a booking platform that connects women in Panama with verified beauty salons and certified at-home professionals (hair, face, hands and feet, body). Built for the AWS **Amplify Your Ideas** hackathon (category: `#commercial-potential`).

*Español más abajo.*

## What it does

- **First launch in 3 languages** (Spanish, English, Brazilian Portuguese): many nationalities live in Panama.
- **Salon or at-home first:** the client chooses where she wants the service, then browses by **body zone** (Hair, Face, Hands & feet, Body) or searches with synonyms ("uñas", "brushing", "cera").
- **Map and results** sorted by 0.5 proximity + 0.3 rating + 0.2 availability. Square pins for salons, round pins for at-home professionals.
- **Booking in a few taps:** service, day, time, professional and (at home) address. The **server** sets the price, end time and status: the browser never decides them.
- **Pay the salon directly** (Yappy or in person). For Her does not charge clients.
- **Salon panel ("control tower"):** accept or decline requests, assign a professional, mark as paid, start, complete or no-show, reply to reviews, and a **value report** (new clients brought by For Her, completed bookings, revenue, average rating).
- **5-star reviews** only for completed appointments, once per appointment.

## Architecture (AWS)

| Layer | Service |
|---|---|
| Web hosting | AWS Amplify Gen 3, Basic (free) plan |
| Database | Amplify managed PostgreSQL, with row level security on every table |
| Sign-in | Amplify Auth (email and password; Google and Apple are next) |
| API | Amplify Data API (PostgREST-compatible) from the browser |
| Business rules | PostgreSQL triggers: price, end time, state machine, one booking per slot |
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

`migrations/20261220170100_datos_demo.sql` adds 16 **fictitious** salons and professionals (made-up names, real Panama City neighborhoods). No reviews are pre-loaded. Pilot salons will appear with their real names only with written permission.

To try the salon panel: create an account, open **Profile → I'm a salon**, and pick a sample salon to manage.

## Repository layout

```
amplify.jsonc        Amplify Gen 3 config (web build + backend + sign-in)
migrations/          PostgreSQL schema, RLS policies and demo data
src/App.jsx          Screens: language, sign-in, salon/at-home, body zones, map, salon, booking, my appointments, reviews, salon panel
src/i18n.js          Spanish, English and Portuguese texts
src/backend.js       Amplify backend client
```

---

## Español

For Her conecta a mujeres en Panamá con salones verificados y profesionales certificadas a domicilio. La clienta elige salón o domicilio, busca por zona del cuerpo, compara en el mapa, reserva en pocos toques y paga directo al salón (Yappy o en persona). El salón gestiona solicitudes, equipo, pagos y reseñas desde su panel web y ve cuántas clientas le trajo For Her.

For Her es una plataforma: no es dueña de los salones, no emplea profesionales y no fija precios.
