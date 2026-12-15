// Counterweighted pulls share the game's drag projection, detents and cancel path.
import { Elevator, Rotator } from '../mechanisms.js';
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

export function bell(b, act, position, call) {
  const parent = act ? b.acts.get(act).group : b.group;
  const [x,y,z] = position;
  const brass = b.get('gold').material;
  const bell = part(parent, new THREE.CylinderGeometry(.105,.25,.32,12), brass,x,y+.43,z);
  part(bell,new THREE.CylinderGeometry(.26,.27,.055,12),brass,0,-.16,0);
  part(bell,new THREE.SphereGeometry(.078,8,6),brass,0,-.235,0);
  const lever = pull(b, act, 'crow_bell', position, {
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

// Only the snapped, correctly oriented deck owns a live walk node. Keep the
// picking plane level while the two stone leaves fold or the light sweeps.
export function crossing(b, act, tile, position, palette, { shadow = false, initial = 3 } = {}) {
  const dial = new Rotator({
    builder: b, act, id: shadow ? 'sun_dial' : 'split_span',
    position: new V(...position), initialStep: initial, noRiderMove: true,
    dialPos: new V(.68,.38,.68), dialRadius:.32, dialColor: shadow ? 0x514078 : 0x30616e
  }).attach();
  dial.addTile(0,0,0,tile,palette,{hitboxOnly:true,w:.68,d:.68});
  dial.updateNodes();
  b.graph.block(tile);
  let feed = 0, docked = false;
  const gold = glow(0xffda80);
  const leaves = [];
  for (const side of [-1,1]) {
    const leaf = part(dial.group, new THREE.BoxGeometry(.444,shadow ? .062 : .24,.89),
      shadow ? glow(0x342758) : palette.material,0,0,0);
    leaf.userData.bridgeLeaf = true;
    const inlay = gold.clone();
    leaves.push({leaf,side,inlay});
    const y = shadow ? .035 : .124;
    part(leaf,new THREE.BoxGeometry(.035,.008,.88),inlay,side*.155,y,0);
    for (let j=-1;j<=1;j++) {
      part(leaf,new THREE.OctahedronGeometry(.052),inlay,-side*.18,y,j*.26).scale.y=.2;
    }
  }
  let lightPose;
  if (shadow) {
    // The sun orbits above the gnomon. The projected line always points away
    // from the light, along the centre of the shadow towards the traveller.
    const sun = part(dial.group,new THREE.SphereGeometry(.17,16,10),glow(0xffefac),0,2.38,-.85);
    part(sun,new THREE.TorusGeometry(.258,.015,6,24),gold,0,0,0);
    const needle = part(dial.group,new THREE.ConeGeometry(.085,.85,6),gold,0,.43,-.38);
    const ray = part(dial.group,new THREE.CylinderGeometry(.008,.015,1.6,6),gold,0,1.615,-.615);
    ray.rotation.x = -.298;
    const stars = new THREE.Group();
    dial.group.add(stars);
    for (let j=0;j<5;j++) {
      part(stars,new THREE.OctahedronGeometry(.038),glow(0xfff6d5),0,.016,-.21+j*.135);
    }
    lightPose = (gap, aligned = false) => {
      needle.visible = !aligned;
      needle.scale.y = 1-gap*.32;
      needle.position.y = .43*needle.scale.y;
      stars.scale.z = 1-.72*gap;
      stars.position.z = -.17*gap;
      ray.visible = !aligned && gap < .1;
    };
  }
  const pose = () => {
    const angle = dial.group.rotation.y;
    const turn = (1-Math.cos(angle))/2;
    const ready = docked && !dial.inTransit && dial.stepIndex === 0;
    // Retract both leaves towards the hub as their corners sweep past the banks.
    lightPose?.(Math.max(turn,1-feed), ready);
    const width = Math.abs(Math.sin(angle)) + Math.abs(Math.cos(angle));
    const reach = .48 / (.45*width);
    const fit = Math.min(1, reach);
    for (const {leaf,side,inlay} of leaves) {
      // Each bank drives its own half. A closed seam is the walkability cue.
      const gap = side < 0 ? 1-feed : turn;
      inlay.color.setHex(0x856348).lerp(gold.color,1-gap);
      const fold = shadow ? 0 : gap*Math.PI*.46;
      leaf.rotation.z = side*fold;
      leaf.scale.z = fit*(1-.43*Math.sqrt(gap));
      leaf.scale.x = fit*(shadow ? 1-.72*gap : 1-.55*gap);
      leaf.position.set(side*(.224*leaf.scale.x+.058*Math.sin(fold)),
        shadow ? -.031 : -.12+.23*Math.sin(fold), shadow ? -.17*gap*fit : 0);
    }
    if (ready === b.graph.blocked.has(tile)) {
      if (ready) {
        b.graph.unblock(tile);
        sound.playSwitch();
      } else b.graph.block(tile);
    }
  };
  dial.onChange = pose;
  dial.setFeed = (amount, settled = true) => {
    feed = THREE.MathUtils.clamp(amount,0,1);
    docked = settled && feed > .99999;
    pose();
  };
  pose();
  return dial;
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
