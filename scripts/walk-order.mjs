import assert from 'node:assert/strict';

// Use the walk to the first BFS goal, not a scripted answer. A walk visits the
// support underneath the destination tile. A detent or a wait does not add a
// visit, even when the traveller moves through space on a ferry.
function support(node) {
  const name = node.world.surfaces.get(node.tile);
  assert.ok(name, 'Missing support for '+node.tile);
  return name;
}

export function auditWalkOrder(root, firstGoal) {
  assert.ok(firstGoal, 'No winning state');
  const path = [];
  for (let n = firstGoal; n.parent; n = n.parent) {
    if (n.action.to) path.push(support(n));
  }
  path.reverse();
  assert.ok(path.length, 'Empty winning walk');

  // Every winning walk (including detours and cycles) must contain the
  // reference walk as an ordered subsequence, counting repeated landings.
  // Greedy prefix matching is monotone. At a shared state a smaller matched
  // prefix can never overtake a larger one on the same suffix. Revisit a
  // state whenever that minimum falls; each minimum is bounded below by 0.
  const least = new Map([[root, 0]]);
  const queue = [{node: root, matched: 0}];
  for (const item of queue) {
    const {node, matched} = item;
    if (matched !== least.get(node) || matched === path.length) continue;
    if (node.tile === 'goal') {
      const witness = [];
      for (let p = item; p.prev; p = p.prev) witness.push(p.action);
      return {required: path.length, missing: path[matched], witness: witness.reverse()};
    }
    for (const {next, a} of node.next) {
      const count = matched + (a.to && support(next) === path[matched] ? 1 : 0);
      if (count >= (least.get(next) ?? Infinity)) continue;
      least.set(next, count);
      queue.push({node: next, matched: count, prev: item, action: a});
    }
  }
  return {required: path.length};
}
