# Play Saltline together

One computer runs the world. Up to eight people can share the same coast, with separate survivors and no requirement for a second player. You can be the only person online for as long as you like.

## Leave a world running on a laptop

1. Install Node.js 22 or newer. [Download Saltline](https://github.com/TomWeksa/Saltline/archive/refs/heads/main.zip) and extract the folder. The server needs no additional packages.
2. Open **Saltline-Dedicated.cmd** on Windows, **Saltline-Dedicated.command** on macOS or **Saltline-Dedicated.sh** on Linux. If your archive lost executable permissions, run `sh Saltline-Dedicated.command` or `sh Saltline-Dedicated.sh` in the extracted folder.
3. The [management page](http://127.0.0.1:8731/admin) opens on the laptop. Hosting occupies zero player slots. Keep the launcher running and the laptop awake. You can close the browser or turn off the display.
4. Pick a **Join address** and show the QR code or share the address. Give the join code separately. Your guests can open the address on a phone, tablet or computer.
5. Use **Open lobby** if you also want to play. Closing a player's tab or leaving the game keeps this world online. Use **Save and stop** on the dashboard to shut down.

The dashboard is restricted to the server computer. It shows time, weather, online players and their locations, recent activity and backups. Disconnecting a player keeps their survivor. Change the join code to limit future access. An empty server pauses by default. You can let fires burn down, crops grow and the weather change while everyone is away. A manual pause takes priority over this setting. Absent survivors stay suspended.

### Restart automatically

The desktop launchers supervise the server and retry unexpected failures up to four times with increasing delays. A deliberate shutdown stops the retries.

To start the default `harbour` world at your next desktop login, run `node launch/startup.js enable` once from the extracted folder. Undo this with `node launch/startup.js disable`. This optional setting applies to your account only. Keep Node.js and the game folder in place. It opens no browser on login, so bookmark the management page. It requires someone to log in after a reboot.

## Host while you play

1. [Download the source](https://github.com/TomWeksa/Saltline/archive/refs/heads/main.zip) and extract it. Use a computer with Node.js 22 or newer. No package installation is needed.
2. In the folder containing `index.html`, open a terminal and run `node server/start.js host`. On Windows you can also open `Saltline-LAN.cmd` in the extracted folder.
3. Open [the local lobby](http://127.0.0.1:8731/) **on the host computer**. Name your survivor and your world. The seed and join code are optional. For an open world, leave the code blank. A code restricts joining while leaving the listing visible.
4. Select **Start hosting**. Open **Crew** with the menu button or Escape and copy an invite address. Give your friends the join code separately if you set one.
5. Choose **End session** to save and disconnect everyone. Closing the host tab also ends the session. If a connection vanishes, allow about 30 seconds for the server to notice. To return, run the same command and choose **Resume hosting**.

Leave the terminal running while playing. The local launcher can stay open between sessions to find nearby worlds. Before hosting, it only listens for games.

## Join a friend

**On a phone, tablet or computer**, open the host's invite address in a browser. You can also paste it into **Co-op → Join by address** on the [browser edition](https://saltline.cabledknot9.chatgpt.site/). Choose a unique survivor name and enter the join code if prompted. Guests joining by link need no software installation.

**To find games on your Wi-Fi**, start the local launcher with `node server/start.js host` on your own computer and open [the local lobby](http://127.0.0.1:8731/). Wait a few seconds for **On this Wi-Fi** and select the world. There is no need to start your own game. The standalone HTML and public web page can open links. Automatic discovery uses the launcher's local multicast listener.

Use the same browser, address and name to continue. Before changing devices, clearing site data or changing server addresses, save your **Crew → Private survivor key** somewhere private. Enter it under **Returning on a different device?** with your existing name. This key identifies a single survivor. Anyone who has it and access to the world could use that survivor.

## Browser hosting and pairing · Experimental

A spare phone or laptop can host without installing anything. Open the [HTTPS edition](https://saltline.cabledknot9.chatgpt.site/) and select **Co-op → Browser hosting & pairing**. Both devices need a browser with WebRTC and local storage. Use a trusted local network.

1. The host selects **Start hosting** or **Resume hosting**. There is no player on that device.
2. Choose **New invitation** for each guest. Share the link privately or let the guest scan the QR code. With a local file or loopback page, copy the pairing text into the guest's pairing screen.
3. The guest selects **Create reply** and sends the reply back. The host pastes the reply or scans its QR code on supported devices, then selects **Accept reply**.
4. The guest chooses a name and joins. Returning guests can load their saved key after checking the host, or enter their private survivor key.
5. Leave the hosting page open in the foreground. A screen wake lock is requested where available. **Save and stop** disconnects everyone. The world resides in this browser's site data. Keep a downloaded backup before clearing storage.

Browser hosting uses a direct data channel. The pairing exchange includes connection details and uses no public directory or relay. An invitation works for one connection. Pair again if disconnected. Mobile sleep, background tab suspension, isolated networks and separate subnets can interrupt or prevent pairing. Use the laptop launcher for an unattended world or routed connections.

## Dedicated command-line options

```sh
node server/start.js dedicated --world harbour --name "Harbour" --launch
```

The first launch generates a random invitation code. The dashboard can change it. The server remembers it in a private `.json.access` file alongside the world, separate from backups. Keep that file private. Set `SALTLINE_CODE` to override the code or add `--open` to allow anyone with access to join. These overrides lock the code field until you launch without them.

Both modes listen on port 8731 and announce on directly connected private IPv4 networks by default. Use `--port 8732` for a second world or `--no-lan` to disable announcements and discovery. This leaves direct joining enabled. Use `--bind 127.0.0.1` to keep the listener local. For all options run `node server/start.js --help`.

### Friends on another subnet

Try opening the laptop's private address in a browser on the other network. For example, use `http://192.168.2.50:8731/` if the laptop is at `192.168.2.50`. Reserve the laptop's address on its router if possible.

- **One router with routed networks** — allow connections to TCP 8731 on the laptop from the trusted household subnets. Check both the router and the laptop firewall.
- **A second router using NAT** — devices on the main network may need an internal port mapping on the second router. For example, if that router is `192.168.1.20` on the main network, map TCP 8731 on that private interface to `192.168.2.50:8731`. Main-network guests then use `http://192.168.1.20:8731/`. Guests on the laptop's own network can keep using the laptop address. Leave internet-facing port forwarding off.
- **Local DNS** — if your router already resolves a name such as `saltline.home.arpa` on both networks, you can use `http://saltline.home.arpa:8731/`.

In the dashboard, **Set a custom join address** changes the invitation and QR code. It leaves router rules untouched. Under **Co-op → Join by address**, give the server a label and select **Save address**. Open it from **Home servers** next time. Favourites are local to that browser and lobby address. They contain no codes or survivor keys. Nearby discovery stays on its local network.

### Network setup

- A host can see nearby games when multicast reaches both computers. The listing uses UDP 47751 and expires after about seven seconds without an announcement. Optional local names use UDP 5353. If local names fail, use the numeric address on the host's Crew screen.
- For local play, allow the game port on the host's private network. Guest Wi-Fi and networks that isolate devices can prevent all direct connections. A VPN or multiple network adapters can change which address works. The loopback address `127.0.0.1` always points to the device you are using.
- The built-in listener uses plain HTTP. Use it on a trusted network. For remote friends, use a private network connection or put the **dedicated** process behind an HTTPS reverse proxy that preserves the original Host header and forwards requests at the site root. Keep the raw game port private. The local host controls are intended for the host computer only.

## Time, rest and shared work

The server runs one clock for weather, fires, crops, tides and animals. About 90 real minutes pass per game day at normal speed. Menus leave the world running. Other people can move while you craft. The server checks the selected materials when it commits the work. If two survivors try to use the same item, the first valid request wins.

Choose **Rest** to propose a 15-minute wait or a rest of one, four or eight hours. Every connected survivor must agree to the same duration. A solo vote starts immediately. For longer sleep each survivor needs a bunk nearby or a tent on their tile. Anyone can decline, cancel or wake the whole crew. An unanswered vote expires after two real minutes. A join, departure, danger or injury interrupts the rest.

Shared shelters, heaters, furnished rooms, equipment, gardens and stored supplies stay on the coast. Each survivor keeps their own discoveries, pack, clothing, health and skills. Leave supplies in a shared container for a friend. For crew messages, both survivors need powered mesh radios within direct or relay range. Sending and replying also require a working phone or laptop.

## Save files and switching hosts

Co-op worlds are separate from single-player browser slots. The default slots are `home` for player hosting and `harbour` for dedicated hosting. The server writes `~/.saltline/worlds/<slot>.json` in the account's home folder. Set `SALTLINE_HOME` to use another persistent folder. Saves use a temporary file and rename on join, leave, shutdown and about every ten seconds of activity.

The server keeps the latest 24 automatic snapshots separately from 12 manual ones. It takes the first snapshot when saving a new world, then at most once every 15 minutes of activity. **Restore** saves a safety copy, replaces the world and disconnects players. Current server name, network settings and access code are retained. If the primary file is damaged at startup, Saltline tries the most recent valid snapshot for this world and keeps the damaged original. A failed recovery leaves the original in place.

Stop the server before moving files or changing modes. Copy a downloaded backup into the worlds folder with a fresh slot name such as `island.json`, then run `node server/start.js dedicated --world island --launch`. Use a fresh slot to avoid overwriting another world or its backups. To continue an existing player-hosted world use `--world home`. Save your private survivor key before switching addresses. World names and seeds supplied on the command line apply when creating a new slot.

A lock file prevents two processes writing the same save. The server can reclaim a stale lock left by a stopped local process. If a lock remains, first confirm that the old process is gone. Keep a backup of the JSON and remove only that slot's `.json.lock` file before restarting.
