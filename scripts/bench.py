"""Run from the root with Python Playwright and a WebGL-capable Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, subprocess, sys, time, socket, contextlib

@contextlib.contextmanager
def browser():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    server = subprocess.Popen([sys.executable,'-B','server.py','--no-browser','--port',str(port)],stdout=subprocess.DEVNULL)
    try:
        with sync_playwright() as pw:
            chrome = pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),
                args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            print(chrome.version, flush=True)
            yield chrome, f'http://127.0.0.1:{port}/'
            chrome.close()
    finally:
        server.terminate()
        server.wait()

def open_page(chrome,url,w,h,dpr,rate=1,reduced=False):
    page = chrome.new_page(viewport=dict(width=w,height=h),is_mobile=w<500,has_touch=w<500,
                           device_scale_factor=dpr,reduced_motion='reduce' if reduced else 'no-preference')
    page.errors = []
    page.on('pageerror',lambda e: page.errors.append(str(e)))
    if rate > 1:
        page.context.new_cdp_session(page).send('Emulation.setCPUThrottlingRate',{'rate':rate})
    page.set_default_timeout(120000)
    page.goto(url)
    page.wait_for_function("window.gameInstance !== undefined",timeout=120000)
    page.evaluate("window.g=window.gameInstance; void 0")
    return page

if __name__ == '__main__':
    for profile in [(960,600,1,1),(390,844,2,4)]:
        with browser() as (chrome,url):
            page=open_page(chrome,url,*profile)
            page.locator('#btn-start-journey').click()
            page.keyboard.press('Enter')
            print('started',profile,flush=True)
            print(profile,page.evaluate("""async () => {
              const times = [];
              const canvas=g.renderer.domElement;
              for(let i=0;i<39;i++){
                const now=await new Promise(requestAnimationFrame);
                if(i>=14) times.push(now);
              }
              const delta=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b);
              const m=g.builder.mechanisms.find(x=>x.id==='corner_arm');
              let count=0;
              const graph=g.builder.graph, refresh=graph.refresh.bind(graph);
              graph.refresh=()=>{count++;refresh()};
              m.beginDrag();
              const a=performance.now();
              for(let i=0;i<200;i++)m.dragBy(i*.01);
              const ms=performance.now()-a;
              m.cancelDrag();
              return {canvas:[canvas.width,canvas.height], median:delta[11],p95:delta[22],
                fps:24000/(times.at(-1)-times[0]),calls:g.renderer.info.render.calls,
                refreshes:count,dragMs:ms}
            }"""),page.errors,flush=True)
            assert not page.errors
