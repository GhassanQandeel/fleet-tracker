# Live Fleet Tracker

Simulated drivers send GPS locations over WebSocket to a backend, which
broadcasts them to a web dashboard with a live map.

> Work in progress. The backend, simulator and dashboard are done. The Docker
> setup comes next.

## Structure

| Folder       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `docs/`      | [API contract](docs/CONTRACT.md)                     |
| `shared/`    | Message schemas and types used by every app          |
| `backend/`   | WebSocket server and REST API                        |
| `simulator/` | Fake drivers that move through Ramallah              |
| `frontend/`  | Dashboard with the live map and driver list          |

## Development

Requires Node.js 22.12 or newer.

```
npm install
npm run typecheck
npm test
```

Start each part in its own terminal:

```
npm run start:backend
npm run start:simulator
npm run start:frontend
```

Open http://localhost:5173 to see the drivers move. The raw data is at
http://localhost:3000/drivers.

## Settings

Only the map needs a setting: a Google Maps key. Copy `.env.example` to `.env`, add
the key and restart. For trying it out, Google offers a free
[demo key](https://developers.google.com/maps/documentation/javascript/demo-key)
that needs no billing account and allows 100 map loads a day.

| Setting           | Default                         | Purpose                              |
| ----------------- | ------------------------------- | ------------------------------------ |
| `PORT`            | `3000`                          | Backend port                         |
| `DRIVER_TOKEN`    | empty                           | Driver token, off when empty         |
| `DASHBOARD_TOKEN` | empty                           | Dashboard token, off when empty      |
| `DASHBOARD_GOOGLE_MAPS_KEY` | empty                 | Google Maps key, needed for the map  |
| `DRIVER_COUNT`    | `5`                             | Simulated drivers, from 1 to 100     |
| `BACKEND_WS_URL`  | `ws://localhost:3000/ws/driver` | Where the simulator sends locations  |

Anyone who can open the dashboard can read its token. That is why it is separate
from the driver token: it only allows watching, not sending locations. The Google
Maps key is visible too, so a real key must be limited to your own website in the
Google Cloud console.

## How the dashboard behaves

- Markers slide to each new position. After a gap of more than 10 seconds they
  jump, because the path in between is unknown.
- A driver is offline after 10 seconds without an update. This uses the server's
  clock, so a wrong clock on your computer does not matter.
- If the dashboard loses its connection, it says so, keeps the last known
  positions and reconnects by itself. Nobody is marked offline during that time,
  because the page cannot know.

All colors are in `frontend/src/styles/theme.css`.

## How the simulator behaves

- Drivers follow real streets, change speed between 20 and 50 km/h, and sometimes
  stop for 10 to 30 seconds. Each location is off by a few meters, like real GPS.
- Every 30 to 60 seconds, one driver loses its signal for 15 seconds. This is on
  purpose: it shows a driver going offline and coming back.
- If the backend is down, drivers keep moving and reconnect by themselves. They
  send only their current location, not the ones they missed.

The routes in `simulator/src/routes.json` are © OpenStreetMap contributors
([ODbL](https://www.openstreetmap.org/copyright)), calculated with
[OSRM](https://project-osrm.org).
