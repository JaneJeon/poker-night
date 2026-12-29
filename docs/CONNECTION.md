# Between the browser and the server

`src/wire.ts` says what crosses the connection, and both sides are type-checked against it. This page says who is responsible for what, and why. The React browser (`src/app/talk/room.ts`) and Socket.IO server (`src/server.ts`) share the contract. During the side-by-side preview the legacy WebSocket connection remains available to the older client. Both paths use the same `Hub` and stored room.

## What crosses

| From the server | When |
| --- | --- |
| `room` | On entering, and whenever it changes: you are at the door, at the table, or the room is over. With it comes what the screens around the table show |
| `said` | On entering, and after every change: the whole table as you may see it. Only while you have a place |
| `glimpse` | Somebody holds chips or lifts their cards. It contains counts or card positions, never faces. Ongoing gestures are refreshed and expire if the refresh stops |

| From the browser | Answer |
| --- | --- |
| `say` | Null, or why it doesn't count. The table that follows from it always comes before the answer |
| `next` | The link of the room to play on in |
| `show` | None |

The room's link and the secret that owns your place travel in the first message (`auth`), never in an address, because addresses end up in logs.

## Who does what

**socket.io** opens the connection again, notices a dead one, and says again what wasn't answered. It says things one after the other, so nothing overtakes. It does **not** make sure that something said twice counts once. That stays with the room. Every request has its own name, `i`. For ordinary requests the room remembers the last one of each browser.

A quoted exchange also carries the player who offered it (`from`) and that player’s accepted exchange count (`seq`) from the view that offered it. The server checks both during the conditional save and stores the new count and receipt with the chips that moved. A repeat of the most recent exchange gets an acknowledgement without moving chips or publishing news. An older exchange is refused as stale and the current table is returned. That refusal cannot say whether the old attempt was accepted. Another player can act in between without advancing this count. Each player sees only their own count. The separate legacy acknowledgement remains intact for old single swaps.

**The room's version** makes sure that nobody keeps looking at an old table. After a change the server tells the others through the Redis adapter. Such a message can get lost while Redis is away. So every four seconds each server compares the versions of the rooms it has people in with the ones in Redis, and tells its people what they missed. Browsers no longer have to ask.

**A glimpse** is tied to the hand and its current decision. New clients also include the table version, so a new round without a new decision cannot revive a previous gesture. The receiving screen clears obsolete or expired signals; this affects only what it draws, not the rules or the order of play.

**Who is here** stays in Redis, because every server needs it. A server writes down who it is connected to when they come and go, and again every four seconds. If the server dies, its entries are ten seconds old soon enough, and count as gone. A phone that falls silent is noticed by socket.io's own heartbeat, set to the same ten seconds.

## What goes from our own code

- In the React browser: opening again, the hello every four seconds, saying again what wasn't answered. The older client still uses these during the preview.
- For a Socket.IO connection, the browser hello and closing codes. The hub preserves action ordering and the stored request identifier. A stopped server closes its connections, and Socket.IO comes back by itself.
- Redis news and presence still go through the shared hub and store so the legacy and React clients agree.

## Networks that block WebSockets (#18)

Browsers start with WebSockets only. socket.io's second way needs all requests of one person to reach the same server. With one server that is always so. With several, the host has to support it, and nobody has checked yet whether ours does.
