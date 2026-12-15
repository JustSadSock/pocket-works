from pathlib import Path
root=Path(__file__).resolve().parents[2]
def replace(s,a,b):
    assert s.count(a)==1, a[:100]
    return s.replace(a,b,1)
p=root/'approved-terrain.js'
s=p.read_text()
a=s.index('  // Gameplay objectives')
b=s.index("  return ['alder-balanced",a)
annotations=s[a:b]
s=s[:a]+"  if(!deferred)paintApprovedAnnotations(ctx,state,scale);\n"+s[b:]
s=replace(s,'  if(afterRaster)afterRaster(ctx);','  const deferred=afterRaster?.(ctx)===true;')
s+='\nexport function paintApprovedAnnotations(ctx,state,scale){\n'+annotations+'}\n'
app=root/'app.js'
c=app.read_text()
c=replace(c,'import {createApprovedTerrain} from "./approved-terrain.js";','import {createApprovedTerrain,paintApprovedAnnotations} from "./approved-terrain.js";\nimport {LayeredBattlePilot} from "./research/adaptive-terrain/v54-battle-pilot.mjs";')
c=replace(c,' const renderApprovedTerrain=createApprovedTerrain(()=>{dirty=true});',' const renderApprovedTerrain=createApprovedTerrain(()=>{dirty=true});\n const layeredPilot=new URLSearchParams(location.search).get("terrainLayers")==="1"?new LayeredBattlePilot({wake:()=>{dirty=true}}):null;')
c=replace(c,'function drawFrame(){if(!state||$("battle").hidden){','function drawFrame(){if(!state||$("battle").hidden){if(layeredPilot&&layeredPilot.state!=="idle")layeredPilot.dispose();')
c=replace(c,'let geoStart=performance.now(),corner1=','let layeredFrame=null;const layerEligible=!!layeredPilot&&!!state.astra&&!studySession&&!painted&&layer.value==="normal"&&s.seed==="alder-season-15"&&s.terrain.approvedAlder===1;if(!layerEligible&&layeredPilot&&layeredPilot.state!=="idle")layeredPilot.dispose();let geoStart=performance.now(),corner1=')
c=replace(c,'afterRaster:source==="approved"?()=>terrainPipeline.draw(ctx,rect,terrainDensity(k,dpr,terrainPipeline.quality.profile)):null','afterRaster:layerEligible||source==="approved"?()=>{if(layerEligible){layeredFrame=layeredPilot.begin(ctx,{scope:battleId,rect,density:k*dpr});if(layeredFrame)return true}if(source==="approved")terrainPipeline.draw(ctx,rect,terrainDensity(k,dpr,terrainPipeline.quality.profile));return false}:null')
c=replace(c,'const local=localOcclusion&&nativePilot','const local=!layeredFrame&&localOcclusion&&nativePilot')
c=replace(c,'if(local)canvas.dataset.crownOcclusion=JSON.stringify(local.status);','if(layeredFrame){layeredPilot.finish(ctx,layeredFrame);paintApprovedAnnotations(ctx,s,k)}\n  if(local)canvas.dataset.crownOcclusion=JSON.stringify(local.status);')
c=replace(c,'if(inFootTraining()&&play?.pilot)canvas.dataset.footTrainingActors','if(layeredPilot)canvas.dataset.layeredTerrain=JSON.stringify({...layeredPilot.status,active:!!layeredFrame});else delete canvas.dataset.layeredTerrain;\n  if(inFootTraining()&&play?.pilot)canvas.dataset.footTrainingActors')
export=root/'research/adaptive-terrain/v53-export.py'
e=replace(export.read_text(),'manifest=dict(revision=revision,width=1200','manifest=dict(revision=revision,seed=m["seed"],signature=m["signature"],width=1200')
p.write_text(s);app.write_text(c);export.write_text(e)
