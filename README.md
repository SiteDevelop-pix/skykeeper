# skykeeper

## Multiplayer test server

The Node.js server serves the game from `www/` and handles two-player rooms.
Rooms and game state are kept in memory, so they disappear when the server restarts.
Player positions are synchronized through WebSocket connections; REST endpoints
remain for room creation, joining, ready state, and leaving.

Run locally with Node.js 18 or newer:

```sh
npm start
```

Open `http://localhost:8001/` in two browser windows to test locally. For a friend
to join from another network while the server runs on your PC:

1. Install Tailscale on both PCs and connect them to the same private network.
2. Start the server on the host PC with `npm start`. Allow Node.js through
   Windows Firewall for the private/Tailscale network if prompted.
3. On the host, run `tailscale ip -4` and send the friend the game URL
   `http://<host-tailscale-ip>:8001/`.
4. Create a room and send the in-game invite link.

This avoids opening a public port on the router. GitHub Pages alone cannot run
the server because it only serves static files.

Alternatively, to host the server in Render, include `multiplayer-server.js`,
`package.json`, `package-lock.json`, `render.yaml`, and the `www/` directory in
the GitHub repository, then create a Render Blueprint from it. Render serves the
game and multiplayer API from the same public URL.

## Local gameplay video capture

With Node.js 20+ and Chrome or Edge installed, run:

```sh
npm install
npm run record:gameplay
```

The recorder opens the game locally and saves 50 randomized MP4 clips to
`recordings/` by default. Clips are 8-50 seconds at 1280x720 and 60 fps, with
game audio. Scenes vary weapons, pickups, and time of day. Most use
the turret sight (about 60%); about 20% are third-person, 12% emphasize the hit
flash, and 8% follow a drone as it falls. The vehicle stays at the game's normal
spawn point in every clip; position is not randomized, avoiding uneven terrain
and blocked sightlines. Recording uses high graphics settings, 100% render scale,
and high-bitrate 720p encoding rather than a reduced-quality capture profile.
The batch takes roughly 25-35 minutes and may use around 1-2 GB of disk space.
The output is converted to constant 60 fps; if the game renders below 60 fps on
the computer, the conversion duplicates frames. The measured source frame rate
is included in the manifest.

Use `npm run record:gameplay -- --help` to change the clip count, length, or
random seed. Pass `--headless` to hide the browser window.

To append the special 20-clip follow-up batch without replacing existing files,
run:

```sh
npm run record:followup
```

It includes nine single/group/snake-pattern flybys, three top-down drone dives,
four ZRK-2M scenes, and four Strela-10 scenes. Both missile systems appear from
the sight and third-person cameras. All scenes keep the vehicle at the normal
spawn point. The batch uses unique filenames and writes its own manifest in
`recordings/`.

To record one additional Strela-10 third-person scene, run
`npm run record:strela10-third`.