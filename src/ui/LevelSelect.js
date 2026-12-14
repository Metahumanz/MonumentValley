// Level selection grid and finale breakdown rendering.

export function formatDuration(ms) {
  const safe = Math.max(0, Math.round(ms || 0));
  const tenths = Math.floor((safe % 1000) / 100);
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export class LevelSelect {
  constructor({ levels = [], doc = globalThis.document } = {}) {
    this.levels = levels;
    this.doc = doc;
  }

  renderGrid({ summary, currentLevelId = 1, isOnTitleScreen = true, onSelectLevel } = {}) {
    const levelGrid = this.doc && this.doc.getElementById('level-grid');
    if (!levelGrid || !summary) return;
    levelGrid.innerHTML = '';
    this.levels.forEach(lvl => {
      const stat = summary.levels.find(x => x.id === lvl.id);
      const unlocked = summary.journeyCompleted || lvl.id <= (summary.maxUnlockedLevelId ?? this.levels.length);
      const statusBadge = !unlocked
        ? '<span class="level-card-lock" aria-label="未解锁"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>'
        : (stat && stat.cleared ? `<span class="level-card-time">${formatDuration(stat.timeMs)}</span>` : '');
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      if (!unlocked) {
        card.classList.add('locked');
        card.disabled = true;
        card.setAttribute('aria-disabled', 'true');
      }
      if (!isOnTitleScreen && lvl.id === currentLevelId) card.classList.add('current');
      card.style.setProperty('--accent', lvl.theme.accent);
      card.innerHTML = `
        <div class="level-badge">${String(lvl.id).padStart(2, '0')}</div>
        <div class="level-card-info">
          <h4>${lvl.title}</h4>
          <p>${lvl.subtitle}</p>
        </div>
        ${statusBadge}
      `;
      card.addEventListener('click', () => {
        if (unlocked && onSelectLevel) onSelectLevel(lvl.id);
      });
      levelGrid.appendChild(card);
    });
  }

  populateFinale(summary) {
    if (!this.doc || !summary) return;
    const complete = summary.clearedCount === summary.levels.length;
    const heading = this.doc.querySelector('#finale-modal h3');
    const desc = this.doc.querySelector('.finale-desc');
    if (heading) heading.textContent = complete ? '十章已毕' : '旅程记录';
    if (desc) desc.textContent = complete ? '十座高塔皆已走过。' : `已走过 ${summary.clearedCount} / ${summary.levels.length} 章`;
    const totalEl = this.doc.getElementById('finale-total-time');
    const fastestEl = this.doc.getElementById('finale-fastest');
    const opsEl = this.doc.getElementById('finale-ops');
    const listEl = this.doc.getElementById('finale-breakdown');

    if (totalEl) totalEl.textContent = formatDuration(summary.totalTimeMs);
    if (fastestEl) {
      fastestEl.textContent = summary.fastest
        ? `第${summary.fastest.id}章 · ${formatDuration(summary.fastest.timeMs)}`
        : '--';
    }
    if (opsEl) opsEl.textContent = `${summary.totalSteps} / ${summary.totalInteractions}`;

    if (listEl) {
      const maxMs = Math.max(1, ...summary.levels.map(x => x.timeMs || 0));
      listEl.innerHTML = summary.levels.map(item => {
        const pct = item.cleared ? Math.max(8, Math.round((item.timeMs / maxMs) * 100)) : 0;
        const timeStr = item.cleared ? formatDuration(item.timeMs) : '未完成';
        return `
          <div class="finale-row" style="--accent: ${item.accent}">
            <span class="finale-dot"></span>
            <span class="finale-name">${item.title}</span>
            <div class="finale-bar-wrap"><div class="finale-bar" style="width:${pct}%"></div></div>
            <span class="finale-time">${timeStr}</span>
          </div>
        `;
      }).join('');
    }
  }
}
