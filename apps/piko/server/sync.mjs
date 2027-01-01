import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./module.ts', import.meta.url);
const core = await readFile(new URL('../rules.js', import.meta.url), 'utf8');
const marker = '// BEGIN SHARED RULES';
const [room, old] = (await readFile(file, 'utf8')).split(marker);
if (old === undefined) throw Error('Rules marker missing');
await writeFile(file, room + marker + '\n' + core);
