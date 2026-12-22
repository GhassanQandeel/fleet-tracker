# Live Fleet Tracker

Simulated drivers send GPS locations over WebSocket to a backend, which
broadcasts them to a web dashboard with a live map.

> Work in progress. The shared message formats and the location rules are done.
> The WebSocket server, simulator, dashboard and Docker setup come next.

## Structure

| Folder       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `docs/`      | [API contract](docs/CONTRACT.md)                     |
| `shared/`    | Message schemas and types used by every app          |
| `backend/`   | Location rules (`domain/`) and storage (`store/`)    |
| `simulator/` | Fake drivers (not built yet)                         |
| `frontend/`  | Dashboard (not built yet)                            |

## Development

Requires Node.js 22.12 or newer.

```
npm install
npm run typecheck
npm test
```
