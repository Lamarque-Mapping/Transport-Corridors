'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {fundingMerge}=require('../dist/funding.js');
const readData=name=>JSON.parse(fs.readFileSync('dist/data/'+name+'.json','utf8'));
const projects=readData('investments'),ref=readData('reference'),extra=readData('funding-additions'),checks=readData('funding-checks'),evidence=readData('project-checks');
const original=new Map(projects.map(p=>[p.id,ref.money[p.id].map(f=>[f.currency,f.value,f.comparable])]));
fundingMerge(projects,ref,checks,extra,evidence);
const rows=Object.values(ref.money).flat();
assert.equal(projects.length,895);
assert.equal(new Set(rows.map(f=>f.claim)).size,1760);
assert(rows.every(f=>f.claim && f.urls.length && f.where));
assert.equal(projects.filter(p=>p.fundingStatus==='Supported figure').length,305);
assert.equal(projects.filter(p=>p.fundingStatus==='Best figure qualified').length,415);
assert.equal(projects.filter(p=>p.fundingStatus==='Awaiting resolution').length,2);
assert.equal(ref.money['6W22'].some(f=>f.comparable),false);
for(const edition of ['Africa', 'North_Africa', 'West_Africa', 'Central_Africa', 'East_Africa', 'Southern_Africa']){
 const path='downloads/African_Trade_Corridors_'+edition+'.xlsx';
 assert.equal(fs.readFileSync('dist/'+path).subarray(0,2).toString(),'PK');
 for(const script of ['funding','app'])assert(fs.readFileSync('dist/'+script+'.js','utf8').includes(path));
}
assert.equal(rows.length,1760);
assert.equal(rows.filter(f=>f.added).length,820);
assert.equal(new Set(rows.map(f=>f.key)).size,rows.length);
for(const [status,n] of Object.entries({Supported:674,Qualified:1074,Pending:0,Unresolved:12})){
 assert.equal(rows.filter(f=>f.status===status).length,n,status);
}
assert.equal(projects.filter(p=>p.money.length).length,722);
assert.equal(projects.filter(p=>ref.money[p.id].some(f=>['Supported','Qualified'].includes(f.status))).length,720);
assert.equal(projects.filter(p=>p.sharedFunding).length,18);
assert.equal(projects.flatMap(p=>p.roleChecks).length,729);
assert.equal(projects.flatMap(p=>p.fundingNotes).length,80);
assert.equal(projects.filter(p=>p.stageReview).length,4);
assert.equal(rows.filter(f=>f.comparable).length,102);
const ids=new Set(projects.map(p=>p.id));
for(const p of projects){
 const src=new Set(p.sources.map(s=>s[1]));
 const a=ref.money[p.id];
 assert.equal(p.money.length,a.length);
 assert(a.filter(f=>f.comparable).length<=1);
 assert.deepEqual(a.filter(f=>!f.added).map(f=>[f.currency,f.value]),original.get(p.id).map(r=>r.slice(0,2)));
 if(p.sharedFunding)assert(ids.has(p.sharedFunding.id));
 for(const [j,f] of a.entries()){
  assert(f.value>0&&Number.isFinite(f.value)&&f.currency&&f.text&&f.note,p.id);
  if(f.status!=='Pending')assert(f.where&&f.urls.length,p.id+' source');
  for(const u of f.urls)assert(src.has(u)&&['https:','http:'].includes(new URL(u).protocol));
  if(f.added)assert(!f.comparable&&f.limit&&f.scope&&['Supported','Qualified'].includes(f.status));
  if(f.comparable)assert(original.get(p.id)[j][2]&&f.match==='exact'&&['Supported','Qualified'].includes(f.status));
  const rates=ref.rates.rates;
  if(rates[f.currency])assert(Math.abs(f.usd-f.value*rates.USD/rates[f.currency])<0.011,f.key+' USD');
  else assert.equal(f.usd,null);
 }
}
assert.equal(ref.money['7N11'].filter(f=>f.currency==='USD'&&f.value===10000000).length,3);
assert.equal(ref.money['11W01'].find(f=>f.basis==='Reported payments to date').value,55000000000);
assert(ref.money['4E15'][0].text.includes('cumulative'));
assert(!JSON.stringify(projects.find(p=>p.id==='6W26')).includes('record GHS 12 million in additions'));
assert(!JSON.stringify(projects.find(p=>p.id==='3W09')).includes('No separate rail allocation identified.'));
console.log('Verified funding, comparison, cited sources, participants and project checks for '+projects.length+' investments.');
