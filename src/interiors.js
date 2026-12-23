// Each plan runs from the back of the building to the entrance. The two
// rear bays hold stores and equipment, the front pair face the street.
// A colon gives a fixture its own search pool. Unlabelled fittings can
// be moved or stripped once Mae has a reason to return with a bar.
const Interiors = (() => {
  const plans = {
    house: {
      walls: ['cupboard:house fridge:food', 'suitcase:house bed', 'table chair', 'sofa'],
      rows: ['table chair', 'bath toilet', 'sofa', 'desk:house chair'],
      locker: 'house',
    },
    clinic: {
      walls: ['medkit:clinic bed', 'locker:clinic cupboard:clinic', 'desk:lab chair', 'chair chair'],
      rows: ['bed table', 'bed table', 'chair chair', 'bath toilet'],
      locker: 'clinic',
    },
    inn: {
      walls: ['fridge:food barrel', 'cupboard:house table', 'crates:food barrel', 'table chair'],
      rows: ['barrel barrel', 'bed suitcase:house', 'chair table chair', 'chair table chair'],
      locker: 'house',
    },
    works: {
      walls: ['toolbox:works table', 'machinery:works pipe tank', 'locker:works', 'tyre barrel'],
      rows: ['pipe pipe', 'tank pipe', 'table chair', 'pallet crates:timber'],
      locker: 'works',
    },
    lab: {
      walls: ['machinery:lab pipe', 'locker:works tank', 'desk:lab chair', 'pipe lamp'],
      rows: ['tank pipe', 'pipe pipe', 'table chair', 'toolbox:lab table'],
      locker: 'lab',
    },
    boat: {
      walls: ['net:boat barrel', 'crates:timber pallet', 'toolbox:boat table', 'anchor wheel'],
      rows: ['barrel barrel', 'pallet pallet', 'chair table', 'dinghy:boat anchor'],
      locker: 'boat',
    },
    shed: {
      walls: ['crates:timber pallet', 'shelf:works pipe', 'bin:dump tyre', 'table'],
      rows: ['pallet pallet', 'shelf:works pallet', 'barrel barrel', 'table chair'],
      locker: 'works',
    },
    store: {
      walls: ['fridge:food barrel', 'crates:food pallet', 'desk:house chair', 'shelf:food'],
      rows: ['barrel barrel', 'pallet pallet', 'table chair', 'shelf:house shelf:food'],
      locker: 'food',
    },
  };
  const actions = { bed: 'bed', stove: 'fire', bench: 'bench' };

  // At Home Quay keep the loft's bunk, the cottage breakfast and luggage,
  // and the loose file and handle where the first walk leads the player.
  const quay = {
    8: ['net:boat pallet', 'dinghy:boat', 'crates:timber', 'bed pallet'],
    9: ['cupboard:house table', 'fridge:food', 'suitcase:house', 'sofa chair'],
    10: ['fridge:food barrel', 'cupboard:house', 'crates:food', 'table chair'],
    11: ['crates:timber pallet', 'shelf:works', 'bin:dump tyre', 'stove'],
  };

  function furnish({ lot, key, put, ground, trim, seed, tier, notebook, bonus, island }) {
    const { X, Y, width, height, kind, phase } = lot;
    const { id, W } = Coast;
    const cx = X + Math.floor(width / 2),
      cy = Y + Math.floor(height / 2);
    const centre = id(cx, cy);
    const remote = key >= 200;
    const plan = plans[kind];
    const rnd = Coast.rand(Coast.hash(seed ^ Math.imul(2197, key + 1)));
    const fixed = quay[key];
    const walls = [...(fixed || plan.walls)];
    const hasBook = Number.isInteger(notebook) && notebook >= 0;
    let mark;

    // A workshop can do duty as a dormitory. The rear machinery stays in
    // place, the public end takes a bunk, a relief box and a runner of rugs.
    if (!fixed) {
      if (key === 20) walls[2] = 'toolbox:works table';
      if (key === 96) walls[2] = 'desk:lab chair lamp';
      if (phase === 'refuge') walls[3] = 'bed chest:house';
      else if (phase === 'working') {
        if (kind === 'inn') walls[0] = 'fridge:food stove';
        else if (kind === 'store') walls[3] = 'shelf:food barrel';
        else walls[3] = 'bench chair';
      } else if (island) walls[3] = 'suitcase:boat wheel';
    }
    // Each outpost has a strongbox on the inside corner of the crossing.
    // Keep the seed-specific supplies together even after changing the room.
    if (remote) {
      put(centre + 1 - W, 'locker', { pool: plan.locker, bonus, lock: (key - 200) % 3 !== 0 });
      bonus = '';
    }
    let lockPending = !remote && !fixed && phase !== 'working' && rnd() < 0.15 + tier * 0.055;
    function fixture(p, spec, bay) {
      const [k, pool] = spec.split(':');
      if (k === 'sign') {
        mark = p;
        put(p, k, { action: 'log', s: notebook });
      } else if (pool) {
        const f = { pool };
        if (bonus) {
          f.bonus = bonus;
          bonus = '';
        }
        if (key === 9 && k === 'cupboard') f.bonus = 'pan oats milk';
        // A change of clothes travels in the luggage. Keep the starter set
        // together and use an independent roll for other households and inns.
        if (k === 'suitcase' && pool === 'house') {
          const garment = Coast.hash(seed ^ key ^ 0x914e) % 2 ? 'cardigan' : 'socks';
          f.bonus = key === 9 ? 'linen shard cardigan socks' : garment;
        }
        if (key === 11 && k === 'shelf') f.bonus = 'file handle';
        if (phase === 'refuge' && k === 'chest') f.bonus = 'bandage water tea';
        if (lockPending && bay === 1) {
          f.lock = true;
          lockPending = false;
        }
        put(p, k, f);
      } else put(p, k, actions[k] ? { action: actions[k] } : { decor: true });
    }

    // Face the entrance. A four-door outpost has no street frontage, so
    // either end may have served as the loading door.
    const north = !fixed && (remote ? rnd() < 0.5 : ground[id(cx, Y)] !== 'h');
    const west = !fixed && (remote ? rnd() < 0.5 : ground[id(X, cy)] !== 'h');
    // Leave both the relief chest and its bunk in even the smallest refuge.
    const bookBay = phase === 'refuge' || ['clinic', 'lab', 'store'].includes(kind) ? 2 : 3;
    for (let bay = 0; bay < 4; bay++) {
      const left = (bay % 2 === 0) !== west;
      const top = (bay === 0 || bay === 1) !== north;
      const x = left ? X + 1 : X + width - 2,
        y = top ? Y + 1 : Y + height - 2;
      const w = Math.abs(x - cx),
        h = Math.abs(y - cy);
      const at = (i, j) => id(x + (left ? i : -i), y + (top ? j : -j));

      // A straight run against one wall leaves every fitting an approach
      // from the open cross aisle, even in the shallowest two-tile bay.
      const run = walls[bay].split(' ');
      if (hasBook && bay === bookBay) run.splice(1, 0, 'sign');
      const vertical = !fixed && !remote && h >= 2 && rnd() < 0.4;
      const span = vertical ? h : w;
      const start = fixed ? 0 : Math.floor(rnd() * (Math.max(0, span - run.length) + 1));
      const tile = (i, j) => (vertical ? at(j, start + i) : at(start + i, j));
      for (let i = 0; i < Math.min(run.length, span); i++) fixture(tile(i, 0), run[i], bay);

      // Furnish the larger bays in rows with a full walking lane between
      // them. Leave a further clear column beside the outpost strongbox.
      if (remote && h >= 3 && w >= 6) {
        const row = plan.rows[bay].split(' ');
        const margin = !left && top ? 2 : 1;
        const offset = 1 + Math.floor(rnd() * (w - margin - row.length));
        for (let i = 0; i < row.length; i++) fixture(at(offset + i, 2), row[i], bay);
      }
      // A raised sleeping platform laid over the old yard, or a washable
      // concrete apron under kitchen units, survives removal of the fittings.
      if ((phase === 'refuge' && bay === 3) || (bay === 0 && ['house', 'inn', 'store'].includes(kind))) {
        for (let i = 0; i < w; i++)
          for (let j = 0; j < h; j++) {
            const p = at(i, j);
            if ('fcbd'.includes(ground[p])) ground[p] = bay === 3 ? 'f' : 'c';
          }
      }
      const depth = vertical ? w : h;
      if (depth > 1) {
        if (phase === 'refuge' && bay === 3) {
          trim[tile(0, 1)] = 'rug';
          trim[tile(1, 1)] = 'rug';
        } else if (['house', 'inn'].includes(kind) && bay === 2) trim[tile(0, 1)] = 'rug';
        else if (['boat', 'works', 'shed'].includes(kind) && bay === 0) trim[tile(0, 1)] = 'plank';
      }
    }
    return mark;
  }
  return { furnish };
})();
