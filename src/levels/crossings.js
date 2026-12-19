// Counterweighted pulls share the game's drag projection, detents and cancel path.
import { Elevator } from '../mechanisms.js';
import { girder, gearRing, archNiche } from '../core/props.js';
import { facet } from '../core/materials.js';

const V = THREE.Vector3;
const glow = color => new THREE.MeshBasicMaterial({ color });
function part(parent, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function pull(b, act, id, [x,y,z], { travel = 0.92, pose, arrive, repeat = false, gripDepth = 0 }) {
  const parent = act ? b.acts.get(act).group : b.group;
  const lever = new Elevator({
    builder: b, id, act, position: new V(x,y,z), positions: [y,y-travel],
    handleOffset: { x: 0, y: 0, z: gripDepth, fixed:true }, noRiderMove: true
  }).attach(parent);
  lever.locked = true;
  lever.handle.userData.pullGrip = true;
  const brass = b.get('gold').material;
  if (gripDepth) {
    // A raised yoke keeps the descending grip outside the guide sleeve.
    part(lever.group,new THREE.BoxGeometry(.11,.085,gripDepth+.15),brass,0,.085,(gripDepth-.09)/2);
    part(lever.group,new THREE.BoxGeometry(.11,.21,.11),brass,0,0,gripDepth);
  }
  const rail = part(parent, new THREE.CylinderGeometry(.028,.028,travel+.44,8),
    brass, x, y-travel/2-.06, z-.09);
  for (const sign of [-1,1]) {
    part(rail, new THREE.CylinderGeometry(.11,.11,.07,8), brass, 0,sign*(travel/2+.22),0);
  }
  lever.rail = rail;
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

// A fixed fork clears the sides of a reversible span and stays below
// the radius swept by both paved faces.
export function bridgeFork(parent, arm, stone, trim) {
  const fork = new THREE.Group();
  fork.position.copy(arm.group.position);
  if (arm.axis === 'x') fork.rotation.y = Math.PI/2;
  parent.add(fork);
  part(fork, new THREE.BoxGeometry(.58,.15,1.27), stone.material, 0,-1.645,0);
  for (const side of [-1,1]) {
    part(fork, new THREE.BoxGeometry(.27,1.59,.14), stone.material, 0,-.78,side*.53);
    part(fork, new THREE.BoxGeometry(.1,1.35,.15), trim.material, 0,-.83,side*.53);
  }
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
  return { ids, move, group:parent };
}

// Append a follower without replacing another load or clutch on this axis.
export function followDrive(drive, tiles, update) {
  const supports = drive.supportsTile;
  const prior = drive.onChange;
  drive.supportsTile = id => tiles.includes(id) || !!supports?.(id);
  drive.onChange = self => { prior?.(self); update(); };
  update();
}

// A reversible landing driven by a remote axle. Follow the physical angle,
// including during a drag or a rollback. Only the upper detent is a path.
export function drivenStep(b, drive, id, [x,y,z], palette, height, fraction) {
  const act = drive.act;
  const parent = new THREE.Group();
  b.acts.get(act).group.add(parent);
  const deck = b.terrain({name:id, act, parent, palette, grounded:false});
  deck.cell(x,y,z,{id});
  followDrive(drive,[id],()=>{
    const t = THREE.MathUtils.clamp(fraction(),0,1);
    parent.position.y = (t-1)*height;
    const docked = !drive.inTransit && t > .99999;
    if (!docked && !b.graph.blocked.has(id)) b.graph.block(id);
    if (!drive.inTransit) {
      deck.syncNodes();
      if (docked && b.graph.blocked.has(id)) b.graph.unblock(id);
    }
  });
  return parent;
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
  if (!raft) part(deck, new THREE.RingGeometry(.21,.29, orbit ? 32 : 4).rotateX(-Math.PI/2), trim, 0,.012,0);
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
    // The deck stays within the launch cradle. The two float arms extend
    // only once clear of the lock, then retract before entering the berth.
    const wood = glow(0xe2bc88);
    for (let i=-2;i<=2;i++) part(deck, new THREE.BoxGeometry(.144,.02,.87), wood, i*.16,.002,0);
    const outriggers = [];
    for (const side of [-1, 1]) {
      part(deck, new THREE.BoxGeometry(.06,.055,.92), trim, .41*side,.012,0);
      const float = new THREE.Group();
      deck.add(float);
      for (const z of [-.29,.29]) {
        part(float, new THREE.BoxGeometry(.36,.052,.07), palette.material, -side*.17,-.10,z);
      }
      part(float, new THREE.CylinderGeometry(.105,.105,.78,8).rotateX(Math.PI/2),
        palette.material, 0, -.17, 0);
      for (const end of [-1,1]) {
        part(float, new THREE.ConeGeometry(.105,.16,8).rotateX(end*Math.PI/2), trim, 0,-.17,end*.47);
        part(float, new THREE.CylinderGeometry(.11,.11,.052,8).rotateX(Math.PI/2), trim, 0,-.17,end*.31);
      }
      outriggers.push({float,side});
    }
    deck.userData.spread = amount => {
      for (const {float,side} of outriggers) {
        float.position.x = side*(.33 + .32*amount);
        float.scale.z = .82 + .45*amount;
      }
    };
    deck.userData.spread(0);
    part(deck, new THREE.BoxGeometry(.62,.08,.76), palette.material, 0, -.26, 0);
  } else {
    // Two hinged fans stow inside the plinth. Rook feathers sweep back,
    // while the palace panels follow the pleats of the folding walls.
    const rook = mode === 'rook';
    const silk = glow(rook ? 0x433458 : 0xffe6d0);
    const fold = glow(rook ? 0x73608a : 0xdf9d90);
    const fans = [];
    for (const side of [-1,1]) {
      const hinge = new THREE.Group();
      hinge.position.set(.44*side,-.24,0);
      deck.add(hinge);
      const fan = new THREE.Group();
      hinge.add(fan);
      for (let i=0; i<4; i++) {
        const blade = new THREE.Group();
        blade.position.z = (i-1.5)*.19;
        blade.rotation.y = side*((1.5-i)*.16 + (rook ? .33 : 0));
        blade.rotation.x = (i%2 ? -1 : 1)*.32;
        fan.add(blade);
        const span = rook ? 1.23-i*.17 : 1.06-Math.abs(1.5-i)*.14;
        const strip = (w,h,d,mat,x,y) =>
          part(blade,new THREE.BoxGeometry(w,h,d),mat,side*x,y,0);
        strip(span,.064,.22,i%2 ? fold : silk,span*.5,0);
        strip(.065,.076,.222,trim,span-.0325,0);
        strip(span,.02,.022,trim,span*.5,.036);
      }
      fans.push({side,hinge,fan});
    }
    deck.userData.spread = amount => {
      for (const {side,hinge,fan} of fans) {
        hinge.visible = amount > .001;
        fan.scale.x = amount;
        hinge.rotation.z = side*(-1.23+amount*1.48);
      }
    };
    deck.userData.spread(0);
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
  setback = 0,
  wallPal,
  trimPal,
  floorPal,
  roofPal,
  floorPrefix = 'fw',
  roofPrefix = null
} = {}) {
  // Recess the stonework from a landing on the camera side. The hinge,
  // wheel and line of travel stay on the centre line of the causeway.
  const leaf = setback ? new THREE.Group() : wing.leaf;
  if (setback) {
    wing.leaf.add(leaf);
    leaf.position.z = -setback;
  }
  leaf.userData.rigidParts = true;
  const trimMat = trimPal ? trimPal.material : wallPal.material;
  const floorMat = (floorPal || wallPal).material;
  const roofMat = (roofPal || floorPal || wallPal).material;
  const floorIds = [];
  const roofIds = [];
  const zAxis = wing.axis === 'z';
  const offsets = Array.from({ length: width }, (_, i) => i - (width - 1) / 2);

  // Only the centre is a path. Keep its ends clear of the raised cornices.
  function paving(y, dir) {
    function panel(u, v, w, h, mat, plane, tilt = 0) {
      const geo = new THREE.BoxGeometry(w, h, .024);
      geo.rotateZ(tilt);
      if (zAxis) geo.rotateY(Math.PI / 2);
      const p = new THREE.Mesh(geo, mat);
      if (zAxis) p.position.set(plane * dir, v, u);
      else p.position.set(u, v, plane);
      leaf.add(p);
    }
    const low = Math.max(.205, y - .475);
    const high = Math.min(height - .16, y + .475);
    panel(0, (low + high)/2, .82, high-low, roofMat, -.038);
    if (width <= 1 || y !== .5) return;
    // A pair of reliefs cut into the flanks instead of six false stepping stones.
    for (const side of [-1, 1]) {
      const u = side * .91;
      panel(u, height/2, .71, height-.48, floorMat, -.042);
      if (roofPrefix) {
        panel(u, height/2, .09, height-.65, trimMat, -.014);
        for (const k of [-1,0,1])
          panel(u, height/2+k*.69, .34,.34, wallPal.material,.013, Math.PI/4);
      } else {
        for (const k of [-1,1])
          panel(u, height/2+k*.45, .41,.41, trimMat, -.014, Math.PI/4);
      }
    }
  }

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
      const flush = setback && sideZ>0;
      const edge = flush ? .09 : .14;
      const bal = new THREE.Mesh(facet(new THREE.BoxGeometry(edge, height - 0.10, edge)), trimMat);
      bal.position.set((flush ? -.06 : .01)*dir, height*.5, sideZ);
      leaf.add(bal);
    }

    // Inner stone terrace paving + center walkable runway tiles
    for (let k = 0; k < height; k++) {
      const yPos = 0.5 + k;
      paving(yPos, dir);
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
      paving(yPos, 1);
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
