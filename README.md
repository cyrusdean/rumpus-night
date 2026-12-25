# Rumpus Night

Five original party games for one TV and a room full of phones.

- **TV or laptop:** open `/tv/`. It makes a room and shows a code and QR code.
- **Phones:** scan the code, or open the main address and type the four letters.
- **No TV:** on the main address, choose "No TV? Run it from this phone".
- **Second TV:** open `/tv/?watch=CODE`.

One-Up, Stitched Up, Smooth Smuggler and Dial It In take 3 to 10 players. Gravy Emergency takes 2 to 10.

## How it works

A static site: the TV page runs the game, and phones reach it through free public MQTT relays (EMQX and HiveMQ), with a third as a spare. Messages are encrypted with a key made from the room code. Four letters is not a strong secret, so don't type anything private.

`npm i && npm run build` writes the site to `docs/`. `npm test` plays every game with simulated players. `node test/browser.mjs` plays them in Chrome.

mqtt.js and qrcode-generator are MIT licensed. The Bowlby One and Figtree fonts use the SIL Open Font License.
