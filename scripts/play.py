"""Browser acceptance through server.py. Use CHROME_PATH or install Playwright Chromium."""
from bench import browser, open_page
from pathlib import Path
import sys

ROUTES = Path('scripts/routes.txt').read_text().splitlines()

# Locate a point on a tile or handle using the current orthographic projection.
# All game actions use real browser input. No teleportation, timer or state injection.
TARGET = """([token,touch])=>{
  const handle=token.startsWith('#');
  const id=handle?token.slice(1):token;
  const m=g.builder.mechanisms.find(x=>x.id===id);
  const point=handle?(m.handle||m.tiles[0].object).getWorldPosition(new THREE.Vector3()):g.builder.graph.pos(id);
  const center=g.worldToScreen(point);
  for(const r of [0,4,8,12,16,21,26,32]) for(let i=0;i<12;i++){
    const x=Math.round(center.x+r*Math.cos(i*Math.PI/6));
    const y=Math.round(center.y+r*Math.sin(i*Math.PI/6));
    if (document.elementFromPoint(x,y)!==g.renderer.domElement) continue;
    g.picker.updatePointer(x,y);
    const p=g.pickAtPointer(x,y,touch)?.picker;
    if(!p) continue;
    const rightHandle=p.mechanism===m && (p.kind==='handle' || !m?.handle);
    if(handle?rightHandle:p.ref?.userData?.tileId===id) return [x,y];
  }
  return null
}"""

def play(level):
    touch=level!=1
    with browser() as (chrome,url):
        p=open_page(chrome,url,*( (390,844,2) if touch else (960,600,1)), reduced=level==12)
        p.set_default_timeout(120000)
        def press(selector):
            el=p.locator(selector)
            el.tap() if touch else el.click()
        def wait():
            p.wait_for_function("""!g.ida.isMoving && !g.cameraRig._camTween &&
                !g.builder.mechanisms.some(m=>m.inTransit) && (!g.inputLocked || g.levelFlow.victoryFired)""")
        def shot(label):
            # Wait for pending paints, especially on software WebGL.
            p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
            p.screenshot(path=f'chapter-{level}-{label}.png',scale='css',timeout=120000)
        if touch:
            press('#btn-title-chapters')
            assert p.locator('.level-card').count()==12
            assert p.evaluate("[...document.querySelectorAll('.level-card')].every(c=>c.getBoundingClientRect().right<=innerWidth)")
            press(f'.level-card:nth-child({level})')
            press('#chapter-curtain')
        else:
            press('#btn-start-journey')
            p.keyboard.press('Enter')
            wait()
            p.mouse.click(4,4)
            assert p.evaluate("g.stats.steps===0 && !g.ida.isMoving")
            p.keyboard.press('r')
            p.wait_for_function('g.curtainActive')
            p.keyboard.press('Enter')
            assert p.evaluate("g.stats.steps===0 && g.stats.interactions===0")
        wait()
        assert p.evaluate("g.currentLevel.id")==level
        p.wait_for_timeout(1200)
        shot('start')
        for i,token in enumerate(ROUTES[level-1].split()):
            xy=p.evaluate(TARGET,[token,touch])
            assert xy, (token,'no pick target')
            before=p.evaluate("[g.ida.currentTileId,g.stats.interactions]")
            if touch:
                p.touchscreen.tap(*xy)
            else:
                p.mouse.click(*xy)
            wait()
            after=p.evaluate("[g.ida.currentTileId,g.stats.interactions]")
            print(level,token,xy,after,flush=True)
            if token.startswith('#'):
                assert after[1]==before[1]+1,token
            else:
                assert after[0]==token,token
            if i==4: shot('middle')
        p.wait_for_selector('#victory-modal.active')
        assert p.evaluate('g.levelFlow.victoryFired && g.getRunSummary().clearedCount===1')
        assert not p.evaluate("document.querySelector('#finale-modal').classList.contains('active')")
        shot('win')
        print('victory',p.evaluate("g.runStats[g.currentLevel.id]"),flush=True)
        assert p.evaluate("JSON.parse(localStorage.getItem('mv_run_stats_v1'))[g.currentLevel.id].cleared")
        p.reload(wait_until='domcontentloaded')
        assert p.evaluate('window.gameInstance?.getRunSummary().clearedCount') == 1, p.errors
        assert p.locator('#btn-continue-journey').is_visible()
        assert not p.errors,p.errors
        print('PASS reload',level,flush=True)

for level in map(int,sys.argv[1:] or [1,11,12]):
    play(level)
