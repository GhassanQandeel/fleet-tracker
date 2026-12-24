# API contract

> This page answers: **what exactly do the messages look like?**

All times are Unix milliseconds. All WebSocket messages are JSON text. The examples come
from the running project.

| Endpoint           | Purpose                                                            |
| ------------------ | ------------------------------------------------------------------ |
| `WS /ws/driver`    | Drivers send locations                                             |
| `WS /ws/dashboard` | Dashboards receive the snapshot and live updates                   |
| `GET /drivers`     | Last known location of every driver                                |
| `GET /health`      | `{"status":"ok"}`. For Docker's check, not reachable through Nginx |

## Driver to server: location

```json
{ "driverId": "driver-1", "lat": 31.9038, "lng": 35.2034, "timestamp": 1798129822380 }
```

| Field       | Rule                                                                |
| ----------- | ------------------------------------------------------------------- |
| `driverId`  | Text with 1 to 64 characters                                        |
| `lat`       | Number from -90 to 90                                               |
| `lng`       | Number from -180 to 180                                             |
| `timestamp` | When the driver measured it. At most 60 seconds ahead of the server |

- A location that is not newer than the last one from the same driver is ignored: it is not
  stored, not broadcast, and no error is sent.
- An optional `"type": "location"` is also accepted. Unknown fields are ignored.

## Server to dashboard: snapshot

Sent once, as soon as the dashboard is allowed in:

```json
{
  "type": "snapshot",
  "serverTime": 1798129823897,
  "drivers": [
    {
      "driverId": "driver-1",
      "lat": 31.9038,
      "lng": 35.2034,
      "timestamp": 1798129822380,
      "lastSeenAt": 1798129822708
    }
  ],
  "trails": [
    {
      "driverId": "driver-1",
      "points": [
        { "lat": 31.9031, "lng": 35.202 },
        { "lat": 31.9038, "lng": 35.2034 }
      ]
    }
  ]
}
```

- `lastSeenAt` is when the server accepted the location, by the server's clock.
- `points` starts with the oldest point. The rules are in
  [How trails work](HOW-IT-WORKS.md#how-trails-work).
- Both lists are empty when there are no drivers.

## Server to dashboard: driver_update

Sent to every dashboard for every accepted location:

```json
{
  "type": "driver_update",
  "serverTime": 1798129822708,
  "driver": {
    "driverId": "driver-1",
    "lat": 31.9038,
    "lng": 35.2034,
    "timestamp": 1798129822380,
    "lastSeenAt": 1798129822708
  }
}
```

It has no trail. The dashboard adds the position to the trail with the same rules.

A driver is offline when more than 10 seconds have passed since `lastSeenAt`. The dashboard
calculates this and uses `serverTime` to correct its own clock.

## GET /drivers

Status `200` with a list, or `[]` when there are no drivers:

```json
[
  {
    "driverId": "driver-1",
    "lat": 31.9038,
    "lng": 35.2034,
    "timestamp": 1798129822380,
    "lastSeenAt": 1798129822708
  }
]
```

Without the dashboard token, the answer is `401` with `{"error":"Wrong or missing token"}`.

## Tokens

| Token             | Protects                           | Default                                |
| ----------------- | ---------------------------------- | -------------------------------------- |
| `DASHBOARD_TOKEN` | `/ws/dashboard` and `GET /drivers` | `fleet-demo`                           |
| `DRIVER_TOKEN`    | `/ws/driver`                       | Empty, which means everyone is allowed |

`GET /drivers` expects the token in this header: `Authorization: Bearer fleet-demo`.

A WebSocket expects it in the first message:

```json
{ "type": "auth", "token": "fleet-demo" }
```

- Correct token: the server answers `{"type":"auth_ok"}`.
- Wrong token, another first message, or nothing within 5 seconds: the server closes the
  connection with code `4001`.
- When the driver token is off, the answer is also `auth_ok`, so a driver can always send one.

## Errors

The client that sent a bad message gets an error, and the connection stays open:

```json
{
  "type": "error",
  "code": "INVALID_MESSAGE",
  "message": "lat: Too big: expected number to be <=90"
}
```

| Code              | Meaning                                                                      |
| ----------------- | ---------------------------------------------------------------------------- |
| `INVALID_JSON`    | The message is not JSON                                                      |
| `INVALID_MESSAGE` | A field is missing or wrong, or a dashboard sent something other than `auth` |

## Closed connections

| Code   | Reason                          | Should the client connect again? |
| ------ | ------------------------------- | -------------------------------- |
| `1001` | The server is shutting down     | Yes                              |
| `1009` | A message was larger than 16 KB | Yes, but not with that message   |
| `4001` | Wrong or missing token          | No, it would fail again          |

The server pings every client every 15 seconds and drops those that did not answer the last
ping. Browsers and WebSocket libraries answer automatically.
