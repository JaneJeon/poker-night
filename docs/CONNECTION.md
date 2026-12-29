# Between the browser and the server

`src/wire.ts` says what crosses the connection, and both sides are type-checked against it. This page says who is responsible for what, and why. The browser's side is built (`src/app/talk/room.ts`). The server's side still speaks the old way and changes to this one once it runs on Node (#39).

## What crosses

| From the server | When |
| --- | --- |
| `room` | On entering, and whenever it changes: you are at the door, at the table, or the room is over. With it comes what the screens around the table show |
| `said` | On entering, and after every change: the whole table as you may see it. Only while you have a place |
| `glimpse` | Somebody holds chips or lifts their cards. It may get lost |

| From the browser | Answer |
| --- | --- |
| `say` | Null, or why it doesn't count. The table that follows from it always comes before the answer |
| `next` | The link of the room to play on in |
| `show` | None |

The room's link and the secret that owns your place travel in the first message (`auth`), never in an address, because addresses end up in logs.

## Who does what

**socket.io** opens the connection again, notices a dead one, and says again what wasn't answered. It says things one after the other, so nothing overtakes. It does **not** make sure that something said twice counts once. That stays with the room: every request has its own name, `i`, and the room remembers the last one of each browser.

**The room's version** makes sure that nobody keeps looking at an old table. After a change the server tells the others through the Redis adapter. Such a message can get lost while Redis is away. So every four seconds each server compares the versions of the rooms it has people in with the ones in Redis, and tells its people what they missed. Browsers no longer have to ask.

**Who is here** stays in Redis, because every server needs it. A server writes down who it is connected to when they come and go, and again every four seconds. If the server dies, its entries are ten seconds old soon enough, and count as gone. A phone that falls silent is noticed by socket.io's own heartbeat, set to the same ten seconds.

## What goes from our own code

- In the browser: opening again, the hello every four seconds, saying again what wasn't answered.
- On the server: the hello, the queue of each connection, closing codes. A server that stops closes its connections, and socket.io comes back by itself.
- In `src/redis.ts`: listening for news and opening that connection again.

## Networks that block WebSockets (#18)

Browsers start with WebSockets only. socket.io's second way needs all requests of one person to reach the same server. With one server that is always so. With several, the host has to support it, and nobody has checked yet whether ours does.
