import { pull } from './crossings.js';
import { HingedBridge, Rotator } from '../mechanisms.js';
import { facet } from '../core/materials.js';

// Unlike a one-cell drawbridge, this shaft turns about its foot. The
// bounding radius of the outermost corner stays inside the 1.95-unit gap.
class FallingTower extends HingedBridge {
  setAngle(angle) {
    this.group.rotation.z = angle;
  }
}

export function tideRuin(b, parent, z, { warm, moss, gold, deep }) {
  const act = 2;
  const supports = new THREE.Group();
  supports.userData.fixedMasonry = true;
  supports.userData.act = act;
  supports.name = 'tidal_foundations';
  parent.add(supports);
  const tower = new FallingTower({
    builder: b, id: 'fallen_tower', act, axis: 'z',
    position: new THREE.Vector3(0.55, 0, z), noRiderMove: true
  }).attach(parent);
  for (const x of [1, 2]) {
    const tile = tower.addTile(x - 0.55, 0, 0, 'dry_' + x, warm,
      { w: 0.89, d: 0.86, thickness: 0.34, inlay: false });
    // Stone bands on the shaft become the paving borders after the fall.
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.86,0.012,0.065), moss.material);
      band.position.set(0,0.006,side * 0.32);
      tile.add(band);
    }
  }
  // A bronze collar joins the two stones and leaves the walking plane flush.
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.11,0.36,0.88),gold.material);
  collar.position.set(0.95,-0.18,0);
  collar.userData.archFragment = true;
  tower.group.add(collar);
  tower.updateNodes();
  // The hinge cheeks flank the shaft's swept volume.
  for (const side of [-1,1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.5,1.58,0.135),moss.material);
    cheek.position.set(0.77,-0.73,z + 0.51 * side);
    supports.add(cheek);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.115,0.115,0.18,10).rotateX(Math.PI/2),gold.material);
    axle.position.set(0.75,-0.1,z + 0.54 * side);
    supports.add(axle);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.53,1.36,0.84),deep.material);
  foot.position.set(0.77,-1.1,z);
  supports.add(foot);

  const rotor = new Rotator({
    builder: b, id: 'tide_arch', act, axis: 'y', initialStep: 1,
    position: new THREE.Vector3(3, 0, z), noRiderMove: true,
    dialRadius: 0.31, dialPos: new THREE.Vector3(0.31,0.45,0.85),
    dialColor: 0x296d68, trimColor: 0xffda78
  }).attach(parent);
  rotor.locked = true;

  const gate = new THREE.Group();
  gate.position.copy(rotor.group.position);
  supports.add(gate);
  const paint = new THREE.MeshBasicMaterial({ color: 0xffbc48 });
  const keystone = new THREE.MeshBasicMaterial({ color: 0xfff3bd });
  // The last voussoir and the near pier overlap the traveller in projection.
  // Only those pieces fade. Never modify a shared chapter palette.
  const nearStone = new THREE.MeshBasicMaterial({ color: moss.shade, transparent: true });
  const nearPaint = paint.clone();
  nearPaint.transparent = true;
  // Build the lintel from separate voussoirs. Its decorated face must
  // match the two gold courses on the east face of the stationary piers.
  const stones = [];
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI / 7, end = (i + 1) * Math.PI / 7;
    const shape = new THREE.Shape();
    shape.absarc(0,0,0.76,a,end,false);
    shape.absarc(0,0,0.46,end,a,true);
    shape.closePath();
    const block = new THREE.ExtrudeGeometry(shape,{depth:0.36,bevelEnabled:false,curveSegments:4});
    block.translate(0,0,-0.18).rotateY(Math.PI / 2);
    const palette = i === 3 ? gold : i % 2 ? warm : moss;
    const stone = new THREE.Mesh(facet(block), i === 6 ? nearStone : palette.material);
    stone.userData.archFragment = true;
    const middle = (a + end) / 2;
    const stripe = new THREE.Mesh(new THREE.RingGeometry(0.565,0.655,6,1,a,end-a)
      .rotateY(Math.PI / 2), i === 6 ? nearPaint : paint);
    stripe.position.x = 0.184;
    stone.add(stripe);
    stones.push({ stone, dy: Math.sin(middle), dz: -Math.cos(middle) });
    rotor.group.add(stone);
    b.picker(stone, 'handle', stone, rotor, act);
  }
  const sun = new THREE.Mesh(new THREE.OctahedronGeometry(0.128),keystone);
  sun.position.set(0.19,0.61,0);
  stones[3].stone.add(sun);
  // Radial gaps depend on actual angle, so a cancelled drag restores the
  // previous pose and a passing alignment cannot trigger the bridge.
  let tension = 0;
  const pose = () => {
    const gap = 0.145 * (1 - Math.cos(rotor.group.rotation.y)) + .065*(1-tension);
    for (const { stone, dy, dz } of stones) {
      stone.position.set(0, 1.04 + gap * dy, gap * dz);
    }
  };
  pose();
  for (const side of [-1,1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36,1.02,0.3),side > 0 ? nearStone : moss.material);
    pillar.position.set(0,0.51,side*0.61);
    gate.add(pillar);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.54,1.56,0.4),deep.material);
    shoe.position.set(0,-0.78,side*0.7);
    gate.add(shoe);
    for (const [length,y] of [[0.51,0.765],[0.14,0.37]]) {
      const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.012,length,0.09),side > 0 ? nearPaint : paint);
      stroke.position.set(0.186,y,side*0.61);
      gate.add(stroke);
    }
  }

  // Seat the cable rail in the stone pier, clear of the tower sweep.
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(.16,.22,1.77,8),moss.material);
  socket.position.set(.86,-.665,z+.91);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(.185,.185,.075,8),gold.material);
  ferrule.position.set(.86,.21,z+.91);
  supports.add(socket, ferrule);

  // The cable draws the aligned stones together before the tower falls.
  const tryFall = () => {
    if (tower.isOpen || drive !== 1 || rotor.inTransit || rotor.stepIndex !== 0 ||
        latch.inTransit || latch.index !== 1) return;
    rotor.locked = latch.locked = true;
    paint.color.setHex(0xfff6b0);
    nearPaint.color.copy(paint.color);
    // The spent catch retracts into its sleeve with the falling tower.
    const top = latch.rail.position.y;
    new TWEEN.Tween({ t:0 }).to({ t:1 },620)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(({t}) => {
        latch.rail.scale.y = 1-.9*t;
        latch.rail.position.y = top - .56*t;
        socket.position.y = -.665 - .34*t;
        ferrule.position.y = .21 - .34*t;
      })
      .onComplete(() => { latch.group.visible = latch.rail.visible = false; })
      .start();
    tower.setOpen(true, 880);
  };
  const latch = pull(b, act, 'tower_latch', [0.86,1.24,z+1], {
    repeat: true, gripDepth:.34,
    pose: t => {
      tension = t;
      tower.setAngle(Math.PI/2 - t*.28);
      tower.updateNodes();
      pose();
    },
    arrive: tryFall
  });
  // Low water exposes two separate drive shafts. The east socket turns
  // the arch. The central socket takes over the cable after alignment.
  let drive = -1;
  const syncDrive = () => {
    const turn = !tower.isOpen && drive === 0;
    const pull = !tower.isOpen && drive === 1 && !rotor.inTransit && rotor.stepIndex === 0;
    if (rotor.locked === turn) rotor.locked = !turn;
    if (latch.locked === pull) latch.locked = !pull;
  };
  rotor.onChange = () => { pose(); syncDrive(); };
  return {
    updateVisibility(position) {
      if (!position) return;
      const distance = Math.hypot(position.x - 2.39, position.z - z);
      const opacity = 0.16 + 0.84 * THREE.MathUtils.smoothstep(distance, 0.25, 0.72);
      nearStone.opacity = nearPaint.opacity = opacity;
      nearStone.depthWrite = nearPaint.depthWrite = opacity === 1;
    },
    busy() { return rotor.inTransit || latch.inTransit || tower.inTransit; },
    setDrive(station) {
      drive = station;
      syncDrive();
    },
    passable() { return tower.isOpen && !tower.inTransit; }
  };
}
