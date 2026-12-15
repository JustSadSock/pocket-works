// Keep the six independently admitted browser journeys in one dispatch contract.
export function balanceJourneyMode(shard='all'){
 const dispatch={'2':'connected-chromium','3':'connected-webkit','4':'maritime-chromium','5':'maritime-webkit','6':'genesis-chromium','7':'genesis-webkit','8':'genesis-matched-chromium','9':'genesis-matched-webkit','10':'genesis-geography-chromium','11':'genesis-developed-chromium'};
 const mode=dispatch[shard]??shard;
 if(!['all','0','1','connected-chromium','connected-webkit','maritime-chromium','maritime-webkit','genesis-chromium','genesis-webkit','genesis-matched-chromium','genesis-matched-webkit','genesis-geography-chromium','genesis-developed-chromium','genesis-developed-webkit','genesis-living-markets-portrait-chromium','genesis-living-markets-landscape-chromium'].includes(mode))throw Error('Invalid balance journey shard');
 return mode;
}

export function commonScale(requested,...limits){const lo=Math.max(...limits.map(q=>q.minScale)),hi=Math.min(...limits.map(q=>q.maxScale));if(!limits.length||!Number.isFinite(requested)||!Number.isFinite(lo)||!Number.isFinite(hi)||lo>hi)throw Error('no common attainable camera scale');return Math.min(hi,Math.max(lo,requested));}
