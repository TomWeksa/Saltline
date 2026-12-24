// Each plan has four bays, read across the north side then across the south.
// Runs start at the outside wall and face the centre aisle. Wider bays have
// room for a third run between them. A dot stretches a gap to fill the span.
const Blueprints = (() => {
  const rows = (floor, wall, front, middle) => ({ floor, wall, front, middle });
  const columns = (...args) => ({ ...rows(...args), vertical: true });
  // A stocked fixture names its search pool and, optionally, a guaranteed
  // find. Slashes separate alternatives. Lockers keep the district reserve.
  const plans = {
    diner: [
      rows('c', 'fridge:food:milk stove . cupboard:food:tea', 'table service table'),
      rows('c', 'shelf:food:oats barrel . stove', 'table table table'),
      rows('f', 'sofa table chair', 'chair table chair', 'chair table chair'),
      rows('f', 'chair table sofa', 'chair table chair', 'chair table chair'),
    ],
    net: [
      columns('c', 'terminal . terminal', 'chair . chair', 'terminal . terminal'),
      columns('c', 'terminal . terminal', 'chair . chair', 'terminal . terminal'),
      rows('f', 'lamp desk:lab:cell . shelf:house', 'table service terminal'),
      rows('c', 'toolbox:lab:wire/cable . lamp', 'terminal chair terminal chair'),
    ],
    mill: [
      rows('c', 'logs logs . logs logs', 'post plank plank post', 'logs logs logs'),
      rows('c', 'bench . toolbox:works:saw/file', 'wheel plank plank wheel'),
      columns('c', 'crates:timber:plank pallet', 'logs . logs', 'pallet . pallet'),
      rows('f', 'desk:house . shelf:timber:nails', 'table service table'),
    ],
    rescue: [
      rows('f', 'bed rug bed', 'medkit:clinic:bandage table bed'),
      rows('f', 'locker:works:flare . lamp', 'desk:house service terminal'),
      rows('c', 'bath toilet . bench', 'post plank plank post'),
      rows('f', 'chest:food:biscuit/tins . stove', 'chair table chair'),
    ],
    supermarket: [
      columns('c', 'fridge:food shelf', 'shelf shelf:food:beans', 'shelf shelf shelf'),
      columns('c', 'fridge:food:milk/oats shelf', 'shelf shelf:house', 'shelf shelf shelf'),
      rows('f', 'crates:food pallet barrel', 'chair desk table'),
      rows('c', 'bin:dump . pallet', 'chair desk table'),
    ],
    hospital: [
      columns('f', 'bed rug bed', 'table medkit:clinic:bandage', 'bed table bed'),
      columns('f', 'bed rug bed', 'table medkit:clinic:spirit/pills', 'bed table bed'),
      rows('c', 'bath toilet . cupboard:clinic', 'table desk:house chair'),
      rows('c', 'locker:clinic:firstaid . lamp', 'chair chair . chair', 'chair chair chair'),
    ],
    rail: [
      rows('c', 'lamp . crates:timber', 'post plank plank post', 'pallet pallet barrel'),
      rows('c', 'toolbox:works:chain/bearings . lamp', 'post plank plank post', 'barrel pallet pallet'),
      rows('f', 'suitcase:house . suitcase', 'chair chair chair', 'chair chair chair'),
      rows('f', 'cupboard:house . chair', 'table desk table', 'rug rug'),
    ],
    pump: [
      columns('c', 'tank pipe tank', 'pipe pump pipe', 'pipe pipe'),
      columns('c', 'tank pipe tank', 'pipe machinery:works pipe', 'pipe pipe'),
      rows('c', 'barrel barrel . drum:works:filter', 'pipe pipe plank'),
      rows('f', 'toolbox:works:rubber/tape table chair', 'fence fence post'),
    ],
    grain: [
      rows('f', 'barrel barrel barrel barrel', 'crates:food:wheat pallet', 'barrel barrel barrel'),
      rows('f', 'barrel barrel barrel barrel', 'crates:food:oats/seeds pallet', 'barrel barrel barrel'),
      columns('c', 'tank pipe', 'machinery:works wheel'),
      rows('c', 'pallet . pallet', 'table chair desk:house'),
    ],
    farm: [
      rows('f', 'cupboard:food:seeds stove barrel', 'chair table chair'),
      rows('f', 'bed . suitcase:house', 'rug rug'),
      columns('c', 'barrel pallet', 'fence post', 'barrel barrel'),
      rows('c', 'toolbox:works:cord/handle . wheel', 'fence fence post', 'pallet plank'),
    ],
    power: [
      rows('c', 'tank pipe machinery:works', 'pipe pipe . pipe', 'pipe tank pipe'),
      rows('c', 'tank pipe machinery:works:fuse', 'pipe pipe . pipe', 'pipe tank pipe'),
      columns('c', 'drum:works barrel', 'tank j pipe', 'pipe pipe'),
      rows('f', 'locker:lab:coil/cable . lamp', 'desk table chair'),
    ],
    array: [
      columns('c', 'post pipe post', 'pipe lamp', 'post pipe post'),
      columns('c', 'post pipe post', 'pipe machinery:lab:wire', 'post pipe post'),
      rows('f', 'shelf:works . chair', 'desk:lab:cell/fuse table', 'table chair'),
      rows('f', 'toolbox:works . lamp', 'desk table chair', 'table chair'),
    ],
    lab: [
      rows('c', 'tank pipe tank', 'table table t', 'pipe pipe'),
      rows('c', 'cupboard:clinic:filter . pipe', 'table table medkit:clinic'),
      columns('c', 'pipe tank', 'table chair', 'table table'),
      rows('f', 'locker:lab:circuit . lamp', 'desk:lab:glass/cell chair'),
    ],
    depot: [
      columns('c', 'pallet crates:timber:plank', 'pallet pallet pallet', 'pallet barrel'),
      columns('c', 'pallet crates:works:oil/nails', 'pallet pallet pallet', 'pallet barrel'),
      rows('f', 'desk:house chair', 'post fence fence'),
      rows('c', 'bin:dump . tyre', 'barrel skid skid'),
    ],
    hangar: [
      rows('c', 'tyre tyre . drum:works:oil', 'skid skid'),
      rows('c', 'toolbox:works:sheet/belt . bench', 'skid skid'),
      columns('c', 'tank pipe', 'wheel plank'),
      columns('f', 'crates:timber pallet', 'chair desk:lab', 'table lamp'),
    ],
    barracks: [
      columns('f', 'bed . bed', 'bed . bed', 'bed . bed'),
      columns('f', 'bed . bed', 'bed . bed', 'bed . bed'),
      rows('c', 'bath toilet . medkit:clinic', 'barrel bench'),
      rows('c', 'locker:works:flare . chest:food:biscuit/tins', 'chair desk:house chair'),
    ],
    refuge: [
      rows('f', 'bed rug bed', 'chest:food:water table chair', 'rug rug'),
      rows('f', 'bed rug bed', 'medkit:clinic:bandage table chair', 'rug rug'),
      columns('c', 'stove barrel', 'table cupboard:food:beans/oats'),
      rows('f', 'sofa table . lamp', 'rug rug'),
    ],
    garage: [
      columns('c', 'tyre tyre tyre', 'car:car:rubber', 'skid skid'),
      columns('c', 'drum:works:oil . tyre', 'car:car', 'skid skid'),
      rows('c', 'bench . toolbox:works:spanner/file', 'tyre j tyre'),
      rows('f', 'chair desk . barrel', 'table chair'),
    ],
    canteen: [
      rows('c', 'fridge:food . stove', 'table table barrel'),
      rows('c', 'cupboard:food:pan . barrel', 'table table crates:food:oats/beans'),
      rows('f', 'chair table chair', 'chair table chair', 'chair table chair'),
      rows('f', 'chair table chair', 'chair table chair', 'chair table chair'),
    ],
    office: [
      columns('f', 'shelf:house . shelf', 'chair desk:house:manual', 'chair desk'),
      columns('f', 'shelf . shelf', 'chair desk:lab:cell/glass', 'chair desk'),
      rows('f', 'sofa table . lamp', 'rug rug rug'),
      rows('c', 'cupboard:house . chair', 'table desk table'),
    ],
    glasshouse: [
      columns('f', 'barrel bush', 'post plank post', 'fence fence'),
      columns('f', 'barrel bush', 'post plank post', 'fence fence'),
      columns('c', 'pipe tank', 'table crates:food:seeds', 'barrel barrel'),
      rows('c', 'toolbox:works:sheet/glass . pipe', 'table cupboard:nature'),
    ],
    vault: [
      rows('c', 'locker:works:ingot/bearings . lamp', 'post fence fence', 'skid skid'),
      rows('c', 'chest:works . pipe', 'post fence fence', 'barrel pallet'),
      rows('f', 'chair desk:house . lamp', 'fence post'),
      columns('c', 'toolbox:works barrel', 'post fence', 'pallet pallet'),
    ],
    workshop: [
      rows('c', 'bench . toolbox:works:file/handle', 'table chair'),
      columns('c', 'pipe tank', 'machinery:works pipe'),
      rows('f', 'crates:timber:nails . pallet', 'plank plank wheel'),
      rows('c', 'drum:works barrel', 'tyre . tyre', 'pallet pallet'),
    ],
    stores: [
      rows('f', 'shelf:house:cloth/cord shelf shelf', 'shelf shelf', 'shelf shelf'),
      rows('f', 'shelf:food:tins shelf shelf', 'shelf shelf', 'shelf shelf'),
      columns('c', 'crates:timber pallet', 'barrel barrel'),
      columns('c', 'bin:dump pallet', 'skid skid'),
    ],
    ward: [
      rows('f', 'bed table bed', 'rug rug', 'bed table bed'),
      rows('c', 'bath toilet', 'medkit:clinic:bandage . table'),
      rows('f', 'bed table bed', 'rug rug', 'bed table bed'),
      rows('c', 'cupboard:clinic:linen/spirit . lamp', 'chair desk:house'),
    ],
    dorm: [
      columns('f', 'bed suitcase:house:socks/wool', 'bed rug', 'bed rug'),
      columns('f', 'bed suitcase:house:linen', 'bed rug', 'bed rug'),
      columns('c', 'toilet bath', 'table chair'),
      rows('f', 'sofa . cupboard:food', 'rug table chair'),
    ],
  };

  // Only the principal buildings at St Aldwyn's and Trent have staff.
  // Retain the original wall of locked cabinets behind each counter.
  const reception = {
    hospital: { front: 'desk service table', middle: 'chair chair . chair chair' },
    power: { front: 'terminal service terminal', middle: 'chair desk chair' },
  };
  const actions = { bed: 'bed', stove: 'fire', bench: 'bench', pump: 'pump', bush: 'bush' };
  function furnish({ lot, key, put, ground, trim, seed }) {
    const { X, Y, width, height, plan } = lot;
    const rnd = Coast.rand(Coast.hash(seed ^ Math.imul(7919, key + 1)));
    const flip = rnd() < 0.5;
    const w = (width - 3) / 2,
      h = (height - 3) / 2;
    let counter;

    function place(p, spec) {
      if (spec === 'service') {
        counter = p;
        put(p, 'service', { action: 'service', place: lot.service });
      } else if (spec === 'j' || spec === 't') ground[p] = spec;
      else if (spec === 'rug' || spec === 'plank' || spec === 'skid')
        trim[p] = spec === 'skid' ? 'pallet' : spec;
      else {
        const [k, pool, bonus] = spec.split(':');
        if (pool) {
          const f = { pool };
          if (bonus) {
            const options = bonus.split('/');
            f.bonus = options[Math.floor(rnd() * options.length)];
          }
          if (k === 'locker') f.lock = true;
          put(p, k, f);
        } else if (actions[k]) put(p, k, { action: actions[k] });
        else if (Stock.cabinets.includes(k)) put(p, k, { action: 'store', items: [] });
        else put(p, k, { decor: true });
      }
    }

    plans[plan].forEach(({ floor, vertical, wall, front, middle }, bay) => {
      if (bay === 3 && reception[lot.service]) ({ front, middle } = reception[lot.service]);
      const left = (bay % 2 === 0) !== flip,
        top = bay < 2;
      const at = (i, j) => Coast.id(X + (left ? 1 + i : width - 2 - i), Y + (top ? 1 + j : height - 2 - j));
      for (let i = 0; i < w; i++)
        for (let j = 0; j < h; j++) {
          const p = at(i, j);
          ground[p] = floor;
          if (plan === 'diner' && !top) trim[p] = 'checkers';
        }

      // Each run has a clear parallel lane opening onto the cross. Even
      // in an 11 by 9 building the bays are four tiles wide by three deep.
      const span = vertical ? h : w,
        depth = vertical ? w : h;
      function run(line, offset) {
        const specs = line.split(' ');
        const space = span - specs.length;
        let i = specs.includes('.') ? 0 : Math.floor(space / 2);
        for (const spec of specs) {
          if (spec === '.') i += space + 1;
          else {
            place(vertical ? at(offset, i) : at(i, offset), spec);
            i++;
          }
        }
      }
      run(wall, 0);
      run(front, depth - 1);
      if (middle && depth >= 5) run(middle, Math.floor((depth - 1) / 2));
    });
    return counter;
  }
  return { furnish };
})();
