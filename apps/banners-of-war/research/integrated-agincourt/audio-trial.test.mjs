import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudioTrial,volumeFromStorage} from './audio-trial.js';
const KEY='pocket-works:banners-of-war:audio-volume:v1';
const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
function installStorage(value,missing=false){const values=new Map();if(!missing)values.set(KEY,String(value));globalThis.localStorage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,v)=>values.set(key,String(v))};return values}
function restoreGlobals(){if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else delete globalThis.document}
test('missing, malformed and out-of-range volume use 0.7; explicit zero remains silent',()=>{try{installStorage('',true);assert.equal(volumeFromStorage(),.7);for(const value of ['', '   ', 'not-a-number', 'NaN', 'Infinity', '-0.1', '-0', '1.01', '0x0']){installStorage(value);assert.equal(volumeFromStorage(),.7,value)}installStorage('0');assert.equal(volumeFromStorage(),0);installStorage('.35');assert.equal(volumeFromStorage(),.35);installStorage('1.0');assert.equal(volumeFromStorage(),1)}finally{restoreGlobals()}});
test('valid slider preference persists and is restored by a new session',()=>{try{const values=installStorage('0.35');const status={},button={setAttribute(){}},slider={value:'',oninput:null};globalThis.document={activeElement:null,getElementById:id=>({'bow-audio-status':status,'bow-audio-toggle':button,'bow-audio-volume':slider}[id]||null)};const first=createAudioTrial();assert.equal(first.stats().volume,.35);first.bind();slider.value='0.55';slider.oninput();assert.equal(values.get(KEY),'0.55');assert.equal(createAudioTrial().stats().volume,.55)}finally{restoreGlobals()}});
