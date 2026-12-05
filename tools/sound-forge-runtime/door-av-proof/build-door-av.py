import json,base64,hashlib,pathlib,sys
P=pathlib.Path(__file__).resolve().parent
pins={'ledger.mjs':'110a69d04d3f16e99d4df7115f620fefd116ca7b','delivery.mjs':'b0c7c7aa2425b159636fda0b5bd5dd741564d6fd','door-marker-probe.mjs':'d5360039ed4085d84b0fa4ac2fbc3e50b7b461de','sound-family.js':'0c887891a0d43ce27d0e08056eef9d9536b9d2b3','spatial-audio.js':'d5b788c940a1020846f7c182feb9b152f53edbde'}
for n,s in pins.items():
 b=(P/n).read_bytes();assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==s,n
wav=(P/'gesture-opening.wav').read_bytes();assert hashlib.sha256(wav).hexdigest()=='9a9053d1a061232c318ba6b89a6a3a061e18c74925dbefc5b67e42d22ac773c8'
s=(P/'door-marker-probe.mjs').read_text();pred='prev<m.time&&m.time<=a';assert s.count(pred)==1
files={n:(P/n).read_text() for n in ['ledger.mjs','delivery.mjs','spatial-audio.js','sound-family.js','door-av.mjs']};files['door-marker-generated.mjs']='export function crossed(prev,a,time){const m={time};return '+pred+';}'
bootstrap='const files='+json.dumps(files,ensure_ascii=True)+';\nglobalThis.openingBytes=Uint8Array.from(atob('+json.dumps(base64.b64encode(wav).decode())+'),c=>c.charCodeAt(0)).buffer;\nconst urls={};for(const n of '+json.dumps(['ledger.mjs','delivery.mjs','spatial-audio.js','sound-family.js','door-marker-generated.mjs','door-av.mjs'])+'){let s=files[n];for(const [k,v] of Object.entries(urls))s=s.replaceAll("\'./"+k+"\'",JSON.stringify(v));urls[n]=URL.createObjectURL(new Blob([s],{type:"text/javascript"}));}await import(urls["door-av.mjs"]);'
(P/'Doorway-demo.html').write_text((P/'door-av.html').read_text().replace('/*EMBED*/',bootstrap))
