# API contract

> This page answers: **what exactly do the messages look like?**

All times are Unix milliseconds. All WebSocket messages are JSON text. The examples come
from the running project. **Every client must send its [token](#tokens) first.**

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
| `driverId`  | Text with 1 to 64 characters, at least one of them visible          |
| `lat`       | Number from -90 to 90                                               |
| `lng`       | Number from -180 to 180                                             |
| `timestamp` | When the driver measured it. At most 60 seconds ahead of the server |

- A location that is not newer than the last one from the same driver is ignored: it is not
  stored, not broadcast, and no error is sent. The only exception: the last one is more than 60
  seconds in the future, because a clock was wrong.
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

## Server to every client: heartbeat

Sent every 2 seconds, to dashboards and drivers:

```json
{ "type": "heartbeat" }
```

It only says that the connection still works. A client that gets no message of any type for 6
seconds should connect again.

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

| Token             | Protects                           | Default       |
| ----------------- | ---------------------------------- | ------------- |
| `DASHBOARD_TOKEN` | `/ws/dashboard` and `GET /drivers` | `fleet-demo`  |
| `DRIVER_TOKEN`    | `/ws/driver`                       | `driver-demo` |

`GET /drivers` expects the token in this header: `Authorization: Bearer fleet-demo`.

A WebSocket expects it in the first message:

```json
{ "type": "auth", "token": "fleet-demo" }
```

- Correct token: the server answers `{"type":"auth_ok"}`.
- Wrong token or another first message: the server closes the connection with code `4001`
  and ignores everything else that the client sends.
- Nothing within 5 seconds: the server closes the connection with code `4008`.

## Errors

The client that sent a bad message gets an error, and the connection stays open:

```json
{
  "type": "error",
  "code": "INVALID_MESSAGE",
  "message": "lat: Too big: expected number to be <=90"
}
```

| Code              | Meaning                                                                    |
| ----------------- | -------------------------------------------------------------------------- |
| `INVALID_JSON`    | The message is not JSON                                                    |
| `INVALID_MESSAGE` | A field is missing or wrong, or a dashboard sent something after its token |

## Closed connections

| Code   | Reason                          | Should the client connect again? |
| ------ | ------------------------------- | -------------------------------- |
| `1001` | The server is shutting down     | Yes                              |
| `1009` | A message was larger than 16 KB | Yes, but not with that message   |
| `4001` | Wrong or missing token          | No, it would fail again          |
| `4008` | No token within 5 seconds       | Yes, the network may be slow     |

The server drops a client without a code when it does not answer three pings in a row, or when
more than 10 MB of messages wait for it. Browsers and WebSocket libraries answer pings by
themselves.
