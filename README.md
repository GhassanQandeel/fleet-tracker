# Live Fleet Tracker

Drivers send their GPS location, and everyone who has the dashboard open sees them move on
a live map. The drivers are simulated and drive through Ramallah and Al-Bireh.

![The dashboard: a map with six drivers and their trails, and a list with the last-seen times](docs/images/dashboard.png)

## Run it

You only need [Docker](https://docs.docker.com/get-started/get-docker/).

```
git clone https://github.com/GhassanQandeel/fleet-tracker.git
cd fleet-tracker
docker-compose up
```

The first start takes a minute or two. When the logs show `driver-1: connected`, open
**http://localhost:8080**.

Press Ctrl+C to stop. The drivers stay saved for the next start. To delete them too, run
`docker-compose down -v`.

Something does not work? See [common problems](docs/DEVELOPMENT.md#common-problems).

## Try this

- **Click a driver** in the list or on the map. The map moves to it and highlights its
  trail.
- **Wait about a minute.** One driver loses its signal, turns gray, and comes back. This is on
  purpose.
- **Open a second window.** Both show the same drivers at the same time.
- **Stop the backend** with `docker-compose stop backend`, then start it with
  `docker-compose start backend`. The page connects again by itself.

More of these are in [What can fail](docs/FAILURES.md#try-it-yourself). You can also
[become a driver yourself](docs/FAILURES.md#a-client-sends-a-bad-message).

## How it works

```mermaid
flowchart TD
  simulator["simulator<br>fake drivers"] -->|WebSocket| backend["backend<br>checks, saves, broadcasts"]
  backend --> redis[("redis<br>saved drivers")]
  backend <-->|WebSocket| frontend["frontend<br>Nginx and the page"]
  frontend <--> browser["your browser<br>live map"]
```

1. Each driver sends its location every 2 to 3 seconds.
2. The backend checks it, saves it and sends it to every open dashboard.
3. The page moves the marker. A driver that is silent for more than 10 seconds is offline.

| Address                            | Purpose                             |
| ---------------------------------- | ----------------------------------- |
| `http://localhost:8080`            | Dashboard                           |
| `http://localhost:8080/drivers`    | Last known location of every driver |
| `ws://localhost:8080/ws/driver`    | Drivers send locations here         |
| `ws://localhost:8080/ws/dashboard` | Dashboards receive locations here   |

**Everything except the page itself needs a token.** By default, drivers use `driver-demo` and
dashboards use `fleet-demo`. [Tokens](docs/CONTRACT.md#tokens) shows how a WebSocket sends it.
This command reads the list of drivers. In Windows PowerShell, write `curl.exe` instead of
`curl`:

```
curl -H "Authorization: Bearer fleet-demo" http://localhost:8080/drivers
```

## The task

| Required                                                      | Where                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| WebSocket backend for several drivers and dashboards          | [backend/src/ws](backend/src/ws)                         |
| Last location in memory                                       | [backend/src/store](backend/src/store)                   |
| `GET /drivers`                                                | [backend/src/http/routes.ts](backend/src/http/routes.ts) |
| Simulator with 3 to 5 drivers, every 2 to 3 seconds           | [simulator/src](simulator/src)                           |
| Live map, list with last-seen times, offline after 10 seconds | [frontend/src](frontend/src)                             |
| Everything with one `docker-compose up`                       | [docker-compose.yml](docker-compose.yml)                 |

| Bonus                                        | Where                                                               |
| -------------------------------------------- | ------------------------------------------------------------------- |
| Connecting again after a lost connection     | [The backend stops](docs/FAILURES.md#the-backend-stops)             |
| Redis: drivers and trails survive a restart  | [How drivers are saved](docs/HOW-IT-WORKS.md#how-drivers-are-saved) |
| Trails on the map                            | [How trails work](docs/HOW-IT-WORKS.md#how-trails-work)             |
| Tokens for the WebSockets and `GET /drivers` | [Tokens](docs/CONTRACT.md#tokens)                                   |

## Read more

| Page                                 | Question it answers                         |
| ------------------------------------ | ------------------------------------------- |
| [How it works](docs/HOW-IT-WORKS.md) | What happens to one location?               |
| [Code guide](docs/CODE-GUIDE.md)     | Which file does what, and where do I start? |
| [Decisions](docs/DECISIONS.md)       | Why was it built this way?                  |
| [What can fail](docs/FAILURES.md)    | What happens when something breaks?         |
| [API contract](docs/CONTRACT.md)     | What exactly do the messages look like?     |
| [Development](docs/DEVELOPMENT.md)   | How do I change the settings or the code?   |

## What I would improve with more time

- **Real accounts:** a login for users, and one token per driver instead of a shared one.
- **HTTPS**, so nobody on the way can read locations or tokens.
- **Several backends** for many more drivers, with Redis passing updates between them.
- **Long history** in a database such as PostgreSQL, to replay a whole day.
- **Remove old drivers from the running map.** Today they stay in the list as offline.
- **Automatic tests on GitHub** for every pull request.

## Credits

The map and the streets are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
(ODbL). The routes were calculated with [OSRM](https://project-osrm.org).
