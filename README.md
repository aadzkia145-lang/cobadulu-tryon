# CobaDulu — Try it before you buy it

HackTheFashion Global'26 entry prototype, **Try-On Commerce** track.
Powered by the Clothsy AI Virtual Try-On API.

## Problem

First-time online shoppers — and thrift/resale buyers who cannot return an
item at all — guess how a garment will look on them. A wrong guess costs
return shipping that can exceed the price of the garment.

## What it does

1. Shopper adds their own photo (adult, explicit consent checkbox).
2. Picks a catalog garment or uploads a garment photo (e.g. a thrift listing).
3. Gets a deterministic size suggestion (height/weight/fit preference) and a
   budget check in Rupiah, including the cost of a return.
4. Sees the Clothsy AI try-on result, labelled AI-generated.
5. Saves looks to an on-device lookbook and can share the verdict on WhatsApp
   (the channel Indonesian shoppers already use to ask family "bagus nggak?").

## Run it

```bash
node server.js            # demo mode, no key needed
# http://localhost:4173
```

Demo mode composites locally and is clearly labelled, so the full flow can be
reviewed without credits.

Live mode (realistic Clothsy AI result):

```bash
CLOTHSY_API_KEY=<your key> node server.js
```

The key is read only by `server.js` from the environment. It is never sent to
the browser and must never be committed. See `.env.example`.

Integration follows the official Clothsy docs: upload both images with
`POST /api/v1/images`, then `POST /api/v1/tryons/sync` with an
`Idempotency-Key`, `consent: true`, and the garment title; poll if the API
answers 202. One finished try-on costs one credit; failures are refunded.

## Privacy

- Consent is required before any upload; no minors, no other people's photos
  without their consent.
- Uploaded image ids expire after 24 hours; Clothsy deletes uploads
  automatically (latest 35 days).
- Lookbook images stay in the shopper's own browser storage.

## Tests

```bash
node test/smoke.js
```

## Licence

MIT — see `LICENSE`.
