'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

const read = file => fs.readFileSync('dist/' + file, 'utf8');
const inventory = JSON.parse(read('data/investments.json'));
const { corridors } = JSON.parse(read('data/reference.json'));
const world = JSON.parse(read('assets/world.json'));
assert.ok(world.countries && world.disputed, 'Both boundary layers are required');
assert.ok(inventory.length && corridors.length, 'Empty atlas');
const ids = new Set();
const stages = new Set(['Financed', 'Construction', 'Completed']);
const types = new Set(['Railway','Highway','Seaport','Border post','Dry port','Bridge','Logistics']);
corridors.forEach((c, i) => assert.equal(c.i, i+1, 'Corridor order matters to map lookups'));
for (const p of inventory) {
  assert.ok(p.id && !ids.has(p.id), 'Missing or repeated ID ' + p.id);
  ids.add(p.id);
  assert.ok(p.name && types.has(p.type), p.id + ' missing name or type');
  assert.ok(p.c.length && p.c.every(n => corridors[n-1]?.i === n), p.id + ' corridor');
  assert.ok(p.xy.length && p.xy.every(([x,y]) =>
    Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 180 && Math.abs(y) <= 90), p.id + ' location');
  assert.ok(p.events.length && p.events.every(([year,stage],i) =>
    Number.isInteger(year) && year >= 2016 && year <= 2026 && stages.has(stage) &&
    (!i || year >= p.events[i-1][0])), p.id + ' chronology');
  assert.ok(p.sources.length && p.sources.every(([,url]) =>
    ['https:', 'http:'].includes(new URL(url).protocol)), p.id + ' source');
}
for (const [,file] of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^(https?:|data:|#)/.test(file)) continue;
  assert.ok(!file.startsWith('/') && fs.existsSync('dist/' + file), 'Missing relative asset ' + file);
}
console.log(inventory.length + ' records across ' + corridors.length + ' corridors checked.');
