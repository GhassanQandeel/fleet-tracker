# API Contract

All times are Unix milliseconds. All WebSocket messages are JSON text.

## Endpoints

| Endpoint            | Purpose                       |
| ------------------- | ----------------------------- |
| `WS /ws/driver`     | Drivers send locations        |
| `WS /ws/dashboard`  | Dashboards receive updates    |
| `GET /drivers`      | Current snapshot              |
| `GET /health`       | Returns `{ "status": "ok" }`  |

## Driver -> server

```
{ "driverId": string, "lat": number, "lng": number, "timestamp": number }
```

- An optional `"type": "location"` field is also accepted.
- Unknown fields are ignored.

## Server -> dashboard

Sent once, as soon as the dashboard is allowed in:

```
{ "type": "snapshot", "serverTime": number,
  "drivers": DriverState[], "trails": DriverTrail[] }
```

Sent for every accepted location:

```
{ "type": "driver_update", "serverTime": number, "driver": DriverState }
```

## DriverState

```
{ "driverId": string, "lat": number, "lng": number,
  "timestamp": number, "lastSeenAt": number }
```

`timestamp` comes from the driver. `lastSeenAt` is set by the server when it
accepts the location.

## DriverTrail

```
{ "driverId": string, "points": [{ "lat": number, "lng": number }] }
```

Where the driver has been, oldest point first. An accepted location is added
when it is more than 15 m from the last point. If it is more than 500 m away, the
trail starts again from there. Only the newest 100 points are kept.

Trails are sent only in the snapshot. After that, dashboards add each
`driver_update` to the trail with the same rule.

## GET /drivers

`200` with `DriverState[]`, or `[]` if there are no drivers.

## Authentication (optional)

Each WebSocket endpoint has its own token, because the dashboard token is
visible in the browser and must not allow sending driver locations.

| Endpoint        | Environment variable |
| --------------- | -------------------- |
| `/ws/driver`    | `DRIVER_TOKEN`       |
| `/ws/dashboard` | `DASHBOARD_TOKEN`    |

If the variable is empty or not set, authentication is off for that endpoint.

When authentication is on, the first message must be:

```
{ "type": "auth", "token": string }
```

- Correct token: the server replies `{ "type": "auth_ok" }`.
- Wrong token, any other first message, or no message within 5s: the server
  closes the connection with code `4001`.

When authentication is off, an auth message is answered with `auth_ok` and has
no other effect, so clients can always send one.

## Validation rules

- `driverId`: 1 to 64 characters.
- `lat`: -90 to 90. `lng`: -180 to 180.
- A `timestamp` more than 60s ahead of server time is invalid.
- A location whose `timestamp` is not newer than the stored one for that driver
  is ignored: it is not stored, not broadcast, and no error is sent.

## Errors

```
{ "type": "error", "code": "INVALID_JSON" | "INVALID_MESSAGE", "message": string }
```

Sent to the client that sent the bad message. The connection stays open.
Dashboards may only send an auth message; anything else gets `INVALID_MESSAGE`.

## Connections

- A message over 16 KB closes the connection with code `1009`.
- The server pings every client every 15s and drops those that did not answer
  the previous ping. Browsers and WebSocket libraries answer automatically.
- When the server shuts down it closes connections with code `1001`. Clients
  should reconnect after any unexpected close.

## Offline rule

A driver is offline when more than 10s have passed since `lastSeenAt`. The
dashboard calculates this, using `serverTime` to correct for its own clock.
