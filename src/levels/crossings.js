// Counterweighted pulls share the game's drag projection, detents and cancel path.
import { Elevator } from '../mechanisms.js';
import { girder, gearRing } from '../core/props.js';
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
  const deck = girder({ pal: palette, thickness: raft ? .18 : .48, w:.94, d:.94, inlay:false });
  deck.name = mode;
  deck.position.set(x, y+.022, z);
  parent.add(deck);
  const trim = glow(0xffda78);
  part(deck, new THREE.RingGeometry(.21,.29,mode === 'orbit' ? 32 : 4).rotateX(-Math.PI/2),trim,0,.012,0);
  if (mode === 'orbit') {
    const gear = gearRing({radius:.49,teeth:12,color:0xffcc72});
    gear.position.y = -.27;
    deck.add(gear);
  } else {
    for (const side of [-1,1]) {
      part(deck,new THREE.BoxGeometry(.06,.055,.88),trim,.41*side,.012,0);
      if (raft) part(deck,new THREE.CylinderGeometry(.105,.105,.94,8).rotateX(Math.PI/2),
        palette.material,.32*side,-.2,0);
    }
  }
  return deck;
}
