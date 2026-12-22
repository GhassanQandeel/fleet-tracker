# Live Fleet Tracker

Simulated drivers send GPS locations over WebSocket to a backend, which
broadcasts them to a web dashboard with a live map.

> Work in progress. The backend and simulator are done. The dashboard and Docker
> setup come next.

## Structure

| Folder       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `docs/`      | [API contract](docs/CONTRACT.md)                     |
| `shared/`    | Message schemas and types used by every app          |
| `backend/`   | WebSocket server and REST API                        |
| `simulator/` | Fake drivers that move through Ramallah              |
| `frontend/`  | Dashboard (not built yet)                            |

## Development

Requires Node.js 22.12 or newer.

```
npm install
npm run typecheck
npm test
```

Start the backend and the simulator in two terminals:

```
npm run start:backend
npm run start:simulator
```

Open http://localhost:3000/drivers and refresh to see the drivers move.

## Settings

Everything works without settings. To change them, copy `.env.example` to `.env`
and restart.

| Setting           | Default                         | Purpose                              |
| ----------------- | ------------------------------- | ------------------------------------ |
| `PORT`            | `3000`                          | Backend port                         |
| `DRIVER_TOKEN`    | empty                           | Driver token, off when empty         |
| `DASHBOARD_TOKEN` | empty                           | Dashboard token, off when empty      |
| `DRIVER_COUNT`    | `5`                             | Simulated drivers, from 1 to 100     |
| `BACKEND_WS_URL`  | `ws://localhost:3000/ws/driver` | Where the simulator sends locations  |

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
