# What can fail

> This page answers: **what happens when something breaks?**

## Overview

| What fails                    | What you see                                                                                 | What the system does                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A driver loses its signal     | After 10 seconds it turns gray and the list says "Offline"                                   | Waits. When the driver is back, the trail continues with a straight line        |
| The backend stops             | "Reconnecting". The map keeps the last known positions                                       | Drivers and dashboards connect again by themselves                              |
| Redis stops                   | Nothing changes on the map. The backend logs a warning                                       | Works from memory, and saves everything when Redis is back                      |
| Redis is missing at the start | The backend logs "Cannot connect to Redis"                                                   | The backend stops, and Docker starts it again until Redis answers               |
| Everything is restarted       | Drivers and trails are still there                                                           | The backend loads them from Redis                                               |
| A client sends a bad message  | The client gets an error message                                                             | Ignores the message and keeps the connection open                               |
| An old location arrives late  | Nothing. The marker never jumps back                                                         | Ignores every location that is not newer than the last one                      |
| A client disappears silently  | A driver turns gray, as with a lost signal                                                   | The backend drops it after three pings without an answer, 6 to 8 seconds        |
| A connection dies silently    | "Reconnecting" after 6 seconds                                                               | Dashboards and drivers miss the heartbeat and connect again                     |
| A token arrives too late      | "Reconnecting" for a moment                                                                  | Closes the connection after 5 seconds. The client tries again                   |
| A client never reads          | Nothing                                                                                      | Drops it before the waiting messages fill the backend's memory                  |
| The token is wrong            | The page says "Wrong token". The simulator stops with an error. `GET /drivers` answers `401` | Closes the connection. The client does not try again, because it would not help |

**Connecting again:** clients wait 1, 2, 4, 8 and then always 10 seconds between tries.
Each wait is up to 20% shorter or longer, so they do not all come back at the same moment.
A driver then sends its current location, not the ones it missed.

## Try it yourself

Start the project with `docker-compose up` and open http://localhost:8080. Run the
commands in a second terminal, in the same folder.

### A driver loses its signal

Do nothing and wait. This happens by itself every 30 to 60 seconds, for 15 seconds.

### The backend stops

```
docker-compose stop backend
```

The page says "Reconnecting", and the times in the list stand still. Nobody is marked
offline, because the page cannot know.

```
docker-compose start backend
```

After a few seconds, the page says "Live" again. You do not need to refresh it.

### The backend hangs

This is different from stopping: the connections stay open, but nothing answers any more.

```
docker-compose pause backend
```

After 6 seconds, the page notices the silence and says "Reconnecting". Nobody is marked
offline, because the page cannot know.

```
docker-compose unpause backend
```

After a few seconds, the page says "Live" again.

### Redis stops

```
docker-compose stop redis
```

The drivers keep moving. Look at the last line of the backend's log:

```
docker-compose logs --tail 1 backend
```

It says `Redis does not work, drivers are not saved`. Now start Redis again:

```
docker-compose start redis
```

A few seconds later, the last line is `Redis works again, all drivers are saved`.

### The backend restarts and loads the drivers

Stop the simulator first. Then no new locations arrive, and all you see was saved.

```
docker-compose stop simulator
docker-compose restart backend
```

Refresh the page. All drivers are still there with their trails. They turn gray after 10
seconds, because nobody sends anything. Bring them back with
`docker-compose start simulator`.

### A client sends a bad message

Open the dashboard, press F12 and choose "Console". Paste this to become a driver. Some
browsers first ask you to type `allow pasting`.

```js
const driver = new WebSocket("ws://localhost:8080/ws/driver");
driver.onmessage = (event) => console.log(event.data);
driver.onopen = () => driver.send(JSON.stringify({ type: "auth", token: "driver-demo" }));
```

The answer `{"type":"auth_ok"}` means that the token is correct. The `heartbeat` every 2 seconds
only says that the connection works. Now send something that is not a location. You get an error,
and the connection stays open:

```js
driver.send("hello");
```

Then send a real one. A new driver called `me` appears on the map, and it is offline 10
seconds later:

```js
driver.send(JSON.stringify({ driverId: "me", lat: 31.9038, lng: 35.2034, timestamp: Date.now() }));
```

To remove `me`, delete all saved drivers with `docker-compose down -v`.
