# Decisions

> This page answers: **why was it built this way?**

Each part says what I chose, why, what else was possible, and what the choice costs.

## The map: Leaflet with OpenStreetMap

- **Why:** it needs no account and no API key, so `docker-compose up` shows a map at once
  for everyone.
- **Instead of:** Google Maps or Mapbox. Both need an account and an API key.
- **The cost:** OpenStreetMap's public map images are meant for light use. A real product
  would pay for a map service or run its own.

## Saving: memory first, Redis as a copy

- **Why:** the live map never waits for Redis. If Redis is slow or stops, the map
  continues.
- **Instead of:** reading and writing Redis for every location. That would only be needed
  with several backends.
- **The cost:** if the backend crashes, the last second is not saved. Drivers send a new
  location every 2 to 3 seconds, so this is quickly repaired.

## The web server: Nginx in Docker, Vite for development

- **Why:** Vite's development server is made for writing code: it shows each change at
  once. Nginx is made for visitors: it serves the finished page, and it is small and fast.
- Nginx also passes `/ws/` and `/drivers` on to the backend. The browser needs only one
  address, and the backend is not open to the outside.
- **Instead of:** running the Vite development server in Docker, which is not made for
  real use.
- **The cost:** one more file to understand, [nginx.conf](../frontend/nginx.conf).

## Tokens: two of them, sent as the first message

- **Why two:** anyone who can open the dashboard can read its token. So that token only
  allows watching. Sending locations needs the driver token, which is never in the page.
- **Why the first message:** a browser cannot add its own headers to a WebSocket. For a
  normal request like `GET /drivers` it can, so there the token is in a header.
- **Why they are always on:** nobody can forget to turn them on. The page and the simulator
  know the default tokens, so everything still works without settings.
- **Instead of:** putting the token in the address. Addresses often end up in log files.
- **The cost:** the default tokens are public, so real use needs its own. And all drivers share
  one token, so one driver could send the ID of another.

## Offline: the backend's clock, checked by the page

- **Why the backend's clock:** the clock of a phone or a computer can be wrong. The backend
  notes when each location arrived, and it sends its own time with every update.
- **Why the page checks:** it already knows when each driver was last seen, so no extra
  message is needed.
- **Instead of:** the backend sending a message when a driver goes offline.
- **The cost:** `GET /drivers` does not say who is offline. It gives `lastSeenAt`, so a
  client can decide.

## Heartbeat: a message of its own

- **Why:** when a connection dies silently, the page would still say "Live" while all drivers
  turn gray. The heartbeat shows the page that the connection is the problem, not the drivers.
- **Instead of:** only WebSocket pings. The backend uses them to find dead clients, but a
  browser hides them from the page.
- **The cost:** one small message every 2 seconds for each client.

## Trails: sent once, then continued by the page

- **Why:** a trail can have 100 points. A new dashboard gets all trails once. After that,
  each update has only one position, and the page adds it to the trail.
- **Instead of:** sending the whole trail with every update.
- **The cost:** the backend and the page must follow the same rule. That is why both use
  the same function in `shared`.

## One `shared` package for all apps

- **Why:** every message is described once, in
  [messages.ts](../shared/src/messages.ts). This gives the TypeScript types and also
  checks real messages while the apps run.
- **Instead of:** copying the types into each app, where they would slowly become
  different.
- **The cost:** `shared` must be built before the other apps. The npm commands do this.

## One Dockerfile for three images

- **Why:** the backend, the simulator and the frontend all need `shared`. The common steps
  are written once, and Docker also runs them only once.
- **Instead of:** three Dockerfiles with the same first half.
- **The cost:** one longer file. Its comments mark where each part begins.
