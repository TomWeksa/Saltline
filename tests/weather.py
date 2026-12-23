"""Profile the world canvas on seed 3, offline, with Python Playwright.

    python3 tests/weather.py [dist/Saltline.html]

Each row uses 32 warm frames. Draw includes camera, scene and weather work.
Total includes a synchronous one-pixel canvas read to flush deferred drawing.
Neither includes browser presentation, live simulation, input or frame pacing.
Set SALTLINE_WEATHER_LOG to a JSONL path to retain individual samples.
"""
import json
import os
from math import ceil
from statistics import median

from play import GAME, Player, sync_playwright


PROFILE = """
zoom => {
    const forecast = G.climate();
    const rows = [];
    const samples = 32;
    G.seen.fill(1);
    cam.fields.clear();
    cam.zoom = zoom;
    cam.resize();
    // Eight steps along the terraced street and the edge of the tidal bank.
    const routes = {
        town: G.world.home[13] - 3 * Coast.W,
        shore: G.world.home[14] + 3 * Coast.W,
    };
    const weather = ['clear', 'rain', 'storm', 'fog', 'snow'];
    const pixel = () => cam.ctx.getImageData(world.width >> 1, world.height >> 1, 1, 1).data[3];
    for (const [site, centre] of Object.entries(routes)) {
        for (let q = centre - 4; q <= centre + 4; q++)
            if (!G.pass(q)) throw Error('Invalid route tile ' + q);
        for (const moving of [false, true]) {
            for (const sky of weather) {
                G.climate = () => ({ ...forecast, weather: sky });
                S.p = moving ? centre - 4 : centre;
                cam.hero = {};
                cam.ai.clear();
                const draw = [], total = [];
                // Prime terrain, sprites, camera interpolation and the weather mask.
                for (let i = 0; i < 8; i++) {
                    cam.draw(tick + i / 30, false, [], false);
                    pixel();
                }
                const left = cam.left;
                for (let i = 0; i < samples; i++) {
                    if (moving && i % 4 === 0) S.p++;
                    const begin = performance.now();
                    cam.draw(tick + (i + 8) / 30, false, [], false);
                    const submitted = performance.now();
                    const alpha = pixel();
                    const end = performance.now();
                    if (!alpha) throw Error('Blank canvas');
                    draw.push(submitted - begin);
                    total.push(end - begin);
                }
                if ((cam.left !== left) !== moving || cam.scene.weather !== sky)
                    throw Error('Camera or weather missed a transition');
                rows.push({site, zoom, moving, sky, width: world.width, height: world.height, draw, total});
            }
        }
    }
    // The next animation frame runs on wall time again.
    delete G.climate;
    cam.hero = {};
    cam.ai.clear();
    return rows;
}
"""


def summary(samples):
    tail = sorted(samples)[ceil(0.95 * len(samples)) - 1]
    return f"{median(samples):6.2f} {tail:6.2f} {max(samples):7.2f}"


def run():
    path = os.getenv("SALTLINE_WEATHER_LOG")
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        print(f"Chromium {browser.version} · {GAME} · warm milliseconds, 32 frames per row")
        print("device    site   zoom   camera sky      draw median p95 max       total median p95 max")
        records = []
        for touch in (False, True):
            p = Player(browser, touch=touch)
            device = "touch" if touch else "desktop"
            try:
                p.start()
                for zoom in (0.15, 0.30, 1, 2):
                    for row in p.js(PROFILE, zoom):
                        records.append(dict(device=device, **row))
                        camera = "pan" if row["moving"] else "still"
                        print(
                            f"{device:8} {row['site']:5} {zoom:5.2f} {camera:>8} {row['sky']:6} "
                            f"{summary(row['draw'])}   {summary(row['total'])}",
                            flush=True,
                        )
                    assert not p.errors, p.errors
            finally:
                p.page.close()
        browser.close()
    if path:
        with open(path, "w", encoding="utf-8") as log:
            for row in records:
                print(json.dumps(row), file=log)


if __name__ == "__main__":
    run()
