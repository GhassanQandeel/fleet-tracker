# Development

> This page answers: **how do I change the settings, and how do I work on the code?**

## Settings

Everything works without settings. To change them, copy `.env.example` to `.env` and edit
it. Then run `docker-compose up` again.

| Setting           | Default                         | Purpose                                                |
| ----------------- | ------------------------------- | ------------------------------------------------------ |
| `WEB_PORT`        | `8080`                          | Port of the dashboard, only with Docker                |
| `DRIVER_COUNT`    | `5`                             | Simulated drivers, from 1 to 100                       |
| `DASHBOARD_TOKEN` | `fleet-demo`                    | Token to see the drivers. Choose your own for real use |
| `DRIVER_TOKEN`    | `driver-demo`                   | Token to send locations. Choose your own for real use  |
| `PORT`            | `3000`                          | Port of the backend, only without Docker               |
| `BACKEND_WS_URL`  | `ws://localhost:3000/ws/driver` | Where the simulator sends to, only without Docker      |
| `REDIS_URL`       | empty                           | Redis, only without Docker. Empty means only in memory |

Use only English letters and numbers in a token, because `GET /drivers` needs it in a header.
An empty token means the default.

## Run it without Docker

You need Node.js 22.12 or newer.

```
npm install
```

Start each part in its own terminal, the backend first:

```
npm run start:backend
npm run start:simulator
npm run start:frontend
```

Open http://localhost:5173. Changes in `frontend/src` appear at once. After a change in
another folder, restart the parts that use it.

## Test it

```
npm run typecheck
npm test
```

The tests need no Docker and no Redis. To test one folder, add its name, for example
`npm test -w backend`.

## Common problems

| Problem                                     | Solution                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `docker-compose` is not found               | Use `docker compose`, with a space. If you just installed Docker, restart the terminal |
| Docker cannot connect to its "daemon"       | Start Docker Desktop and wait until it is ready                                        |
| Port 8080 is already in use                 | Set another `WEB_PORT`                                                                 |
| The page says "Wrong token"                 | The page is older than the token. Refresh it. Without Docker, restart the frontend     |
| `/drivers` says "Wrong or missing token"    | It needs the dashboard token. The [README](../README.md#how-it-works) has the command  |
| Your driver is closed with `4001` or `4008` | It must send the driver token first. See [Tokens](CONTRACT.md#tokens)                  |
| Old drivers stay in the list as offline     | They are saved for 24 hours. `docker-compose down -v` deletes them                     |
| `ws proxy error` in the frontend's terminal | The backend is not running, or was restarted. The page connects again by itself        |
