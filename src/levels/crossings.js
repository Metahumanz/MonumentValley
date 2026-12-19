// Counterweighted pulls share the game's drag projection, detents and cancel path.
import { Elevator } from '../mechanisms.js';
import { girder, gearRing, archNiche } from '../core/props.js';
import { facet } from '../core/materials.js';
import { sound } from '../audio.js';

const V = THREE.Vector3;
const glow = color => new THREE.MeshBasicMaterial({ color });
function part(parent, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function pull(b, act, id, [x,y,z], { travel = 0.92, pose, arrive, repeat = false }) {
  const parent = act ? b.acts.get(act).group : b.group;
  const lever = new Elevator({
    builder: b, id, act, position: new V(x,y,z), positions: [y,y-travel],
    handleOffset: { x: 0, y: 0, z: 0 }, noRiderMove: true
  }).attach(parent);
  lever.locked = true;
  lever.handle.userData.pullGrip = true;
  const brass = b.get('gold').material;
  const rail = part(parent, new THREE.CylinderGeometry(.028,.028,travel+.44,8),
    brass, x, y-travel/2-.06, z-.09);
  for (const sign of [-1,1]) {
    part(rail, new THREE.CylinderGeometry(.11,.11,.07,8), brass, 0,sign*(travel/2+.22),0);
  }
  let last = 0;
  lever.onChange = () => {
    const amount = THREE.MathUtils.clamp((y-lever.group.position.y)/travel,0,1);
    pose?.(amount);
    if (lever.inTransit || lever.index === last) return;
    last = lever.index;
    if (!repeat) lever.locked = true;
    arrive(last);
  };
  return lever;
}

export function bell(b, act, position, call, id = 'crow_bell') {
  const parent = act ? b.acts.get(act).group : b.group;
  const [x,y,z] = position;
  const brass = b.get('gold').material;
  const bell = part(parent, new THREE.CylinderGeometry(.105,.25,.32,12), brass,x,y+.43,z);
  part(bell,new THREE.CylinderGeometry(.26,.27,.055,12),brass,0,-.16,0);
  part(bell,new THREE.SphereGeometry(.078,8,6),brass,0,-.235,0);
  const lever = pull(b, act, id, position, {
    repeat: true,
    pose: t => { bell.rotation.z = .54 * Math.sin(Math.PI * t); },
    arrive: stop => {
      // Only the downstroke rings. The rope returns even if the bird cannot cross.
      if (stop === 0) return;
      sound.playBell();
      lever.step(-1);
      call();
    }
  });
  b.pickers.push({ object: bell, kind: 'handle', ref: bell, mechanism: lever, act });
  return lever;
}

// A counterweight carries masonry rather than a separate player-operated lift.
// Keep its landing unavailable through the entire stroke, including a cancelled drag.
export function risingWalk(b, act, name, palette, cells, color = 0xffcf70) {
  const drop = 1.5;
  const parent = new THREE.Group();
  (act ? b.acts.get(act).group : b.group).add(parent);
  const deck = b.terrain({ name, palette, act, parent, grounded:false,
    support: cells.length > 1 && cells[0][0] === cells[1][0] ? 'z' : 'x' });
  const ids = cells.map(([x,y,z], i) => {
    const id = deck.cell(x,y,z,{id: name + '_' + i});
    const mark = part(parent,new THREE.RingGeometry(.16,.21,4).rotateX(-Math.PI/2),
      glow(color),x,y+.016,z);
    mark.rotation.y = Math.PI/4;
    b.graph.block(id);
    return id;
  });
  parent.position.y = -drop;
  let up = false;
  const move = (amount, settled) => {
    parent.position.y = drop * (THREE.MathUtils.clamp(amount,0,1)-1);
    const docked = settled && amount > .99999;
    if (up === docked) return;
    up = docked;
    for (const id of ids) {
      if (up) b.graph.unblock(id);
      else b.graph.block(id);
    }
    if (up) deck.syncNodes();
  };
  return { ids, move };
}

// A flush inlaid landing lifts free of its socket during the act change.
export function passageDeck(parent, mode, palette, x, y, z) {
  const raft = mode === 'raft';
  const orbit = mode === 'orbit';
  const deck = girder({ pal: palette, thickness: raft ? .18 : .48, w:.94, d:.94, inlay:false });
  deck.name = mode;
  deck.position.set(x, y+.022, z);
  parent.add(deck);
  const trim = glow(0xffda78);
  part(deck, new THREE.RingGeometry(.21,.29, orbit ? 32 : 4).rotateX(-Math.PI/2), trim, 0,.012,0);
  if (orbit) {
    part(deck, new THREE.CylinderGeometry(.56,.44,.16,8), palette.material, 0, -.54, 0);
    const outerGear = gearRing({ radius:.62, teeth:12, color:0xffcc72 });
    outerGear.position.y = -.24;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(.34,.40,24).rotateX(-Math.PI/2),
      trim
    );
    innerRing.position.y = -.36;
    deck.add(outerGear, innerRing);
  } else if (raft) {
    for (const side of [-1, 1]) {
      part(deck, new THREE.BoxGeometry(.06,.055,.92), trim, .41*side,.012,0);
      part(deck, new THREE.CylinderGeometry(.105,.105,1.02,8).rotateX(Math.PI/2),
        palette.material, .33*side, -.20, 0);
      part(deck, new THREE.ConeGeometry(.105,.20,8).rotateX(-Math.PI/2), trim, .33*side, -.20, -.60);
      part(deck, new THREE.ConeGeometry(.105,.20,8).rotateX(Math.PI/2), trim, .33*side, -.20, .60);
    }
    part(deck, new THREE.BoxGeometry(.62,.08,.76), palette.material, 0, -.26, 0);
  } else {
    // 'lift': stepped stone temple plinth beneath deck + subtle corner trim collars
    part(deck, new THREE.BoxGeometry(1.04,.16,1.04), palette.material, 0, -.54, 0);
    part(deck, new THREE.BoxGeometry(.78,.22,.78), palette.material, 0, -.72, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        part(deck, new THREE.BoxGeometry(.09,.07,.09), trim, sx*.42, .018, sz*.42);
      }
    }
    for (const side of [-1, 1]) {
      part(deck, new THREE.BoxGeometry(.06,.055,.88), trim, .41*side,.012,0);
    }
  }
  return deck;
}

/** Populate a FoldingWing panel with tiles along +Y and carved stone/brass edge cornice. */
export function buildWingStructure(wing, {
  length = 3,
  prefix = 'wing',
  tilePal,
  trimPal,
  faceNormal = null
} = {}) {
  const n = faceNormal || (wing.axis === 'z' ? new V(1, 0, 0) : new V(0, 0, 1));
  const ids = [];
  for (let k = 0; k < length; k++) {
    const id = `${prefix}_${k + 1}`;
    wing.addTile(0, 0.5 + k, 0, id, tilePal, {
      normal: n,
      thickness: 0.34,
      w: 0.88,
      d: 0.88
    });
    ids.push(id);
  }
  const brass = trimPal ? trimPal.material : glow(0xffda78);
  const backOffset = n.clone().multiplyScalar(-0.17);
  for (const side of [-0.43, 0.43]) {
    const rail = new THREE.Mesh(
      wing.axis === 'z' ? new THREE.BoxGeometry(0.08, length, 0.06) : new THREE.BoxGeometry(0.06, length, 0.08),
      brass
    );
    if (wing.axis === 'z') {
      rail.position.set(backOffset.x, length * 0.5, side);
    } else {
      rail.position.set(side, length * 0.5, backOffset.z);
    }
    wing.leaf.add(rail);
  }
  const crest = new THREE.Mesh(
    wing.axis === 'z' ? new THREE.BoxGeometry(0.36, 0.10, 0.92) : new THREE.BoxGeometry(0.92, 0.10, 0.36),
    brass
  );
  crest.position.set(backOffset.x, length + 0.05, backOffset.z);
  wing.leaf.add(crest);
  return ids;
}

/**
 * Build a 3-wide x 3-tall sculpted architectural palace wall facade inside `wing.leaf`
 * with Moorish exterior arch niches, corner pilasters, top cornice, flanking courtyard
 * balustrades, clean stone terrace paving (when open), and optional upper parapet
 * walkway (when closed).
 */
export function buildPalaceWallWing(wing, {
  height = 3,
  width = 3,
  wallPal,
  trimPal,
  floorPal,
  roofPal,
  floorPrefix = 'fw',
  roofPrefix = null
} = {}) {
  const leaf = wing.leaf;
  const trimMat = trimPal ? trimPal.material : wallPal.material;
  const floorMat = (floorPal || wallPal).material;
  const roofMat = (roofPal || floorPal || wallPal).material;
  const floorIds = [];
  const roofIds = [];
  const zAxis = wing.axis === 'z';
  const offsets = Array.from({ length: width }, (_, i) => i - (width - 1) / 2);

  if (zAxis) {
    const dir = wing.openAngle < 0 ? -1 : 1;
    // Wall extends [0.06, 0.94]*(-dir) in X, [0.03, height - 0.03] in Y, [-width/2 + 0.03, width/2 - 0.03] in Z
    const slab = new THREE.Mesh(facet(new THREE.BoxGeometry(0.88, height - 0.06, width - 0.06)), wallPal.material);
    slab.position.set(-0.50 * dir, height * 0.5, 0);
    leaf.add(slab);

    const cornice = new THREE.Mesh(facet(new THREE.BoxGeometry(0.92, 0.12, width + 0.02)), trimMat);
    cornice.position.set(-0.50 * dir, height - 0.08, 0);
    leaf.add(cornice);

    const dado = new THREE.Mesh(facet(new THREE.BoxGeometry(0.91, 0.14, width - 0.02)), trimMat);
    dado.position.set(-0.50 * dir, 0.12, 0);
    leaf.add(dado);

    // Exterior Moorish blind arches on outer face; flanking courtyard balustrades on inner face
    for (const s of offsets) {
      const niche = archNiche({ width: 0.54, height: Math.min(1.55, height * 0.55), pal: wallPal, face: dir > 0 ? 'x-' : 'x+' });
      niche.position.set(-0.945 * dir, 0.42, s);
      leaf.add(niche);
    }
    for (const sideZ of [-(width / 2 - 0.10), +(width / 2 - 0.10)]) {
      const bal = new THREE.Mesh(facet(new THREE.BoxGeometry(0.14, height - 0.10, 0.14)), trimMat);
      bal.position.set(0.01 * dir, height * 0.5, sideZ);
      leaf.add(bal);
    }

    // Inner stone terrace paving + center walkable runway tiles
    for (let k = 0; k < height; k++) {
      const yPos = 0.5 + k;
      for (const zPos of offsets) {
        const paver = new THREE.Mesh(facet(new THREE.BoxGeometry(0.03, 0.86, 0.86)), zPos === 0 ? roofMat : floorMat);
        paver.position.set(-0.045 * dir, yPos, zPos);
        leaf.add(paver);
      }
      const fid = `${floorPrefix}_${k + 1}`;
      wing.addTile(0, yPos, 0, fid, floorPal || wallPal, {
        normal: new V(dir, 0, 0),
        hitboxOnly: true,
        w: 0.84,
        d: 0.84,
        activeWhen: 'open'
      });
      floorIds.push(fid);
    }

    // Optional upper roof parapet walkway active ONLY while wall stands upright (`closed`)
    if (roofPrefix) {
      for (let idx = 0; idx < offsets.length; idx++) {
        const zPos = offsets[idx];
        const rPaver = new THREE.Mesh(facet(new THREE.BoxGeometry(0.76, 0.03, 0.86)), roofMat);
        rPaver.position.set(-0.50 * dir, height - 0.01, zPos);
        leaf.add(rPaver);
        const rid = `${roofPrefix}_${idx + 1}`;
        wing.addTile(-0.50 * dir, height, zPos, rid, roofPal || floorPal || wallPal, {
          normal: new V(0, 1, 0),
          hitboxOnly: true,
          w: 0.56,
          d: 0.78,
          hitDrop: 0.12,
          activeWhen: 'closed'
        });
        roofIds.push(rid);
      }
    }
  } else {
    // axis === 'x': Wall extends [0.03, height - 0.03] in Y, [-0.94, -0.06] in Z
    const slab = new THREE.Mesh(facet(new THREE.BoxGeometry(width - 0.06, height - 0.06, 0.88)), wallPal.material);
    slab.position.set(0, height * 0.5, -0.50);
    leaf.add(slab);

    const cornice = new THREE.Mesh(facet(new THREE.BoxGeometry(width + 0.02, 0.12, 0.92)), trimMat);
    cornice.position.set(0, height - 0.08, -0.50);
    leaf.add(cornice);

    const dado = new THREE.Mesh(facet(new THREE.BoxGeometry(width - 0.02, 0.14, 0.91)), trimMat);
    dado.position.set(0, 0.12, -0.50);
    leaf.add(dado);

    for (const s of offsets) {
      const niche = archNiche({ width: 0.54, height: Math.min(1.55, height * 0.55), pal: wallPal, face: 'z-' });
      niche.position.set(s, 0.42, -0.945);
      leaf.add(niche);
    }
    for (const sideX of [-(width / 2 - 0.10), +(width / 2 - 0.10)]) {
      const bal = new THREE.Mesh(facet(new THREE.BoxGeometry(0.14, height - 0.10, 0.14)), trimMat);
      bal.position.set(sideX, height * 0.5, 0.01);
      leaf.add(bal);
    }

    for (let k = 0; k < height; k++) {
      const yPos = 0.5 + k;
      for (const xPos of offsets) {
        const paver = new THREE.Mesh(facet(new THREE.BoxGeometry(0.86, 0.86, 0.03)), xPos === 0 ? roofMat : floorMat);
        paver.position.set(xPos, yPos, -0.045);
        leaf.add(paver);
      }
      const fid = `${floorPrefix}_${k + 1}`;
      wing.addTile(0, yPos, 0, fid, floorPal || wallPal, {
        normal: new V(0, 0, 1),
        hitboxOnly: true,
        w: 0.84,
        d: 0.84,
        activeWhen: 'open'
      });
      floorIds.push(fid);
    }

    if (roofPrefix) {
      for (let idx = 0; idx < offsets.length; idx++) {
        const xPos = offsets[idx];
        const rPaver = new THREE.Mesh(facet(new THREE.BoxGeometry(0.86, 0.03, 0.76)), roofMat);
        rPaver.position.set(xPos, height - 0.01, -0.50);
        leaf.add(rPaver);
        const rid = `${roofPrefix}_${idx + 1}`;
        wing.addTile(xPos, height, -0.50, rid, roofPal || floorPal || wallPal, {
          normal: new V(0, 1, 0),
          hitboxOnly: true,
          w: 0.78,
          d: 0.56,
          hitDrop: 0.12,
          activeWhen: 'closed'
        });
        roofIds.push(rid);
      }
    }
  }
  return { floorIds, roofIds };
}
