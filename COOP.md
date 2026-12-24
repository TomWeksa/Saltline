# Play Saltline together

One computer runs the world. Up to eight people can share the same coast, with separate survivors and no requirement for a second player. You can be the only person online for as long as you like.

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

## Keep a world running

Run this command on a computer that stays on. The owner can log out while others keep playing.

```sh
node server/start.js dedicated --world harbour --name "Harbour"
```

The terminal shows the join address and a new random invitation code at each launch. Set the environment variable `SALTLINE_CODE` to use a fixed code of 4–64 characters, or add `--open` to let anyone with access join. When the last survivor leaves, the clock stops. It resumes on the next join. A disconnected survivor's equipment and condition are suspended while the rest of the crew plays.

Both modes listen on port 8731 and announce on directly connected private IPv4 networks by default. Use `--port 8732` for a second world or `--no-lan` to disable announcements and discovery. This leaves direct joining enabled. Use `--bind 127.0.0.1` to keep the listener local. For all options run `node server/start.js --help`.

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

Stop the server with Ctrl+C before copying a save, restoring a backup or changing modes. Save your private survivor key before switching addresses. Use the same slot in either mode, for example `node server/start.js dedicated --world home` to keep your hosted world running. A dedicated launch sets its own invite policy. When returning to host mode, review the join code in the lobby. World names and seeds apply when creating a new slot.

A lock file prevents two processes writing the same save. If a sudden shutdown leaves a lock behind, first confirm that the old process is gone. Keep a backup of the JSON and remove only that slot's `.json.lock` file before restarting.
