import { makePalette } from './materials.js';

// An apparent edge in the orthographic projection is not necessarily a door.
// Only decorate a free edge. A flush neighbour, stair or gravity corner wins.
export function parapetsForView(graph, {sx,sz}) {
  const floors = [...graph.nodes.values()].filter(n =>
    graph.isNodeActive(n) && (!n.normal || n.normal.y>.99));
  const ends = new Map();
  function reserve(node,dx,dz) {
    for(const id of node.neighbors) {
      if (!graph.isLinked(node.id,id) || graph.isPortal(node.id,id)) continue;
      const other=graph.nodes.get(id);
      const d=other.position.clone().sub(node.position);
      if (other.normal?.y<.99) {
        if (d.x*dx+d.z*dz>.1) return false;
      } else {
        if (Math.abs(d.y)>.9) {d.x-=sx*d.y;d.z-=sz*d.y;}
        if (d.x*dx+d.z*dz>.45) return false;
      }
    }
    ends.set([node.id,dx,dz].join('/'), {node,dx,dz});
    return true;
  }
  for(const a of floors) for(const b of floors) {
    const dy=a.position.y-b.position.y;
    if (dy<.9 || graph.isLinked(a.id,b.id)) continue;
    const x=b.position.x-a.position.x+dy*sx;
    const z=b.position.z-a.position.z+dy*sz;
    if (Math.min(Math.abs(x),Math.abs(z))>.01 || Math.abs(Math.abs(x)+Math.abs(z)-1)>.01) continue;
    const dx=Math.round(x), dz=Math.round(z);
    if (!reserve(a,dx,dz)) reserve(b,-dx,-dz);
  }
  return [...ends.values()];
}

export function installParapets(builder,rig,color) {
  const graph=builder.graph;
  const pool=[];
  let revision=-1, view=-1;
  function makeRail(){
    const rail=new THREE.Group();
    rail.userData.noFrame=true;
    rail.userData.pickDisabled=true;
    rail.name='Parapet';
    const stone=makePalette(new THREE.Color(color).lerp(new THREE.Color(0xe9ce9f),.22)).material;
    const cap=makePalette(0xf8c16d).material;
    function bar(w,h,d,x,y,material) {
      const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
      part.position.set(x,y,0);
      rail.add(part);
    }
    bar(.85,.115,.088,0,.105,stone);
    bar(.86,.033,.1,0,.18,cap);
    for(const x of [-.38,.38]) bar(.112,.24,.113,x,.12,stone);
    builder.group.add(rail);
    pool.push(rail);
    return rail;
  }
  builder.animators.push(()=>{
    const index=rig.getSettledViewIndex();
    if(index===view && graph.revision===revision) return;
    view=index;
    revision=graph.revision;
    for(const rail of pool) rail.visible=false;
    if(view<0) return;
    const edges=parapetsForView(graph,rig.getViewSigns());
    edges.forEach(({node,dx,dz},i)=>{
      const rail=pool[i] || makeRail();
      const parent=builder.acts.get(node.act)?.group || builder.group;
      if(rail.parent!==parent) parent.add(rail);
      rail.visible=true;
      rail.rotation.y=dx?Math.PI/2:0;
      rail.position.copy(node.position);
      rail.position.x+=dx*.414;
      rail.position.z+=dz*.414;
    });
  });
}
