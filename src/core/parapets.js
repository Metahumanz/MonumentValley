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
