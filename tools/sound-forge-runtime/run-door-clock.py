"""Run a real Chromium scene, without network navigation; reuse pinned baseline modules."""
import argparse, hashlib, json, pathlib
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
PINS={'ledger.mjs':'110a69d04d3f16e99d4df7115f620fefd116ca7b','delivery.mjs':'b0c7c7aa2425b159636fda0b5bd5dd741564d6fd','door-marker-probe.mjs':'d5360039ed4085d84b0fa4ac2fbc3e50b7b461de','door-marker-scenario.json':'4f206e002553595357068546fe80a249ad611a45'}
def main(out,chromium):
    for name,pin in PINS.items():
        b=(HERE/name).read_bytes(); assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==pin
    source=(HERE/'door-marker-probe.mjs').read_text()
    request=source[source.index('function request('):source.index('function animationAt(')]
    mock=source[source.index('class JournalPlayer{'):source.index('function harness(')]
    predicate='prev<m.time&&m.time<=a'; assert source.count(predicate)==1
    shared="const c=globalThis.fixtureConfig;const U=c.unitsPerSecond;const markers=c.markers;const familyMap=new Map(markers.map(m=>[m.family,m]));const assert=v=>{if(!v)throw Error('mock assertion')};\n"+request+mock+'\nfunction crossed(prev,a,time){const m={time};return '+predicate+';}\nexport {request,JournalPlayer,crossed};\n'
    html=(HERE/'door-clock.html').read_text().split('<script type="module"')[0]
    files={name:(HERE/name).read_text() for name in ['ledger.mjs','delivery.mjs','door-clock.mjs']};files['door-clock-generated.mjs']=shared
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=chromium,args=['--no-sandbox']);page=browser.new_page(viewport={'width':800,'height':600});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(html)
        page.evaluate('''async ({files,config})=>{globalThis.fixtureConfig=config;const urls={};for(const name of ['ledger.mjs','delivery.mjs','door-clock-generated.mjs','door-clock.mjs']){let s=files[name];for(const [k,v] of Object.entries(urls))s=s.replaceAll("'./"+k+"'",JSON.stringify(v));urls[name]=URL.createObjectURL(new Blob([s],{type:'text/javascript'}));}await import(urls['door-clock.mjs']);}''',{'files':files,'config':json.loads((HERE/'door-marker-scenario.json').read_text())})
        result=page.evaluate('window.runQualification()');assert not errors,errors
        result['browserVersion']=browser.version;result['sourcePins']=PINS;result['pageErrors']=errors;browser.close()
    out.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');print(json.dumps(result['summary'],indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);p.add_argument('--chromium',default='/usr/bin/chromium');a=p.parse_args();main(a.out,a.chromium)
