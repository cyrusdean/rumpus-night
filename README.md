# Rumpus Night

Six original party games for one TV and a room full of phones.

- **TV or laptop:** open `/tv/`. It makes a room and shows a code and QR code.
- **Phones:** scan the code, or open the main address and type the four letters.
- **No TV:** on the main address, choose "No TV? Run it from this phone".
- **Second TV:** open `/tv/?watch=CODE`.

One-Up, Finger Pointers, Stitched Up, Smooth Smuggler and Dial It In take 3 to 15 players. Gravy Emergency takes 2 to 15.

- **Waiting room:** each player's 3D character runs, jumps, emotes and collects stars on the TV from their phone. Slow or old TVs get flat characters instead.
- **Testing alone:** join from one phone and choose "Add practice players".
- **Themes:** games with prompts let you pick a theme before starting.
- **Trial round:** choose "Teach us first" for one guided round that doesn't count.

## How it works

A static site: the TV page runs the game, and phones reach it through free public MQTT relays (EMQX and HiveMQ), with a third as a spare. Messages are encrypted with a key made from the room code. Four letters is not a strong secret, so don't type anything private.

`npm i && npm run build` writes the site to `docs/`. `npm test` plays every game with simulated players. `GAME=gravy HUMANS=2 node test/play.mjs` plays one in Chrome (add `BOTS=3` or `TRIAL=1`). `URL=… MODE=tv node test/live.mjs` checks a published site over the real relays. `node test/room.mjs` checks seats, and `URL=… GAME=gravy node test/crowd.mjs` plays with 15 phones.

Three.js, mqtt.js and qrcode-generator are MIT licensed. The Bowlby One and Figtree fonts use the SIL Open Font License.
