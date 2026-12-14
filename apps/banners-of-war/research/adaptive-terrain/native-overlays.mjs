// Keep every native object in a single ordered, device-resolution layer.
// Call strictly after the base and all adaptive/parent tile passes.
import {drawAlderRoad} from "../../alder-road.js";
import {drawBridge} from "../../bridge-art.js";
import {drawCroftHouses} from "../../croft-paint.js";
export function drawNativeTerrainOverlays(ctx,s,k,clip,riverX){
 drawAlderRoad(ctx,s,k,riverX);
 drawBridge(ctx,s.terrain.roadCrossing,k,clip);
 drawCroftHouses(ctx,s.terrain.crofts,k,clip);
}
