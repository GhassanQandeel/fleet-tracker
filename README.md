# Live Fleet Tracker

Simulated drivers send GPS locations over WebSocket to a backend, which
broadcasts them to a web dashboard with a live map.

> Work in progress. The backend is done. The simulator, dashboard and Docker
> setup come next.

## Structure

| Folder       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `docs/`      | [API contract](docs/CONTRACT.md)                     |
| `shared/`    | Message schemas and types used by every app          |
| `backend/`   | WebSocket server and REST API                        |
| `simulator/` | Fake drivers (not built yet)                         |
| `frontend/`  | Dashboard (not built yet)                            |

## Development

Requires Node.js 22.12 or newer.

```
npm install
npm run typecheck
npm test
npm run start:backend
```

The backend listens on port 3000. Open http://localhost:3000/drivers to see the
current drivers. To change the port or turn on authentication, copy
`.env.example` to `.env` and edit it.
