// Explicit research candidate; production worker keeps its existing default.
// Map/render integration owns snapshot creation. No renderer data is needed
// by Astra, and no permissive fallback is allowed for an invalid snapshot.
export const ASTRA_VII_PROFILE=Object.freeze({
 livingFormations:'extraction',humanFactor:'defensivePanic',
 physiology:'reserveRelief',adaptiveTurn:true,exhaustion:true,
 regrouping:true,terrainPhysics:'individualPassage'
});
export function integratedAstraProfile(physicalSnapshot){
 if(!physicalSnapshot||![1,2].includes(physicalSnapshot.schema)||physicalSnapshot.units!=='metres'||!Array.isArray(physicalSnapshot.objects))
  throw Error('Astra integration requires a versioned physical snapshot');
 return {...ASTRA_VII_PROFILE,physicalSnapshot};
}
