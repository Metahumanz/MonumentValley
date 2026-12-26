// Procedural Monument Valley scenic horizon vista:
//   1. Distant mist-veiled architectural silhouettes (towers, viaducts, twin-spire pavilions, obelisks)
//   2. Concentric horizon water ripples
//   3. Stylized horizontal mist ribbon bands floating behind the skyline
//   4. Pastel celestial disc / halo framing the upper sky silhouette
//
// On rotatable levels, clusters and mist bands smoothly fade to invisible whenever
// they cross into the foreground hemisphere relative to the camera so the puzzle
// monument is never occluded at any 90-degree viewpoint.

import { brokenBelfry } from './ruins.js';
import { bridgeSupport } from './arcade.js';
import { facet } from './materials.js';

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeVistaMaterial(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false
  });
}

function buildSteppedMonolith(scale, matMain, matTrim, matCrown) {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(facet(new THREE.BoxGeometry(1.7 * scale, 1.4 * scale, 1.7 * scale)), matTrim);
  plinth.position.y = 0.7 * scale;

  const shaft = new THREE.Mesh(facet(new THREE.BoxGeometry(1.15 * scale, 4.2 * scale, 1.15 * scale)), matMain);
  shaft.position.y = 3.5 * scale;

  const collar = new THREE.Mesh(facet(new THREE.BoxGeometry(1.36 * scale, 0.36 * scale, 1.36 * scale)), matTrim);
  collar.position.y = 5.6 * scale;

  const crown = new THREE.Mesh(facet(new THREE.ConeGeometry(0.76 * scale, 1.9 * scale, 4)), matCrown);
  crown.position.y = 6.72 * scale;
  crown.rotation.y = Math.PI / 4;

  g.add(plinth, shaft, collar, crown);
  return g;
}

function buildViaductArcade(scale, matMain, matTrim) {
  const g = new THREE.Group();
  const pierGeo = new THREE.BoxGeometry(0.46 * scale, 2.84 * scale, 0.72 * scale);
  for (const x of [-2.02, 0, 2.02]) {
    const pier = new THREE.Mesh(pierGeo, matMain);
    pier.position.set(x * scale, 1.42 * scale, 0);
    g.add(pier);
  }
  const arch = bridgeSupport(2.25, false, 0.72).scale(scale, scale, scale);
  for (const x of [-1.125, 1.125]) {
    const span = new THREE.Mesh(arch, matMain);
    span.position.set(x * scale, 3.61 * scale, 0);
    g.add(span);
  }
  const lintel = new THREE.Mesh(facet(new THREE.BoxGeometry(4.5 * scale, 0.57 * scale, 0.80 * scale)), matTrim);
  lintel.position.y = 3.895 * scale;
  g.add(lintel);

  const parapet = new THREE.Mesh(facet(new THREE.BoxGeometry(4.65 * scale, 0.24 * scale, 0.88 * scale)), matMain);
  parapet.position.y = 4.30 * scale;
  g.add(parapet);
  return g;
}

function buildTwinSpirePavilion(scale, matMain, matTrim, matCrown) {
  const g = new THREE.Group();
  const podium = new THREE.Mesh(facet(new THREE.BoxGeometry(3.2 * scale, 1.8 * scale, 1.6 * scale)), matMain);
  podium.position.y = 0.9 * scale;
  g.add(podium);

  const domeBase = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.78 * scale, 0.84 * scale, 1.0 * scale, 10)), matTrim);
  domeBase.position.y = 2.3 * scale;
  const domeTop = new THREE.Mesh(facet(new THREE.SphereGeometry(0.80 * scale, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), matCrown);
  domeTop.position.y = 2.75 * scale;
  g.add(domeBase, domeTop);

  const spireGeo = facet(new THREE.CylinderGeometry(0.16 * scale, 0.28 * scale, 2.9 * scale, 6));
  const tipGeo = facet(new THREE.ConeGeometry(0.19 * scale, 0.75 * scale, 6));
  for (const sx of [-1.25 * scale, 1.25 * scale]) {
    const spire = new THREE.Mesh(spireGeo, matMain);
    spire.position.set(sx, 3.2 * scale, 0);
    const tip = new THREE.Mesh(tipGeo, matCrown);
    tip.position.set(sx, 5.0 * scale, 0);
    g.add(spire, tip);
  }
  return g;
}

function buildLonelyObelisk(scale, matMain, matTrim, matCrown) {
  const g = new THREE.Group();
  const dais = new THREE.Mesh(facet(new THREE.BoxGeometry(1.8 * scale, 0.9 * scale, 1.8 * scale)), matTrim);
  dais.position.y = 0.45 * scale;

  const obelisk = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.24 * scale, 0.56 * scale, 4.4 * scale, 4)), matMain);
  obelisk.position.y = 3.1 * scale;
  obelisk.rotation.y = Math.PI / 4;

  const gem = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.32 * scale, 0)), matCrown);
  gem.position.y = 5.95 * scale;

  g.add(dais, obelisk, gem);
  return g;
}

/**
 * Populate distant Monument Valley architectural silhouettes, sea breakwaters,
 * drifting mist bands, and a soft celestial disc around an act or level root.
 */
export function buildScenicVista(builder, {
  theme = {}, chapter = 1,
  ambientMode = 'lydian',
  rotatable = false,
  waterY = -3.5,
  act = 0,
  parent = null,
  getCamDir = null
} = {}) {
  if (!builder) return null;
  const host = parent || (act && builder.acts.has(act) ? builder.acts.get(act).group : builder.group);
  if (!host) return null;

  // Compute playable XZ center and outer radius for this act
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const node of builder.graph.nodes.values()) {
    if (act && node.act && node.act !== act) continue;
    minX = Math.min(minX, node.position.x);
    maxX = Math.max(maxX, node.position.x);
    minZ = Math.min(minZ, node.position.z);
    maxZ = Math.max(maxZ, node.position.z);
  }
  const cx = isFinite(minX) ? (minX + maxX) * 0.5 : 0;
  const cz = isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0;
  let maxR = 0;
  for (const node of builder.graph.nodes.values()) {
    if (act && node.act && node.act !== act) continue;
    const d = Math.hypot(node.position.x - cx, node.position.z - cz);
    if (d > maxR) maxR = d;
  }
  const rPlay = THREE.MathUtils.clamp(maxR || 7, 5.5, 13.0);

  // Derive soft aerial-perspective mist palette harmonized with sky & haze
  const cTop = new THREE.Color(theme.skyTop || '#ffe9c9');
  const cBot = new THREE.Color(theme.skyBottom || '#ffd9a8');
  const cHaze = new THREE.Color(theme.haze || theme.skyBottom || '#ffd9a8');
  const cAccent = new THREE.Color(theme.accent || '#c9663f');
  const isDark = (cTop.r * 0.299 + cTop.g * 0.587 + cTop.b * 0.114) < 0.45;

  const colMain = cHaze.clone().lerp(cAccent, isDark ? 0.28 : 0.22);
  const colTrim = cBot.clone().lerp(cTop, 0.35).lerp(cAccent, 0.14);
  const colCrown = cTop.clone().lerp(new THREE.Color(0xfff4d6), 0.42);
  const colMist = cTop.clone().lerp(new THREE.Color(0xffffff), isDark ? 0.22 : 0.55);

  const vista = new THREE.Group();
  vista.name = `ScenicVista_${act}`;
  vista.userData.noFrame = true;
  vista.userData.pickDisabled = true;
  if (act) vista.userData.act = act;
  host.add(vista);

  const fadeables = [];
  const fixedSkyline = [];
  // Distant orreries belong to the skyline. As they rotate into the
  // foreground, fade them with the other silhouettes before they mask a door.
  if (rotatable) host.traverse(group => {
    if (!group.userData.armillary) return;
    const x = group.position.x - cx, z = group.position.z - cz;
    const distance = Math.hypot(x, z) || 1;
    const materials = new Set(group.children.map(child => child.material));
    const mats = [...materials].map(mat => {
      mat.transparent = true;
      mat.depthWrite = false;
      return { mat, baseOp: mat.opacity };
    });
    fadeables.push({ group, dirX: x / distance, dirZ: z / distance, mats });
  });

  // ---- 1. Distant Mist-Veiled Silhouette Landmarks ----
  const landmarkAngles = rotatable
    ? Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + 0.22)
    : [0.88, 1.06, 1.24, 1.42, 1.56, 1.72].map(f => f * Math.PI);

  landmarkAngles.forEach((az, idx) => {
    const dist = rPlay + 9.5 + (idx % 3) * 2.2;
    const dx = Math.cos(az);
    const dz = Math.sin(az);
    // Orthographic projection needs explicit contrast and size falloff.
    const depth = (idx % 3) / 2;
    const baseOp = 0.29 - 0.15 * depth;
    const scale = 1.03 - 0.29 * depth;

    const matMain = makeVistaMaterial(colMain, baseOp);
    const matTrim = makeVistaMaterial(colTrim, baseOp * 0.92);
    const matCrown = makeVistaMaterial(colCrown, Math.min(0.84, baseOp * 1.12));
    // Back faces would accumulate opacity through the front silhouette.
    for (const mat of [matMain, matTrim, matCrown]) {
      mat.color.lerp(cHaze, 0.16 + 0.48 * depth);
    }

    const kind = idx % 4;
    let landmark;
    if (idx === 4 && (theme.masonry === 'star' || theme.masonry === 'tide')) {
      landmark = brokenBelfry({ material: matMain });
      landmark.scale.setScalar(3.8 * scale);
    } else if (kind === 0) landmark = buildSteppedMonolith(scale, matMain, matTrim, matCrown);
    else if (kind === 1) landmark = buildViaductArcade(scale, matMain, matTrim);
    else if (kind === 2) landmark = buildTwinSpirePavilion(scale, matMain, matTrim, matCrown);
    else landmark = buildLonelyObelisk(scale, matMain, matTrim, matCrown);

    landmark.position.set(cx + dx * dist, waterY - 0.5, cz + dz * dist);
    landmark.rotation.y = -az + Math.PI / 2;
    landmark.traverse(o => {
      if (o.isMesh) {
        o.renderOrder = -2;
        o.userData.noFrame = true;
      }
    });
    vista.add(landmark);

    if (!rotatable) {
      for (const mat of [matMain,matTrim,matCrown]) fixedSkyline.push({mat,base:mat.opacity});
    } else {
      fadeables.push({
        group: landmark,
        dirX: dx,
        dirZ: dz,
        mats: [
          { mat: matMain, baseOp },
          { mat: matTrim, baseOp: baseOp * 0.92 },
          { mat: matCrown, baseOp: Math.min(0.84, baseOp * 1.12) }
        ]
      });
    }
  });

  // Let the negative space separate the distant silhouettes from walkable tiles.
  const ripples = [];
  const breeze = theme.breeze ?? 1;
  for (let i = 0; i < 3; i++) {
    const rippleMat = makeVistaMaterial(colCrown, 0.24);
    rippleMat.side = THREE.DoubleSide;
    const rr = rPlay + 4.8 + i * 3.1;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rr, rr + 0.09, 56).rotateX(-Math.PI / 2),
      rippleMat
    );
    ring.position.set(cx, waterY + 0.015, cz);
    ring.renderOrder = -2;
    vista.add(ring);
    ripples.push({ ring, rr });
  }

  // ---- 3. Stylized Monument Valley Mist Bands ----
  const mistBands = [];
  const mistCount = 5;
  for (let i = 0; i < mistCount; i++) {
    const az = rotatable
      ? (i * Math.PI * 2) / mistCount + 0.35
      : Math.PI * (0.92 + i * 0.19);
    const dist = rPlay + 11.2 + (i % 2) * 2.8;
    const dx = Math.cos(az);
    const dz = Math.sin(az);
    const baseOp = 0.16 + (i % 3) * 0.035;
    const bandMat = new THREE.MeshBasicMaterial({
      color: colMist,
      vertexColors: true,
      transparent: true,
      opacity: baseOp,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const w = 6.2 + (i % 3) * 1.4;
    const h = 0.44 + (i % 2) * 0.18;
    // A hard ellipse reads as a stripe when the camera closes in on a
    // tower. Fade from the centre vertex to the silhouette of the mist.
    const veil = new THREE.CircleGeometry(0.5, 24).scale(w, h, 1);
    const colors = new Float32Array(veil.attributes.position.count * 4).fill(1);
    for (let k=7; k<colors.length; k+=4) colors[k]=0;
    veil.setAttribute('color', new THREE.BufferAttribute(colors,4));
    const band = new THREE.Mesh(veil, bandMat);
    const baseY = waterY + 3.2 + (i % 3) * 1.65;
    band.position.set(cx + dx * dist, baseY, cz + dz * dist);
    band.renderOrder = -3;
    vista.add(band);
    mistBands.push({
      mesh: band,
      mat: bandMat,
      baseOp,
      baseX: cx + dx * dist,
      baseZ: cz + dz * dist,
      baseY,
      dirX: dx,
      dirZ: dz,
      phase: i * 1.37
    });
  }

  // ---- 4. Celestial Disc / Sun-Moon Halo ----
  const discColor = (isDark || ambientMode === 'celestial' || ambientMode === 'mystic')
    ? 0xf4ecff
    : 0xfff5dc;
  const discMat = new THREE.MeshBasicMaterial({
    color: discColor,
    transparent: true,
    opacity: isDark ? 0.28 : 0.32,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: discColor,
    transparent: true,
    opacity: isDark ? 0.14 : 0.18,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const celestial = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), discMat);
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.92, 2.12, 40), haloMat);
  disc.renderOrder = -4;
  halo.renderOrder = -4;
  celestial.add(disc, halo);
  const celRadius = rPlay + 16.5;
  celestial.position.set(cx - celRadius * Math.SQRT1_2, waterY + 8.6, cz - celRadius * Math.SQRT1_2);
  vista.add(celestial);

  // Keep the moving silhouettes out over the water, below the walking
  // planes. The four little sets share geometry and never enter picking.
  const motif=['','petal','sail','lily','vane','mill','wing','kite','sail','star','chime'][chapter];
  const gold=new THREE.MeshBasicMaterial({color:colCrown.clone().lerp(new THREE.Color(0xffce78),.64),side:THREE.DoubleSide});
  const silk=new THREE.MeshBasicMaterial({color:cBot.clone().lerp(new THREE.Color(0xfff6d2),.48),side:THREE.DoubleSide});
  const enamel=new THREE.MeshBasicMaterial({color:cAccent.clone().lerp(cTop,.25),side:THREE.DoubleSide});
  const bead=new THREE.OctahedronGeometry(.13);
  const slat=new THREE.BoxGeometry(.1,.55,.055);
  const rim=new THREE.TorusGeometry(.38,.025,5,20);
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,.44,.08,0,.05,.78,0],3));
  const ornaments=[];
  for(let i=0;i<5;i++){
    const anchor=new THREE.Group(),rotor=new THREE.Group();
    anchor.add(rotor);
    vista.add(anchor);
    const add=(geo,mat,x=0,y=0,z=0,host=rotor)=>{
      const m=new THREE.Mesh(geo,mat);
      m.position.set(x,y,z);
      host.add(m);
      return m;
    };
    const sails=[];
    if(motif==='sail'){
      add(triangle,i%2?enamel:silk);
      add(triangle,gold,0,.05).scale.set(-.65,.76,1);
      add(bead,enamel).scale.set(4,.74,1.6);
    }else if(motif==='lily' || motif==='petal'){
      for(let n=0;n<6;n++){
        const a=n*Math.PI/3;
        const petal=add(bead,n%2?enamel:silk,.2*Math.sin(a),.05,.2*Math.cos(a));
        petal.rotation.order='YXZ';
        petal.rotation.y=a;
        petal.rotation.x=-.4;
        petal.scale.set(.75,.42,1.35);
      }
      add(bead,gold,0,.1);
    }else if(motif==='wing' || motif==='kite'){
      for(const sign of [-1,1]){
        const wing=add(triangle,motif==='wing'?enamel:silk);
        wing.scale.set(sign*.79,.48,1);
        sails.push(wing);
      }
      if(motif==='kite')add(slat,gold,0,-.16).scale.x=.3;
    }else if(motif==='chime'){
      for(let n=-1;n<=1;n++){
        const pipe=add(slat,n?gold:silk,n*.155,-.12*Math.abs(n));
        pipe.scale.y=1.45-.36*Math.abs(n);
      }
      add(slat,enamel,0,.4).rotation.z=Math.PI/2;
    }else{
      if(motif!=='vane')add(rim,gold);
      const count=motif==='mill'?6:4;
      for(let n=0;n<count;n++){
        const a=n*Math.PI*2/count;
        const blade=add(motif==='star'?bead:slat,n%2?enamel:silk,.23*Math.cos(a),.23*Math.sin(a));
        blade.rotation.z=a+1.36;
        blade.scale.y=motif==='star'?1.78:.62;
      }
      add(bead,gold,0,0,.065);
      if(motif!=='star'){
        add(slat,enamel,0,-.66,0,anchor).scale.set(.69,2.52,.72);
        add(bead,enamel,0,-1.16,0,anchor).scale.set(2.5,1.55,2.5);
        add(bead,gold,0,-1.03,0,anchor).scale.set(1.72,.54,1.72);
      }
    }
    ornaments.push({anchor,rotor,sails,i});
  }

  const facing = new THREE.Matrix4(), zero = new THREE.Vector3();
  const discOpacity = discMat.opacity, haloOpacity = haloMat.opacity;
  // ---- Animator: orient mist/celestial toward camera & fade foreground clusters ----
  builder.animators.push((t) => {
    if (!vista.visible) return;
    const mix = vista.userData.flightOpacity;
    if (mix == null && act && builder.graph?.activeAct && builder.graph.activeAct !== act) return;
    const alpha = mix ?? 1;
    discMat.opacity = discOpacity * alpha;
    haloMat.opacity = haloOpacity * alpha;
    for (const {mat,base} of fixedSkyline) mat.opacity = base*alpha;

    const camDir = typeof getCamDir === 'function'
      ? getCamDir()
      : new THREE.Vector3(1, 1, 1).normalize();
    // World-space lookAt targets based on local positions tilt during slides.
    facing.lookAt(camDir, zero, vista.up);
    const lenXZ = Math.hypot(camDir.x, camDir.z) || 1;
    const camX = camDir.x / lenXZ;
    const camZ = camDir.z / lenXZ;

    if (rotatable) {
      for (const item of fadeables) {
        const dot = item.dirX * camX + item.dirZ * camZ;
        if (dot >= 0.04) {
          item.group.visible = false;
        } else {
          const fade = smoothstep(0.04, -0.32, dot);
          item.group.visible = fade > 0.02;
          if (item.group.visible) {
            for (const entry of item.mats) {
              entry.mat.opacity = entry.baseOp * fade * alpha;
            }
          }
        }
      }
    }

    // Stagger outgoing wave crests, resetting radius only at zero opacity.
    const windTime = t * breeze;
    const flying=['wing','kite','star','chime'].includes(motif);
    for(const {anchor,rotor,sails,i} of ornaments){
      const phase=windTime*.78+2.31*i+act;
      const a=2*Math.PI*i/5+.36*act+.045*Math.sin(phase);
      const radius=rPlay+1.14+i%2;
      const h=flying?2.52:motif==='mill'||motif==='vane'?1:.13;
      anchor.position.set(cx+radius*Math.sin(a),waterY+h+(flying ? .32:.054)*Math.sin(phase),cz+radius*Math.cos(a));
      anchor.rotation.y=Math.atan2(camX,camZ)+.24*Math.sin(phase);
      anchor.scale.setScalar(.81*alpha);
      rotor.rotation.z=['mill','star','vane'].includes(motif)?phase:.13*Math.sin(phase);
      sails.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(.49+.39*Math.sin(phase*4)));
    }
    for (const { ring, rr } of ripples) {
      const phase = (windTime * 0.107 + (rr - rPlay) / 9.3) % 1;
      const scale = 1 + (phase - 0.5) * 2.8 / rr;
      ring.scale.set(scale, 1, scale);
      ring.material.opacity = alpha * 0.13 * Math.sin(Math.PI * phase) ** 2;
    }
    const driftRightX = camZ;
    const driftRightZ = -camX;
    for (const b of mistBands) {
      let visibility = 1;
      if (rotatable) {
        const dot = b.dirX * camX + b.dirZ * camZ;
        if (dot >= 0.04) {
          b.mesh.visible = false;
          continue;
        }
        const fade = smoothstep(0.04, -0.30, dot);
        b.mesh.visible = fade > 0.02;
        visibility = fade;
      }
      const shift = Math.sin(windTime * 0.17 + b.phase) * 1.25;
      b.mesh.scale.x = 1 + 0.12 * Math.sin(windTime * 0.23 + b.phase);
      const density = 0.83 + 0.17 * Math.sin(windTime * 0.29 + b.phase);
      b.mat.opacity = b.baseOp * visibility * density * alpha;
      b.mesh.position.set(
        b.baseX + driftRightX * shift,
        b.baseY + Math.cos(t * 0.18 + b.phase) * 0.08,
        b.baseZ + driftRightZ * shift
      );
      b.mesh.quaternion.setFromRotationMatrix(facing);
    }

    celestial.position.set(
      cx - camX * celRadius,
      waterY + 8.6 + Math.sin(t * 0.25) * 0.12,
      cz - camZ * celRadius
    );
    celestial.quaternion.setFromRotationMatrix(facing);
  });

  return vista;
}
