# Live Fleet Tracker

Simulated drivers send GPS locations over WebSocket to a backend, which
broadcasts them to a web dashboard with a live map and a trail behind each
driver.

## Run it

You only need [Docker](https://docs.docker.com/get-started/get-docker/).

```
git clone https://github.com/GhassanQandeel/fleet-tracker.git
cd fleet-tracker
docker-compose up
```

When the logs show `driver-1: connected`, open **http://localhost:8080**. The
first start takes a minute or two, because it builds the images. If
`docker-compose` is not found, use `docker compose` with a space. If port 8080
is already in use, change `WEB_PORT` in the [settings](docs/DEVELOPMENT.md#settings).

Press Ctrl+C to stop. `docker-compose down` also removes the containers, but keeps
the saved drivers. `docker-compose down -v` deletes those too.

| Service     | What it does                                                   |
| ----------- | -------------------------------------------------------------- |
| `redis`     | Saves drivers and trails, so they survive a restart            |
| `backend`   | Receives locations and broadcasts them to every dashboard      |
| `simulator` | Fake drivers that send their location every 2 to 3 seconds     |
| `frontend`  | Nginx: serves the dashboard and passes requests to the backend |

Only the frontend is open to your computer, so everything uses one address:

| Address                            | Purpose                             |
| ---------------------------------- | ----------------------------------- |
| `http://localhost:8080`            | Dashboard                           |
| `http://localhost:8080/drivers`    | Last known location of every driver |
| `ws://localhost:8080/ws/driver`    | Drivers send locations here         |
| `ws://localhost:8080/ws/dashboard` | Dashboards receive locations here   |

The messages are described in the [API contract](docs/CONTRACT.md).

## Structure

| Folder       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `docs/`      | API contract                                         |
| `shared/`    | Message schemas and types used by every app          |
| `backend/`   | WebSocket server and REST API                        |
| `simulator/` | Fake drivers that move through Ramallah              |
| `frontend/`  | Dashboard with the live map and driver list          |

One `Dockerfile` builds the three images of this project, because all of them need
`shared/`.

## Development

Settings, tests and running without Docker are in the
[development guide](docs/DEVELOPMENT.md).

## How the dashboard behaves

- Markers slide to each new position. After a gap of more than 10 seconds they
  jump, because the path in between is unknown.
- Each driver leaves a trail of its last 100 points, which is about 5 minutes of
  driving. Points are more than 15 meters apart, because GPS moves by a few
  meters even when a car is parked.
- After a lost signal, the trail continues with a straight line, because the path
  in between is unknown. After a jump of more than 500 meters, a new trail starts.
- New dashboards get the trails at once, so they are still there after a refresh.
- A driver is offline after 10 seconds without an update. This uses the server's
  clock, so a wrong clock on your computer does not matter.
- If the dashboard loses its connection, it says so, keeps the last known
  positions and reconnects by itself. Nobody is marked offline during that time,
  because the page cannot know.

All colors are in `frontend/src/styles/theme.css`.

## How drivers are saved

- The backend works from memory. Once a second, it saves the last location and the
  trail of every driver that changed to Redis.
- When the backend starts, it loads them again. After a break of more than 10
  seconds, drivers are offline until they send a new location.
- If Redis stops, the live map continues. The backend logs a warning and saves
  everything when Redis is back.
- If Redis cannot be reached at the start, the backend stops with an error and
  Docker starts it again.
- Redis deletes a driver after 24 hours without an update. Until then, a driver that
  no longer exists stays in the list as offline, for example after you lower
  `DRIVER_COUNT`. `docker-compose down -v` removes all of them.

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
