# Code guide

> This page answers: **which file does what, and where do I start reading?**

## Start here

These files, in this order, show how the whole project works:

1. [docker-compose.yml](../docker-compose.yml): the four services and how they start.
2. [shared/src/messages.ts](../shared/src/messages.ts): every message that is sent.
3. [backend/src/domain/applyLocation.ts](../backend/src/domain/applyLocation.ts): the
   rules for one location.
4. [backend/src/ws/driverHandler.ts](../backend/src/ws/driverHandler.ts): a location
   comes in and goes out to the dashboards.
5. [backend/src/fleetServer.ts](../backend/src/fleetServer.ts): connects all parts of the
   backend.
6. [frontend/src/state/fleetReducer.ts](../frontend/src/state/fleetReducer.ts): what the
   page knows, and how each message changes it.
7. [frontend/src/components/FleetMap.tsx](../frontend/src/components/FleetMap.tsx): draws
   the map.

## How the folders fit together

```mermaid
flowchart TD
  shared["shared<br>messages and rules"] --> backend
  shared --> simulator
  shared --> frontend
```

The three apps do not use each other's code. They only share the messages and rules in
`shared`, so they cannot disagree about them.

## shared

| File in `shared/src`                                   | What it does                                        |
| ------------------------------------------------------ | --------------------------------------------------- |
| [`messages.ts`](../shared/src/messages.ts)             | Describes every message and checks that it is valid |
| [`trail.ts`](../shared/src/trail.ts)                   | The rule for adding a point to a trail              |
| [`geo.ts`](../shared/src/geo.ts)                       | Distance between two points on the map              |
| [`reconnectDelay.ts`](../shared/src/reconnectDelay.ts) | How long to wait before connecting again            |
| [`parseJson.ts`](../shared/src/parseJson.ts)           | Reads JSON without crashing on bad text             |
| [`random.ts`](../shared/src/random.ts)                 | Random numbers that tests can control               |
| [`defaultTokens.ts`](../shared/src/defaultTokens.ts)   | The tokens that are used without settings           |
| [`index.ts`](../shared/src/index.ts)                   | Lists what the other apps can use                   |

## backend

| File in `backend/src`                                                     | What it does                                              |
| ------------------------------------------------------------------------- | --------------------------------------------------------- |
| [`server.ts`](../backend/src/server.ts)                                   | Starts the backend and stops it cleanly                   |
| [`config.ts`](../backend/src/config.ts)                                   | Reads the settings                                        |
| [`fleetServer.ts`](../backend/src/fleetServer.ts)                         | Connects the web addresses to the code behind them        |
| [`http/routes.ts`](../backend/src/http/routes.ts)                         | `GET /drivers` and `GET /health`                          |
| [`http/requireToken.ts`](../backend/src/http/requireToken.ts)             | Checks the token for `GET /drivers`                       |
| [`domain/applyLocation.ts`](../backend/src/domain/applyLocation.ts)       | Decides if a location is accepted, ignored or invalid     |
| [`ws/session.ts`](../backend/src/ws/session.ts)                           | Checks the token and reads each message                   |
| [`ws/driverHandler.ts`](../backend/src/ws/driverHandler.ts)               | Passes an accepted location on to the dashboards          |
| [`ws/dashboardHub.ts`](../backend/src/ws/dashboardHub.ts)                 | Knows the open dashboards, sends the snapshot and updates |
| [`ws/heartbeat.ts`](../backend/src/ws/heartbeat.ts)                       | Finds and closes connections that are dead                |
| [`ws/send.ts`](../backend/src/ws/send.ts)                                 | Sends one message, and drops clients that never read      |
| [`store/driverStore.ts`](../backend/src/store/driverStore.ts)             | What a store must be able to do                           |
| [`store/memoryDriverStore.ts`](../backend/src/store/memoryDriverStore.ts) | Keeps drivers and trails in memory                        |
| [`store/redisDriverStore.ts`](../backend/src/store/redisDriverStore.ts)   | The same, plus a copy in Redis                            |
| [`store/connectRedis.ts`](../backend/src/store/connectRedis.ts)           | Connects to Redis, with time limits                       |
| [`store/driverRecord.ts`](../backend/src/store/driverRecord.ts)           | What is saved for one driver                              |

## simulator

| File in `simulator/src`                               | What it does                                                |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| [`main.ts`](../simulator/src/main.ts)                 | Starts the simulator and stops it cleanly                   |
| [`config.ts`](../simulator/src/config.ts)             | Reads the settings                                          |
| [`fleet.ts`](../simulator/src/fleet.ts)               | Creates the drivers and sometimes takes the signal from one |
| [`driverClient.ts`](../simulator/src/driverClient.ts) | One driver's phone: sends locations and reconnects          |
| [`vehicle.ts`](../simulator/src/vehicle.ts)           | One car: speed, stops and GPS error                         |
| [`routePath.ts`](../simulator/src/routePath.ts)       | Finds the point after a number of meters on a route         |
| [`routes.json`](../simulator/src/routes.json)         | Six real routes                                             |

## frontend

| File in `frontend/src`                                                               | What it does                                 |
| ------------------------------------------------------------------------------------ | -------------------------------------------- |
| [`main.tsx`](../frontend/src/main.tsx)                                               | Starts the page                              |
| [`App.tsx`](../frontend/src/App.tsx)                                                 | Puts the map and the panel together          |
| [`hooks/fleetSocket.ts`](../frontend/src/hooks/fleetSocket.ts)                       | The WebSocket connection, with reconnecting  |
| [`hooks/useFleet.ts`](../frontend/src/hooks/useFleet.ts)                             | Gives the page the live state of all drivers |
| [`hooks/useServerClock.ts`](../frontend/src/hooks/useServerClock.ts)                 | The backend's time, updated every second     |
| [`hooks/useSlidingMarker.ts`](../frontend/src/hooks/useSlidingMarker.ts)             | Moves a marker smoothly                      |
| [`state/fleetReducer.ts`](../frontend/src/state/fleetReducer.ts)                     | Changes the state for each message           |
| [`state/driverStatus.ts`](../frontend/src/state/driverStatus.ts)                     | The offline rule and the "5s ago" text       |
| [`state/driverIdentity.ts`](../frontend/src/state/driverIdentity.ts)                 | Color, label and order of the drivers        |
| [`components/FleetMap.tsx`](../frontend/src/components/FleetMap.tsx)                 | The map and the "Show all drivers" button    |
| [`components/DriverMarker.tsx`](../frontend/src/components/DriverMarker.tsx)         | One driver on the map                        |
| [`components/DriverTrail.tsx`](../frontend/src/components/DriverTrail.tsx)           | The line behind a driver                     |
| [`components/FleetPanel.tsx`](../frontend/src/components/FleetPanel.tsx)             | The panel on the right                       |
| [`components/DriverList.tsx`](../frontend/src/components/DriverList.tsx)             | The list with the last-seen times            |
| [`components/DriverBadge.tsx`](../frontend/src/components/DriverBadge.tsx)           | The colored circle in the list               |
| [`components/StatusFilter.tsx`](../frontend/src/components/StatusFilter.tsx)         | The All, Online and Offline buttons          |
| [`components/ConnectionStatus.tsx`](../frontend/src/components/ConnectionStatus.tsx) | "Live", "Reconnecting" and "Wrong token"     |
| [`reducedMotion.ts`](../frontend/src/reducedMotion.ts)                               | Respects people who turned animations off    |
| [`styles/theme.css`](../frontend/src/styles/theme.css)                               | All colors                                   |
| [`styles/global.css`](../frontend/src/styles/global.css)                             | Basic styles for the whole page              |

A file that ends in `.module.css` holds the styles of the component with the same name.

## Tests

Each of the four folders has its own `tests` folder. A test file has the name of the file
it tests, or of the behavior, like `auth.test.ts`.

- Rules, such as trails or the offline rule, are tested alone.
- Connections are tested with a **real backend** and **real WebSockets**, also in the
  simulator and the frontend.
- The map is tested with the real Leaflet in a simulated browser.
- Redis is replaced by a small fake, so the tests run without Docker.

## I want to change...

| What                            | Where                                                                                                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| When a driver counts as offline | [`frontend/src/state/driverStatus.ts`](../frontend/src/state/driverStatus.ts)                                                                                                    |
| The length of the trails        | [`shared/src/trail.ts`](../shared/src/trail.ts)                                                                                                                                  |
| The colors of the page          | [`frontend/src/styles/theme.css`](../frontend/src/styles/theme.css)                                                                                                              |
| How often drivers send          | [`simulator/src/driverClient.ts`](../simulator/src/driverClient.ts), and the slide time in [`frontend/src/hooks/useSlidingMarker.ts`](../frontend/src/hooks/useSlidingMarker.ts) |
| A field in a message            | [`shared/src/messages.ts`](../shared/src/messages.ts), then [`docs/CONTRACT.md`](CONTRACT.md)                                                                                    |
