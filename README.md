# Bit Backed

A Node.js service that polls public Bitcoin price APIs and writes the latest quote, plus a short rolling history, to Firebase Realtime Database.

This repository is the writer. It has no dashboard. `GET /` is a health check and does not return the price.

## What it does

On startup, `server.js` initializes the Firebase Admin SDK from environment variables and then polls once a second. Each tick tries these public endpoints in order and keeps the first response that succeeds:

1. [Coinbase](https://api.coinbase.com/v2/prices/BTC-USD/spot) spot price for `BTC-USD`
2. [Kraken](https://api.kraken.com/0/public/Ticker?pair=XBTUSD) ticker for `XBTUSD`
3. [Binance US](https://api.binance.us/api/v3/ticker/24hr?symbol=BTCUSDT) 24-hour ticker for `BTCUSDT`
4. [CoinGecko](https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_vol=true&include_24hr_change=true) simple price for `bitcoin`

A successful tick writes:

| Path | Contents |
| --- | --- |
| `currentPrice` | The quote object from the source that answered |
| `priceHistory/points` | `{ t, price, vol }` samples, trimmed to the last 2,000 |
| `priceHistory/lastUpdate` | Timestamp of that quote |
| `priceHistory/basePrice` | Price from that quote |

The next tick does not wait for the previous Firebase write to finish. A slow write can overlap the next one. Each tick also reads the entire `priceHistory/points` array and writes it back.

The comment in `server.js` says 2,000 points is about 33 hours at one-minute intervals. The timer is one second, so a full buffer is about 33 minutes when every tick succeeds.

## What the numbers mean

The price comes from whichever API answered. The other fields are not all measured:

| Source | Price | 24h volume | 24h change | High / low | `vol` stored on each point |
| --- | --- | --- | --- | --- | --- |
| Coinbase | Spot price | Stored as `0` | Stored as `0` | Spot price ±1% | Random value from 0.5 to 2.0 |
| Kraken | Last trade | 24h volume | Stored as `0` | 24h high and low | 24h volume ÷ 1440 |
| Binance US | Last price | 24h base volume | 24h percent change | 24h high and low | 24h volume ÷ 1440 |
| CoinGecko | USD price | 24h volume when the API includes it, otherwise `0` | 24h change when the API includes it, otherwise `0` | Price ±1% | Random value from 0.5 to 2.0 |

Coinbase is first in line, so a healthy Coinbase response means the history `vol` field is random and the high/low band is synthetic. Kraken or Binance US have to be the source that wins for those fields to come from the exchange.

## Health check

`GET /` returns:

```json
{
  "status": "running",
  "service": "BTC Data Service",
  "uptime": 12.3,
  "lastUpdate": "2026-01-01T00:00:00.000Z"
}
```

`uptime` is the process uptime in seconds. `lastUpdate` is the time of the HTTP request, not the time of the last successful price write.

There is no other route. This is that JSON response, rendered in a browser from the real `GET /` handler. Firebase was stubbed for the capture so the process could listen; the handler itself was not changed.

![GET / health check](docs/health-check.png)

## Tech stack

- Node.js 18 or newer (`package.json` engines field). Developed against the language features used here; no lockfile is committed.
- [Express](https://expressjs.com/) 4 — HTTP server
- [axios](https://github.com/axios/axios) — exchange requests
- [firebase-admin](https://firebase.google.com/docs/admin/setup) 12 — Realtime Database writes

No test suite, Dockerfile, or frontend is included.

## Run it

You need a Firebase project with Realtime Database, and a service-account JSON (`project_id`, `client_email`, `private_key`).

```bash
npm install
cp .env.example .env
# edit .env — do not commit it
npm start
```

`npm start` runs `node server.js`. The process listens on `PORT`, or `3000` if `PORT` is unset. Then open `http://localhost:3000/`.

Startup calls `admin.credential.cert` before it listens. With the Admin SDK used by this repo, a missing project id exits immediately with `FirebaseAppError` / `app/invalid-credential` (`Service account object must contain a string "project_id" property.`).

### Environment variables

Required:

| Variable | Role |
| --- | --- |
| `FIREBASE_PROJECT_ID` | Service-account `project_id` |
| `FIREBASE_CLIENT_EMAIL` | Service-account `client_email` |
| `FIREBASE_PRIVATE_KEY` | Service-account `private_key`. One-line values may use `\n` for line breaks; the process turns those into real newlines. |
| `FIREBASE_DATABASE_URL` | Realtime Database URL, for example `https://your-project-id-default-rtdb.firebaseio.com` |

`server.js` also reads `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, and `FIREBASE_APP_ID` into a config object. It does not pass them to `firebase-admin`. Leave them unset unless you change the code.

Copy [.env.example](.env.example) for the full list. Keep `.env`, service-account JSON, and private keys out of git. `.gitignore` already excludes them.

### Hosting

Any host that can run Node and inject those variables is enough. This service does not depend on a particular platform. Outbound writes to Firebase are not HTTP traffic to the process, so they do not by themselves keep a free web dyno awake. Check the host's current sleep and hour limits before counting on a free tier.

The service account bypasses Firebase client security rules. The database URL is still a public endpoint, so set Realtime Database rules for any other client that can reach it.

The process clears the poll interval on `SIGINT` and `SIGTERM`.

## Built by

John Horn ([@classic079](https://github.com/classic079)).
