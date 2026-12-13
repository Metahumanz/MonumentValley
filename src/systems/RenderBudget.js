// Pixel budget follows measured frame intervals, independently of CSS hit targets.
export class RenderBudget {
  constructor(renderer, viewport) {
    this.renderer = renderer;
    this.viewport = viewport;
    const nav = viewport?.navigator;
    this.small = nav?.hardwareConcurrency <= 4 || nav?.deviceMemory <= 4;
    this.quality = 1;
    this.slow = this.fast = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    const maxPixels = this.small ? 820000 : 1800000;
    this.ceiling = Math.min(this.viewport?.devicePixelRatio || 1,
      this.small ? 1.25 : 1.75, Math.sqrt(maxPixels / (width * height)));
    this.apply();
    this.renderer.setSize(width, height);
  }

  apply() {
    this.renderer.setPixelRatio(Math.min(this.ceiling, Math.max(.65, this.ceiling * this.quality)));
  }

  sample(dt) {
    if (!dt || this.viewport?.document?.hidden) return;
    this.slow = dt > .038 ? this.slow + 1 : 0;
    this.fast = dt < .020 ? this.fast + 1 : 0;
    // Hysteresis prevents reallocating buffers after a single loading spike.
    if (this.slow >= 6 && this.quality > .4) {
      this.quality = Math.max(.4, this.quality - .3);
    } else if (this.fast >= 180 && this.quality < 1) {
      this.quality = Math.min(1, this.quality + .15);
    } else return;
    this.slow = this.fast = 0;
    this.apply();
  }
}
