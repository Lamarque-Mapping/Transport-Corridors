'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

const read = file => fs.readFileSync('dist/' + file, 'utf8');
for (const file of ['index.html','app.js']) {
  assert.doesNotMatch(read(file), /\b(?:evidence|open)\s+gaps?\b/i, 'Keep section labels neutral in ' + file);
}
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
const contact = 'mailto:hugh.lamarque@gmail.com?subject=African%20trade%20corridors';
assert.equal(read('index.html').split('href="' + contact + '"').length,2,'Expected one email link');
for (const [,file] of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (file===contact) continue;
  if (/^(https?:|data:|#)/.test(file)) continue;
  assert.ok(!file.startsWith('/') && fs.existsSync('dist/' + file.split('?')[0]), 'Missing relative asset ' + file);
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

// Participant identity, delivery follow-up and corridor comparison integrity.
const {sparse} = JSON.parse(read('data/reference.json'));
const counts = new Map([...sections].map(s=>[s,inventory.filter(p=>p.secs.includes(s)).length]));
for(const [id,n] of counts) if(n<2)assert.equal(sparse[id]?.count,n,id+' coverage');
for(const [id,o] of Object.entries(sparse))assert(counts.get(id)===o.count && o.count<2 && o.note,id+' review');
for(const p of inventory){
  const links=new Set(p.sources.map(s=>s[1]));
  for(const a of p.attributions||[]){
    assert.equal(a.id,p.id);
    assert.deepEqual(p[a.role][a.index].slice(0,3),[a.name,a.origin,a.group],p.id+' attribution');
    assert(a.reason && a.urls.length && a.urls.every(u=>links.has(u)),p.id+' origin sources');
  }
  assert.equal(p.originStatus==='Both roles identified',
    ['fund','build'].every(role=>p[role].some(x=>x[1] !== 'Unconfirmed')),p.id+' paired origins');
  for(const role of ['fund','build'])assert(p.affiliations[role].length,p.id+' host classification');
  if(p.facility?.revised)assert(p.facility.urls.length && p.facility.urls.every(u=>links.has(u)),p.id+' place sources');
  if(p.followup){
    const a=p.followup;
    assert(a.previousYear<=2023 && a.previousStage!=='Completed',p.id+' review scope');
    assert(a.note && a.urls.every(u=>links.has(u)),p.id+' review evidence');
    assert.deepEqual(p.events.at(-1).slice(0,2),[a.currentYear,a.currentStage],p.id+' latest milestone');
    for(const ev of a.events)assert(p.events.some(e=>JSON.stringify(e)===JSON.stringify(ev)),p.id+' milestone');
  }
  assert(new Set(p.c).size===p.c.length && p.c.every(n=>corridors[n-1]?.i===n),p.id+' route membership');
}
const combined=inventory.filter(p=>p.c.includes(16)||p.c.includes(17));
const shared=combined.filter(p=>p.c.includes(16)&&p.c.includes(17));
assert.equal(combined.length+shared.length,[16,17].reduce((n,c)=>n+inventory.filter(p=>p.c.includes(c)).length,0));
const download='downloads/African_Corridors_Stage_91_Data.zip';
assert(read('app.js').includes(download) && fs.statSync('dist/'+download).size>0,'Missing current data pack');
console.log(inventory.filter(p=>p.followup).length+' follow-ups, '+Object.keys(sparse).length+' sections and '+combined.length+' distinct Northern and Central investments checked.');

const rechecked=inventory.filter(p=>p.extraEvidence);
assert.equal(rechecked.length,635);
assert.equal(new Set(rechecked.map(p=>p.extraEvidence.batch)).size,35);
for(const p of inventory){
  assert(p.fundGap && p.buildGap,p.id+' role coverage');
  if(!p.extraEvidence)continue;
  const a=p.extraEvidence;
  assert(a.note && a.urls.length && a.urls.every(u=>p.sources.some(z=>z[1]===u)),p.id+' review missing evidence');
  if(a.status==='Pending')assert(a.next && !p.build.length && !a.baselineOnly,p.id+' tender basis');
}
const both=inventory.filter(p=>p.originStatus==='Both roles identified');
assert.equal(both.length,549);
assert.equal(both.filter(p=>[...p.fund,...p.build].every(z=>z[1]!=='Unconfirmed')).length,524);
assert.equal(inventory.filter(p=>p.fund.length&&p.build.length).length,575);
assert.equal(inventory.filter(p=>p.money.length).length,586);
console.log('Checked participant review, linked sources and counts.');

const checked=kind=>inventory.filter(p=>p.checks40?.some(r=>r.category===kind));
const crossings=checked('borders'),older=checked('status');
assert.equal(new Set([...crossings,...older]).size,125);
assert.equal(crossings.length,70);
assert.equal(older.length,63);
assert.equal(new Set(crossings.map(p=>p.border.crossingId)).size,50);
assert.equal(crossings.filter(p=>p.border.operation==='Unknown').length,49);
assert.equal(checked('route').length,15);
assert.equal(checked('route').filter(p=>(p.road||p.rail).form==='Route').length,2);
assert.equal(checked('costs').length,16);
assert.equal(checked('costs').filter(p=>money[p.id].some(f=>f.comparable)).length,3);
assert.equal(Object.values(money).flat().filter(f=>f.comparable).length,126);
assert.equal(money['6S13'][0].comparable,false);
assert.equal(inventory.flatMap(p=>p.events).length,1260);
assert.equal(inventory.filter(p=>p.checks40).length,389);
const reviews40=inventory.flatMap(p=>p.checks40||[]);
assert.equal(reviews40.length,470);
assert.equal(reviews40.filter(r=>r.next==='2027-01-31').length,8);
assert.equal(reviews40.filter(r=>r.next==='2027-03-31').length,49);
for (const p of inventory) for(const r of p.checks40||[]){
  assert(r.note && r.decision && r.date && r.mode && r.urls.length && r.urls.every(u=>p.sources.some(z=>z[1]===u)),p.id+' review trail');
  if(r.next&&p.id!=="3N09")assert.equal(p.extraEvidence.next,r.next);
}
for (const deepLink of ['#journeys','#origins','#crossings','#dates','#costs'])
  assert(read('app.js').includes(deepLink),'Missing link '+deepLink);
console.log('Verified reviewed investments, paired crossings, milestone dates and exclusions.');

// Preserve distinctions between a participant, an award and a historical location.
const recent=inventory.flatMap(p=>p.checks50||[]);
assert.equal(recent.length,127);
assert.equal(inventory.filter(p=>p.checks50?.length).length,122);
for(const [stage,n] of [[42,15],[43,18],[44,18],[45,70],[48,6]])
  assert.equal(recent.filter(r=>r.stage===stage).length,n);
for(const p of inventory){
  assert(p.priority,p.id+' evidence queue');
  for(const r of p.checks50||[]){
    assert(r.note && r.decision && r.date && r.mode && r.urls.length &&
        r.urls.every(u=>p.sources.some(z=>z[1]===u)),p.id+' field review');
  }
  assert.equal(!!p.rail50,p.type==='Railway',p.id+' railway classification');
  assert.equal(!!p.borderEvidence,crossings.includes(p),p.id+' operating evidence');
}
assert.equal(inventory.filter(p=>p.priority==='All listed origins').length,524);
assert.equal(inventory.find(p=>p.id==='10S16').build.length,0,'Concession alone cannot identify builder');
assert.deepEqual(inventory.find(p=>p.id==='11E10').events.map(e=>e[0]),[2020,2020,2022]);
const groups=new Map();
for(const p of crossings){
  const k=p.border.crossingId;
  if(groups.has(k))assert.equal(groups.get(k),p.borderEvidence,k+' service classification');
  groups.set(k,p.borderEvidence);
}
for(const [label,n] of [['Operation reported',12],['Joint site or pilot',4],['Deployment limits',5],['Unverified',29]])
  assert.equal([...groups.values()].filter(v=>v===label).length,n,label);
const railIds=new Set(corridors.flatMap(c=>c.railKey.map((row,i)=>c.code+'-'+(i+1))));
const rails=inventory.filter(p=>p.rail50);
const aligned=rails.filter(p=>p.rail50.archive.length);
const selectedLinks=new Set(aligned.flatMap(p=>p.rail50.archive));
assert.equal(railIds.size,228);
assert.equal(rails.length,104);
assert.equal(aligned.length,42);
assert.equal(selectedLinks.size,77);
for(const k of selectedLinks)assert(railIds.has(k),k+' historical railway link');
assert.equal(Object.values(money).flat().length,938);
for(const route of ['#railways','#copperbelt'])assert(read('app.js').includes(route),'Missing link '+route);
console.log('Verified railway geography, evidence queue, crossing groups and 127 additional review decisions.');

// Keep per-investment review evidence aligned with the previous edition.
const finalPass=inventory.flatMap(p=>p.checks80||[]);
assert.equal(finalPass.length,114);
assert.equal(inventory.filter(p=>p.checks80).length,114);
const newlyPaired=finalPass.filter(r=>r.gained);
assert.equal(newlyPaired.length,36);
assert.equal(newlyPaired.filter(r=>r.mode==='Document check').length,28);
assert.equal(newlyPaired.filter(r=>r.mode==='Indexed evidence').length,8);
for(const [i,n]of [9,11,12,7,9,9,10,11,10,9,6,11].entries())
  assert.equal(finalPass.filter(v=>v.stage===i+52).length,n,'Review '+(i+52));
const hosts=p=>p.country.split(' · ');
assert.equal(new Set(inventory.flatMap(hosts)).size,48);
assert.equal(inventory.filter(p=>hosts(p).length>1).length,69);
assert.equal(inventory.flatMap(hosts).length,965);
for(const p of inventory){
 for(const r of p.checks80||[]){
  assert.equal(r.current,p.previous91||p.priority,p.id+' review outcome');
  assert.equal(r.gained,r.stage<=60&&['All listed origins','Both roles, partial origins'].includes(r.current),p.id+' change of origin');
  assert(r.decision && r.note && r.mode && r.urls.length && r.urls.every(u=>p.sources.some(z=>z[1]===u)),p.id+' review source');
 }
}
for(const [k,n] of [['fund',275],['build',488]])assert.equal(new Set(inventory.flatMap(p=>p[k].map(a=>a[0]))).size,n,k+' names');
assert.equal(inventory.filter(p=>p.extraEvidence?.next).length,56);
assert.equal(inventory.find(p=>p.id==='3N09').extraEvidence.next,undefined);
for(const id of ['3E28','11E09'])assert.equal(inventory.find(p=>p.id===id).priority,'In-house delivery');
for(const id of ['6S01','5W07'])assert.equal(inventory.find(p=>p.id===id).build.length,0);
for(const id of ['6S13','7E03'])assert(inventory.find(p=>p.id===id).build.every(a=>a[1]==='Unconfirmed'));
for(const name of ['countries','organisations','research'])
  assert(read('app.js').includes('#'+name)&&read('app.js').includes(name+'80'),'Missing analysis view '+name);
console.log('Verified profile data, 114 new decisions and scope controls.');


// Section decisions must match the actual investment-to-section joins.
assert.equal(ids.size,896);
assert.equal(sections.size,142);
assert.deepEqual(empty.sort(),['03.1','SX3.2']);
assert.equal([...counts.values()].filter(n=>n===1).length,12);
assert.equal(review.sectionReview.length,5);
assert.equal(new Set(review.sectionReview.map(d=>d.id)).size,5);
const additions=inventory.filter(p=>p.sectionCheck);
assert.equal(additions.length,4);
for(const d of review.sectionReview){
 assert.equal(corridors[d.route-1].name,d.corridor);
 assert(d.note && d.next && d.result && d.urls.length===d.labels.length);
 for(const u of d.urls)assert.equal(new URL(u).protocol,'https:');
 assert.equal(counts.get(d.id),d.added?1:0);
 if(d.added)assert(additions.some(p=>p.id===d.added && p.secs.includes(d.id)));
 else assert.equal(d.note,review.sections[d.id].note);
}
for(const p of additions){
 assert(p.sectionCheck.urls.every(u=>p.sources.some(z=>z[1]===u)));
 assert(p.c.every(i=>corridors[i-1].secs.some(s=>p.secs.includes(s[0]))));
 assert(!money[p.id].some(f=>f.comparable));
 assert.equal(p.priority,'All listed origins');
}
assert.equal(inventory.length-both.length,347);
assert(read('app.js').includes("'#evidence':'Evidence'"));
console.log('Verified four investments, five gap decisions, 140 represented sections and two undated cases.');


// Separate a relationship on one package from membership in a larger project.
const reviewBatch91=inventory.flatMap(p=>p.reviews91||[]);
assert.equal(reviewBatch91.length,517);
assert.equal(inventory.filter(p=>p.reviews91).length,441);
assert.equal(inventory.filter(p=>p.award91||p.reviews91?.some(r=>r.changes)).length,46);
assert.equal(reviewBatch91.filter(r=>r.gained).length,6);
assert.equal(inventory.filter(p=>p.costScreen91).length,459);
assert.equal(inventory.filter(p=>p.award91).length,10);
assert.equal(inventory.filter(p=>p.service91).length,70);
for(const [k,n] of [[82,54],[83,157],[84,171],[85,10],[86,11],[87,30],[88,14],[90,70]])
 assert.equal(reviewBatch91.filter(r=>r.stage===k).length,n,'Stage '+k);
for(const p of inventory){
 const notes=p.reviews91||[];
 assert.equal(notes.length,new Set(notes.map(t=>t.stage)).size,p.id+' repeated assessment');
 for(const t of notes){
  assert.ok(t.note&&t.decision&&t.date&&t.mode&&t.urls.length&&t.urls.every(u=>p.sources.some(z=>z[1]===u)),p.id+' source');
  if(t.gained)assert.ok(both.includes(p));
 }
 if(p.award91){
  const a=p.award91;
  assert.ok(a.lot&&a.agency&&a.instrument&&a.scope&&a.refs.length&&a.refs.every(u=>p.sources.some(z=>z[1]===u)),p.id+' works package');
  for(const [role,names] of [['fund',a.funders],['build',a.builders]])assert.ok(names.length&&names.every(n=>p[role].some(x=>x[0]===n)),p.id+' '+role);
 }
 if(p.service91)assert(p.border&&p.service91.direction&&p.service91.asOf&&p.service91.freight&&p.service91.facilities.every(id=>ids.has(id)),p.id+' service');
}
const improved91=inventory.filter(p=>p.reviews91?.some(r=>r.changes?.includes('geometry')));
assert.equal(improved91.length,13);
assert.equal(improved91.filter(p=>p.type==='Railway'&&p.xy.length>1).length,7);
assert.equal(improved91.filter(p=>p.type==='Highway'&&p.xy.length>1).length,6);
assert.equal(inventory.find(p=>p.id==='4W33').xy.length,1);
assert.deepEqual(inventory.find(p=>p.id==='81W03').events.at(-1).slice(0,2),[2022,'Completed']);
assert.equal(Object.values(JSON.parse(read('data/reference.json')).sparse).filter(x=>x.check91?.urls?.length).length,14);
for(const [a,b,n,overlap] of [[16,17,145,27],[20,42,32,0]]){
 const ps=inventory.filter(p=>p.c.includes(a)||p.c.includes(b));
 assert.equal(ps.length,n);assert.equal(ps.filter(p=>p.c.includes(a)&&p.c.includes(b)).length,overlap)
}
console.log('Verified 517 assessments, documented works packages, updated alignments, freight reports and both corridor briefings.');


// Apply current evidence to a fresh copy after validating the historical atlas.
require('./check-funding.js');
