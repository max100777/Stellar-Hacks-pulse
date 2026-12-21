# PULSE Backend API (`/api/v1`)

Base URL: `http://localhost:4000/api/v1`

## Errors

Every error response has the same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "requestId": "req-1",
    "details": [{ "field": "amount", "message": "Invalid input: expected number, received string" }]
  }
}
```

- Check `code` in your logic, not `message`, because the wording may change.
- `details` is only present for `VALIDATION_ERROR`.
- `requestId` matches the API logs. Include it when you report a problem.

| Status | `code` | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | A field is missing or invalid; see `details` |
| 4xx | `BAD_REQUEST` | The request could not be read, for example malformed JSON (400) |
| 401 | `UNAUTHORIZED` | Reserved for endpoints that need a wallet sign-in |
| 403 | `FORBIDDEN` | Reserved: signed in, but not allowed |
| 404 | `NOT_FOUND` | The route or record does not exist |
| 409 | `CONFLICT` | Reserved: the request conflicts with existing data |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

## Phase 1 Endpoints

### `GET /health`

Reports that the API is running and which Stellar network it uses. No request body.

Response `200`:

```json
{
  "status": "ok",
  "service": "pulse-api",
  "network": "TESTNET",
  "timestamp": "2026-12-21T17:00:00.000Z"
}
```

Possible errors: `500 INTERNAL_ERROR`.

## Catalog Endpoints

Read-only, with no sign-in and no request body. The response types are exported from
`@pulse/shared`: `Sport`, `SportEvent`, `Market`, `ItemResponse<T>` and `ListResponse<T>`.
All times are UTC ISO strings.

Every endpoint can also return `500 INTERNAL_ERROR`.

### `GET /sports`

Lists the available sports. Response `200`:

```json
{ "data": [{ "code": "FOOTBALL", "name": "Football" }] }
```

### `GET /events`

Lists matches, earliest kickoff first.

| Query | Default | Meaning |
|---|---|---|
| `sport` | all | Sport code, for example `FOOTBALL` |
| `status` | all | `SCHEDULED`, `LIVE`, `FINISHED`, `POSTPONED`, `CANCELLED` or `ABANDONED` |
| `upcoming` | `false` | `true` returns only matches that have not kicked off |
| `limit` | `20` | 1 to 100 |
| `offset` | `0` | Number of results to skip |

Response `200`: `ListResponse<SportEvent>`

```json
{
  "data": [
    {
      "id": "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0001",
      "provider": "mock",
      "sport": { "code": "FOOTBALL", "name": "Football" },
      "league": "Demo League",
      "homeTeam": { "id": "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0002", "name": "Northgate FC" },
      "awayTeam": { "id": "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0003", "name": "Harbour United" },
      "startsAt": "2027-01-01T18:00:00.000Z",
      "status": "SCHEDULED",
      "homeScore": null,
      "awayScore": null
    }
  ],
  "pagination": { "limit": 20, "offset": 0, "total": 1 }
}
```

`provider: "mock"` means demo data. Errors: `400 VALIDATION_ERROR`.

### `GET /events/:id`

One match. Response `200`: `ItemResponse<SportEvent>`, which is `{ "data": { ... } }` with the
same fields as above. Errors: `400 VALIDATION_ERROR` (not a UUID), `404 NOT_FOUND`.

### `GET /markets`

Lists markets, earliest closing time first.

| Query | Default | Meaning |
|---|---|---|
| `eventId` | all | Only markets for this match |
| `status` | all | A `MarketStatus` value, for example `OPEN` |
| `limit`, `offset` | `20`, `0` | Same as `/events` |

Response `200`: `ListResponse<Market>`

```json
{
  "data": [
    {
      "id": "0b7e6a52-6c0b-4c39-9a55-0d6a5a1f0004",
      "question": "Will Northgate FC beat Harbour United?",
      "mechanism": "PARI_MUTUEL",
      "status": "CREATED",
      "outcome": null,
      "opensAt": "2026-12-21T00:00:00.000Z",
      "closesAt": "2027-01-01T18:00:00.000Z",
      "onChain": null,
      "event": { "...": "a full SportEvent, as above" }
    }
  ],
  "pagination": { "limit": 20, "offset": 0, "total": 1 }
}
```

- **`onChain: null` means the market is a draft that does not exist on Stellar yet, so disable
  betting.** Otherwise it is `{ "contractId": "C...", "marketId": "1" }`.
- Pool sizes and odds are not included yet. They come from the contract.

Errors: `400 VALIDATION_ERROR`.

### `GET /markets/:id`

One market. Response `200`: `ItemResponse<Market>`. Errors: `400 VALIDATION_ERROR` (not a UUID),
`404 NOT_FOUND`.

## Planned Endpoints
- `POST /markets`, `POST /markets/:id/quote`, `POST /markets/:id/resolve`, `GET /markets/:id/positions`
- `GET /users/:wallet/profile`, `GET /users/:wallet/history`, `GET /users/:wallet/achievements`
- `GET /leaderboard`
- `GET /transactions/:hash`
