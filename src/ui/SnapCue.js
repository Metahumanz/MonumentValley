// Follow the selected control without intercepting pointer input.
export class SnapCue {
  constructor(container) {
    this.ring = document.createElement('div');
    this.ring.className = 'snap-ring';
    this.ring.hidden = true;
    this.ring.setAttribute('aria-hidden', 'true');
    container.appendChild(this.ring);
    this.point = new THREE.Vector3();
  }

  update(gesture, orbit, picker, accent) {
    const m = gesture?.mechanism;
    if (!orbit && !m?.dragging) {
      if (!this.ring.hidden) this.ring.hidden = true;
      return;
    }

    const turn = orbit || m.turn;
    if (accent !== this.accent) {
      this.accent = accent;
      this.ring.style.setProperty('--snap-accent', accent);
    }
    const ready = !!gesture.snap;
    const anchor = orbit ? gesture.picker?.detent?.cap
      : (turn ? m.handle : m.handle?.children[0]) || m.tiles[0]?.object;
    const rect = picker.domElement.getBoundingClientRect();
    const p = anchor ? anchor.getWorldPosition(this.point).project(picker.camera) : null;
    const x = p ? (1 + p.x) * rect.width / 2 : gesture.lastX - rect.left;
    const y = p ? (1 - p.y) * rect.height / 2 : gesture.lastY - rect.top;
    const units = rect.height * picker.camera.zoom / (picker.camera.top - picker.camera.bottom);
    const radius = Math.max(23, (orbit ? .75 : turn ? .6 : .36) * units + 5);
    if (this.ring.hidden) this.ring.hidden = false;
    this.ring.classList.toggle('ready', ready);
    this.ring.style.transform = `translate(${x}px,${y}px) scale(${radius / 30})`;
  }
}
