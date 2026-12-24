# How it works

> This page answers: **what happens to one GPS location, from the driver to the map?**

The parts of the project are in the [diagram in the README](../README.md#how-it-works).

## Words used in these docs

| Word          | Meaning                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| **WebSocket** | A connection that stays open, so both sides can send at any time              |
| **Location**  | One message from a driver: who, where and when                                |
| **Dashboard** | The web page with the map. Many people can have it open at the same time      |
| **Snapshot**  | The first message to a dashboard: all drivers and trails as they are now      |
| **Broadcast** | Sending one update to every open dashboard                                    |
| **Trail**     | The line behind a driver that shows where it has been                         |
| **Token**     | A shared password that every driver and every dashboard sends first           |
| **Heartbeat** | A short "I am still here" every 2 seconds. It finds connections that are dead |

## The journey of one location

```mermaid
sequenceDiagram
  participant D as Driver
  participant B as Backend
  participant P as Dashboard
  participant R as Redis
  P->>B: connect and send the token
  B->>P: snapshot (all drivers and trails)
  D->>B: connect and send the token
  loop every 2 to 3 seconds
    D->>B: location
    B->>B: check it, then save it in memory
    B->>P: driver_update
    P->>P: slide the marker, continue the trail
  end
  loop every second
    B->>R: save the drivers that changed
  end
```

1. **The driver sends its location.** Each simulated driver has its own connection,
   like a real phone. See [driverClient.ts](../simulator/src/driverClient.ts).
2. **The backend checks it.** Is it complete? Are the coordinates possible? Is it newer
   than the last one from this driver? If not, it goes no further. See
   [applyLocation.ts](../backend/src/domain/applyLocation.ts).
3. **The backend saves it in memory.** It replaces the last location and continues the
   trail. See [memoryDriverStore.ts](../backend/src/store/memoryDriverStore.ts).
4. **The backend broadcasts it.** Every open dashboard gets the same update. See
   [dashboardHub.ts](../backend/src/ws/dashboardHub.ts).
5. **The page shows it.** The marker slides to the new position in 2.5 seconds, so it
   looks like driving. After more than 10 seconds of silence it jumps, because the way in
   between is unknown. See
   [useSlidingMarker.ts](../frontend/src/hooks/useSlidingMarker.ts).
6. **Redis gets a copy.** This happens once a second and never slows down the live map.
   See [redisDriverStore.ts](../backend/src/store/redisDriverStore.ts).

The page is never refreshed. A new dashboard gets the snapshot first and then the same
live updates as everyone else.

## When is a driver offline?

A driver is offline when the backend has heard nothing from it for **more than 10
seconds**.

- The backend writes down when each location arrived (`lastSeenAt`).
- The page checks this time every second. It has to, because a silent driver sends
  nothing that could tell the page.
- The page uses the backend's clock, so a wrong clock on your computer does not matter.
- When the page itself loses its connection, it stops checking. It cannot know who is
  offline, so it says "Reconnecting" and keeps the last known positions.

## When is a connection dead?

A connection can die without anyone being told, for example when a phone leaves the network.
Both sides check for this:

- The backend sends every client a heartbeat every 2 seconds. A dashboard or driver that hears
  nothing for **6 seconds** connects again. This is less than the 10 seconds above, so the page
  says "Reconnecting" before it could show all drivers as offline by mistake.
- The backend also pings every client. It drops a client that does not answer three times in a
  row.

## How trails work

| Rule                                       | Reason                                                    |
| ------------------------------------------ | --------------------------------------------------------- |
| Add a point only after more than 15 meters | GPS moves by a few meters even when a car is parked       |
| Keep the newest 100 points                 | About 5 minutes of driving, and memory cannot fill up     |
| Join the points after a lost signal        | The path in between is unknown, so it is a straight line  |
| Start again after more than 500 meters     | The old trail says nothing about how the driver got there |

The backend sends trails only in the snapshot. After that, the page adds each update
itself. The backend and the page use the same function, so their trails are the same:
[trail.ts](../shared/src/trail.ts).

## How drivers are saved

- The backend works from its memory. Redis is only the copy that survives a restart.
- Once a second, the backend saves the last location and trail of each driver that changed.
- When the backend starts, it loads all drivers from Redis before it accepts connections.
- Redis deletes a driver after 24 hours without an update.

What happens when Redis has a problem is on the page [What can fail](FAILURES.md).

## How the simulated drivers behave

- They follow six real routes through Ramallah and Al-Bireh.
- They drive between 20 and 50 km/h and sometimes stop for 10 to 30 seconds.
- Each location is off by a few meters, like real GPS.
- Every 30 to 60 seconds, one driver loses its signal for 15 seconds. **This is on
  purpose**, so you can see a driver go offline and come back.
