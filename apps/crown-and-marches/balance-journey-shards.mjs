// Keep the six independently admitted browser journeys in one dispatch contract.
export function balanceJourneyMode(shard='all'){
 const dispatch={'2':'connected-chromium','3':'connected-webkit','4':'maritime-chromium','5':'maritime-webkit','6':'genesis-chromium','7':'genesis-webkit'};
 const mode=dispatch[shard]??shard;
 if(!['all','0','1','connected-chromium','connected-webkit','maritime-chromium','maritime-webkit','genesis-chromium','genesis-webkit'].includes(mode))throw Error('Invalid balance journey shard');
 return mode;
}
