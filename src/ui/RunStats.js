// Per-level timer, step/interaction counters, and persisted run statistics.

export const RUN_STATS_KEY = 'mv_run_stats_v1';
export const JOURNEY_COMPLETED_KEY = 'mv_journey_completed_v1';

export class RunStats {
  constructor({ levels = [], freeSelect = false, storage, now = () => performance.now() } = {}) {
    this.freeSelect = freeSelect;
    this.levels = levels;
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage;
    } catch {
      this.storage = null;
    }
    this.now = now;
    this.stats = this.load();
    this.journeyCompleted = this._loadJourneyCompleted();
    this.steps = 0;
    this.interactions = 0;
    this._timerStart = null;
    this._pausedAccum = 0;
    this._pauseStartedAt = null;
  }

  load() {
    try {
      const raw = this.storage && this.storage.getItem(RUN_STATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return Object.fromEntries(Object.entries(parsed).filter(([key, value]) =>
            this.levels.some(level => String(level.id) === key) &&
            value?.cleared === true && Number.isFinite(value.timeMs) && value.timeMs >= 0
          ));
        }
      }
    } catch {}
    return {};
  }

  save() {
    try {
      if (this.storage) {
        this.storage.setItem(RUN_STATS_KEY, JSON.stringify(this.stats));
      }
    } catch {}
  }

  _loadJourneyCompleted() {
    try {
      if (this.storage && this.storage.getItem(JOURNEY_COMPLETED_KEY) === '1') return true;
    } catch {}
    return this.levels.length > 0 && this.levels.every(lvl => this.stats[lvl.id]?.cleared);
  }

  _saveJourneyCompleted() {
    try {
      if (this.storage && this.journeyCompleted) {
        this.storage.setItem(JOURNEY_COMPLETED_KEY, '1');
      }
    } catch {}
  }

  getMaxUnlockedLevelId() {
    if (!this.levels.length) return 1;
    if (this.freeSelect || this.journeyCompleted) return this.levels[this.levels.length - 1].id;
    const next = this.levels.find(lvl => !this.stats[lvl.id]?.cleared);
    return next ? next.id : this.levels[this.levels.length - 1].id;
  }

  isLevelUnlocked(levelId) {
    return this.journeyCompleted || levelId <= this.getMaxUnlockedLevelId();
  }

  reset() {
    this.stats = {};
    this.save();
  }

  resetLevelCounters() {
    this.steps = 0;
    this.interactions = 0;
    this._timerStart = null;
    this._pausedAccum = 0;
    this._pauseStartedAt = null;
  }

  recordStep() {
    this.steps += 1;
  }

  recordInteraction() {
    this.interactions += 1;
  }

  startTimer() {
    this._timerStart = this.now();
    this._pausedAccum = 0;
    this._pauseStartedAt = null;
  }

  pauseTimer() {
    if (this._timerStart !== null && this._pauseStartedAt === null) {
      this._pauseStartedAt = this.now();
    }
  }

  resumeTimer() {
    if (this._pauseStartedAt !== null) {
      this._pausedAccum += this.now() - this._pauseStartedAt;
      this._pauseStartedAt = null;
    }
  }

  getElapsedMs() {
    if (this._timerStart === null) return 0;
    const end = this._pauseStartedAt !== null ? this._pauseStartedAt : this.now();
    return Math.max(0, Math.round(end - this._timerStart - this._pausedAccum));
  }

  recordCompletion(levelId, elapsedMs) {
    const prev = this.stats[levelId] || {};
    const bestTimeMs = prev.bestTimeMs !== undefined ? Math.min(prev.bestTimeMs, elapsedMs) : elapsedMs;
    this.stats[levelId] = {
      levelId,
      timeMs: elapsedMs,
      bestTimeMs,
      steps: this.steps,
      interactions: this.interactions,
      cleared: true
    };
    this.save();
    if (!this.journeyCompleted && this.levels.length > 0 && this.levels.every(lvl => this.stats[lvl.id]?.cleared)) {
      this.journeyCompleted = true;
      this._saveJourneyCompleted();
    }
  }

  getSummary() {
    let totalTimeMs = 0;
    let totalSteps = 0;
    let totalInteractions = 0;
    let clearedCount = 0;
    let fastest = null;

    const list = this.levels.map(lvl => {
      const rec = this.stats[lvl.id];
      const timeMs = rec && rec.timeMs !== undefined ? rec.timeMs : 0;
      const cleared = !!(rec && rec.cleared);
      if (cleared) {
        clearedCount++;
        totalTimeMs += timeMs;
        totalSteps += rec.steps || 0;
        totalInteractions += rec.interactions || 0;
        if (!fastest || timeMs < fastest.timeMs) {
          fastest = { id: lvl.id, title: lvl.title, timeMs };
        }
      }
      return {
        id: lvl.id,
        title: lvl.title,
        subtitle: lvl.subtitle,
        accent: (lvl.theme && lvl.theme.accent) || '#ffa726',
        timeMs,
        bestTimeMs: rec && rec.bestTimeMs !== undefined ? rec.bestTimeMs : timeMs,
        steps: rec ? (rec.steps || 0) : 0,
        interactions: rec ? (rec.interactions || 0) : 0,
        cleared
      };
    });

    return {
      levels: list,
      clearedCount,
      journeyCompleted: this.journeyCompleted,
      maxUnlockedLevelId: this.getMaxUnlockedLevelId(),
      totalTimeMs,
      totalSteps,
      totalInteractions,
      fastest
    };
  }
}
