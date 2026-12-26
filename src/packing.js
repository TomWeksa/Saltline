'use strict';

// Keep navigation and previews local. Send serials, never copies of items.
// The server replies after resolving the live contents of shared containers.
const CrewPacking = (() => {
  const pending = new WeakSet();
  let lastContents, lastKind;

  // Ignore clock and weather ticks. Rebuilding rows on every packet breaks
  // double clicks and releases pointer capture during a drag.
  function contents() {
    const f = lootP < 0 ? null : G.get(lootP);
    const info = (o) => [
      o.n,
      o.bagId,
      o.protected,
      o.nickname,
      o.personal,
      o.lit,
      o.displaySlot,
      o.studied,
      o.cellCharge,
      o.fittedCell === null ? 0 : o.fittedCell?.n,
      o.battery == null ? null : Math.floor(o.battery),
      o.power,
      o.remainingLight,
      o.lanternUntil,
      o.waterMl,
      o.liquid,
    ];
    return JSON.stringify([
      S.kit,
      S.bag.map(info),
      f?.k,
      f?.nickname,
      G.cellId(f),
      f?.items?.map(info),
      !!f?.lock,
      !!f?.cargo,
    ]);
  }

  function remember() {
    lastContents = contents();
    lastKind = G.get(lootP)?.k;
  }

  function sync() {
    if (!Coop.active || (mode !== 'loot' && mode !== 'pack') || ui.inert) return;
    const panel = ui.firstElementChild;
    if (
      !panel ||
      pending.has(panel) ||
      panel.classList.contains('dragging') ||
      document.querySelector('dialog[open]')
    )
      return;
    if (mode === 'loot' && G.openStorage(lootP)?.k !== lastKind)
      return inventory(selected, -1, currentTab, true);
    if (lastContents === contents()) return;
    const present = G.item(selected) || G.get(lootP)?.items?.some((o) => o.n === selected);
    inventory(selected, lootP, currentTab, true, openBagId, present ? packingPanel : '');
  }

  function send(command, done) {
    const panel = ui.firstElementChild;
    if (!panel || pending.has(panel)) return;
    pending.add(panel);
    panel.setAttribute('aria-busy', 'true');
    Coop.send(command, (ok) => {
      pending.delete(panel);
      panel.removeAttribute('aria-busy');
      // A response must never reopen a menu the player has since left.
      if (Coop.active && panel === ui.firstElementChild) done(ok);
    });
  }

  function handle(k, v, u) {
    if (!Coop.active) return false;
    const n = Number(v);
    if (k === 'clothes' || k === 'clothesRack' || k.startsWith('dress')) return Clothes.handle(k, v);
    const refresh = () => inventory(n, lootP, currentTab, true);
    switch (k) {
      case 'use':
      case 'heal':
        useSupply(n, k === 'heal');
        break;
      case 'study':
        send({ op: k, n, p: supplySource(n) }, refresh);
        break;
      case 'rename':
        renameContainer(v === 'store' ? v : n);
        break;
      case 'take':
        takeIntoPack(n);
        break;
      case 'store':
        transferItem(n, 'store');
        break;
      case 'moveto':
        transferItem(n, u === 'store' ? u : Number(u));
        break;
      case 'protect':
      case 'writeOn': {
        const o = G.item(n) || G.get(lootP)?.items?.find((a) => a.n === n);
        if (!o) {
          note('That item has moved.', 'warn');
          refresh();
          break;
        }
        const value = k === 'protect' ? !o.protected : $('#scribble').value.trim();
        send({ op: k, n, p: G.item(n) ? -1 : lootP, value }, refresh);
        break;
      }
      case 'equip':
      case 'ignite':
      case 'extinguish':
      case 'repair':
      case 'treat':
      case 'drop':
      case 'recycle':
      case 'hmfill':
      case 'hmsip':
      case 'hmempty':
        send({ op: k, n }, refresh);
        break;
      case 'hmheat':
      case 'hmbrew':
        Work.shared(
          {
            p: G.stationTile('Fire') ?? S.p,
            name: k === 'hmheat' ? 'Boil water' : 'Brew nettle tea',
            site: 'Enamel mug',
            kind: 'stir',
            icon: 'mug',
            at: 'Fire',
          },
          { op: k, n },
          refresh
        );
        break;
      case 'hmsurfaces':
      case 'hmselect':
      case 'hmsurface':
      case 'hmslot':
        return HomeLife.handle(k, v, u);
      case 'hmput':
      case 'hmtake':
      case 'hmlight':
      case 'hmcharge': {
        const [item, slot] = u.split('-').map(Number);
        send({ op: k, p: n, n: item, slot }, () => HomeLife.handle('hmsurface', v));
        break;
      }
      default:
        return false;
    }
    return true;
  }
  return { handle, send, sync, remember };
})();
