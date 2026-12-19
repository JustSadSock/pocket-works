import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalog} from '../audio-forge/sample-library.mjs';
const entry={id:'fixture',path:'fixture.wav',sha256:'0'.repeat(64),creator:'Fixture',license:'CC-BY-4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',approval:'research-only',attribution:'Fixture / CC BY 4.0 / modified',title:'Fixture',provenance:'Synthetic contract test',sourceUrl:'https://example.invalid/source',rightsEvidence:'Fixture',redistribution:true,tags:['test']};
test('CC BY remains excluded from the default catalog',()=>assert.throws(()=>createCatalog([entry],'.'),/rights/));
test('explicit research gate requires scope, canonical license URL, and attribution',()=>{
 assert.equal(createCatalog([entry],'.',{attributedResearch:true}).search().length,1);
 for(const e of [{...entry,attribution:''},{...entry,approval:'production'},{...entry,licenseUrl:'https://example.invalid'}])
   assert.throws(()=>createCatalog([e],'.',{attributedResearch:true}),/rights/);
 assert.equal(createCatalog([{...entry,license:'CC0-1.0'}],'.').search().length,1);
});
