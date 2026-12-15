// Profiles are cut in the XY plane, with the visible fracture running
// through the stone rather than painted on its face.
function fragment(points, depth, material) {
  const outline = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
  const geo = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}

export function brokenBelfry(pal) {
  const g = new THREE.Group();
  // A missing voussoir, the remaining spring of the arch, and fallen masonry.
  const remnant = fragment([
    [-0.43,0], [-0.43,0.51], [-0.47,0.51], [-0.47,0.6], [-0.43,0.6], [-0.43,1.16], [-0.3,1.09], [-0.24,1.31], [-0.09,1.22],
    [0.06,1.27], [0.19,1.08], [0.08,1], [0.13,0.9], [-0.03,0.87],
    [-0.14,0.77], [-0.19,0.59], [-0.19,0]
  ], 0.53, pal.material);
  const stump = fragment([[0.22,0],[0.22,0.37],[0.32,0.28],[0.36,0.43],[0.43,0.4],[0.43,0]],0.53,pal.material);
  const rubble = fragment([[-0.15,0],[-0.08,0.16],[0.03,0.2],[0.12,0.11],[0.16,0]],0.24,pal.material);
  rubble.position.z = 0.23;
  g.add(remnant, stump, rubble);
  g.rotation.y = Math.PI / 4;
  g.scale.set(0.92,1,0.92);
  return g;
}

// The crow bridge takes the keystones with it when it swings north.
// The matching fracture sits below the sweep, including the two jagged tips.
export function brokenCrossing(builder, arm, stone, amber) {
  const seam = [[1.04,-1.13],[1.12,-1.23],[1.17,-1.14],[1.29,-1.29],[1.37,-1.21]];
  const gold = new THREE.MeshBasicMaterial({color:0xffdd74});
  const cut = new THREE.MeshBasicMaterial({color:0x634254});
  const joint = new THREE.Group();
  joint.name = 'roost_joint';
  builder.group.add(joint);
  for (const side of [-1,1]) {
    const loose = fragment([
      [0.75,-0.767], [1.35,-0.767], [1.37,-1.21], ...seam.slice(0,-1).reverse(),
      [0.92,-1.02], [0.75,-0.94]
    ], 0.44, amber.material);
    const fixed = fragment([
      ...seam.map(([x,y]) => [x,y-0.066]), [1.5,-1.12], [1.5,-2.21],
      [1.41,-2.06], [1.31,-1.8], [1.18,-1.51]
    ], 0.44, stone.material);
    loose.rotation.y = fixed.rotation.y = side < 0 ? Math.PI : 0;
    fixed.position.copy(arm.group.position);
    loose.userData.archFragment = true;
    fixed.userData.abutment = true;
    arm.group.add(loose);
    joint.add(fixed);

    // Inlaid semicircles on the opposing lips line up on either east-west stop.
    for (const moving of [true,false]) {
      const start = (side > 0) === moving ? Math.PI / 2 : -Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.15,0.225,16,1,start,Math.PI)
        .rotateX(-Math.PI / 2), moving ? cut : gold);
      ring.position.set(side * (moving ? 1.425 : 1.505), moving ? 0.017 : 0.006, 0);
      if (!moving) ring.position.add(arm.group.position);
      ring.raycast = () => {};
      (moving ? arm.group : joint).add(ring);
    }
  }
  const linked = bank => builder.graph.isLinked(bank,'arm_w') || builder.graph.isLinked(bank,'arm_e');
  builder.animators.push(() => {
    const complete = !arm.inTransit && linked('east6') && linked('nw_west');
    if (complete === joint.userData.complete) return;
    joint.userData.complete = complete;
    gold.color.setHex(complete ? 0xffe685 : 0xc78049);
    cut.color.setHex(complete ? 0xffe685 : 0x634254);
  });
}
