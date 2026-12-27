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

// Preserve traceability across the map, the cost comparison and GIS export.
const {money,review,rates}=JSON.parse(read('data/reference.json'));
const roadIds=new Set(corridors.flatMap(c=>c.roadKey.map(row=>row[0])));
const sections=new Set(corridors.flatMap(c=>c.secs.map(row=>row[0])));
const represented=new Set(inventory.flatMap(p=>p.secs));
const empty=[...sections].filter(s=>!represented.has(s));
assert.deepEqual(empty.sort(),Object.keys(review.sections).sort(),'Update the review when a section is filled');
assert.deepEqual([...ids].sort(),Object.keys(money).sort());
for(const c of corridors)for(const [id,,parts,secs] of c.roadKey){
  assert(parts.every(n=>c.roads[n]?.length>=2)&&secs.every(s=>sections.has(s)),id);
}
for(const p of inventory){
  const key=p.road||p.rail||p.facility;
  assert.ok(key?.form && key.location,p.id+' location');
  if(['Highway','Bridge'].includes(p.type))assert(p.road?.tags.length,p.id);
  if(p.type==='Railway')assert(p.rail?.tags.length,p.id);
  assert((p.road?.links||[]).every(k=>roadIds.has(k)),p.id+' alignment');
  const links=new Set(p.sources.map(s=>s[1]));
  // Historic rail locations have their own source register, separate from works evidence.
  for(const u of p.rail?.places||[])assert(["http:","https:"].includes(new URL(u).protocol),p.id+" location source");
  for(const u of [...key.refs||[],...p.road?.places||[],...p.audit?.urls||[]])assert(links.has(u),p.id+' citation '+u);
  const a=money[p.id];
  assert(a.filter(f=>f.comparable).length<=1,p.id+' overlapping values');
  assert.equal(new Set(a.map(f=>f.field)).size,p.money.length,p.id);
  for(const f of a){
    assert.equal(f.text,p.money[f.field],p.id+' original amount');
    if(f.comparable)assert(f.kind==='Project cost'&&Math.abs(f.usd-f.value*rates.rates.USD/rates.rates[f.currency])<0.011,p.id+' exchange rate');
  }
}
assert(fs.statSync('dist/downloads/African_Corridors_Stage_19_Data.zip').size>0);
console.log(roadIds.size+' road links and '+inventory.filter(p=>money[p.id].some(f=>f.comparable)).length+' cost comparisons checked.');
