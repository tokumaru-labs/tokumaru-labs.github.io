import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {series,summary,validate,csv,windowsDownloads} from '../stats/model.mjs';
const asset=(id,count,created='2026-10-01T00:00:00Z')=>({id,count,created_at:created});
const sample=(day,assets,status='ok')=>({observed_at:`2026-10-${day}T15:17:00Z`,products:{p:{status,total:status==='ok'?assets.reduce((n,a)=>n+a.count,0):null,assets}}});
const history=(...snapshots)=>({schema:1,snapshots});
test('first cumulative value is a baseline, not new downloads',()=>assert.equal(series(history(sample(24,[asset(1,6)])),'p')[0].delta,null));
test('ordinary growth and true zero change',()=>{const rows=series(history(sample(24,[asset(1,6)]),sample(25,[asset(1,9)]),sample(26,[asset(1,9)])),'p');assert.deepEqual(rows.map(r=>r.delta),[null,3,0]);});
test('failure stays missing and recovery spans the gap',()=>{const rows=series(history(sample(24,[asset(1,6)]),sample(25,[],'unavailable'),sample(27,[asset(1,10)])),'p');assert.equal(rows[1].total,null);assert.equal(rows[2].delta,4);assert.match(rows[2].note,/複数日/);});
test('new release since prior observation adds only its counter',()=>{const rows=series(history(sample(24,[asset(1,6)]),sample(25,[asset(1,8),asset(2,3,'2026-10-25T01:00:00Z')])),'p');assert.equal(rows[1].delta,5);});
test('newly discovered historical asset is not attributed to today',()=>{const rows=series(history(sample(24,[asset(1,6)]),sample(25,[asset(1,8),asset(2,100)])),'p');assert.equal(rows[1].delta,null);assert.match(rows[1].note,/比較不可/);});
test('deleted or replaced assets break comparison',()=>{const rows=series(history(sample(24,[asset(1,6)]),sample(25,[asset(2,9)])),'p');assert.equal(rows[1].delta,null);});
test('counter decrease breaks comparison then restarts from new baseline',()=>{const rows=series(history(sample(24,[asset(1,10)]),sample(25,[asset(1,3)]),sample(26,[asset(1,4)])),'p');assert.deepEqual(rows.map(r=>r.delta),[null,null,1]);});
test('empty releases never masquerade as zero',()=>{const rows=series(history(sample(24,[],'no_assets'),sample(25,[asset(1,0)])),'p');assert.equal(rows[0].total,null);assert.equal(rows[1].total,0);assert.equal(rows[1].delta,null);});
test('interval crossing selected period is excluded from period increase',()=>{const rows=series(history(sample(20,[asset(1,6)]),sample(24,[asset(1,10)]),sample(25,[asset(1,12)])),'p');const result=summary(rows,'3',Date.parse('2026-10-26T00:00:00Z'));assert.equal(result.increase,2);assert.equal(result.intervals,1);assert.equal(result.partial,true);});
test('old data is not presented as recent',()=>{const rows=series(history(sample(20,[asset(1,6)]),sample(21,[asset(1,10)])),'p');assert.equal(summary(rows,'7',Date.parse('2026-12-01T00:00:00Z')).shown.length,0);});
test('validation rejects mismatched totals, missing-as-zero and duplicated time',()=>{const bad=history(sample(24,[asset(1,6)]));bad.snapshots[0].products.p.total=100;assert.throws(()=>validate(bad));const missing=history(sample(24,[],'no_assets'));missing.snapshots[0].products.p.total=0;assert.throws(()=>validate(missing));assert.throws(()=>validate(history(sample(24,[asset(1,6)]),sample(24,[asset(1,6)]))));});
test('CSV preserves missing fields, JST dates and escapes formulas/quotes',()=>{const result=csv(history(sample(24,[asset(1,6)]),sample(25,[],'unavailable')),[{id:'p',name:'=unsafe,"text"'}]);assert.ok(result.startsWith('\uFEFF'));assert.match(result,/2026\/10\/25 00:17/);assert.match(result,/"'\=unsafe,""text"""/);assert.match(result,/,"unavailable",/);});

test('new reference metrics preserve old observations and start their own baselines',()=>{
  const old=history(sample(24,[asset(1,14)]),sample(25,[asset(1,18)]));
  const original=structuredClone(old),normal=series(old,'p');
  const next=sample(26,[asset(1,19)]);
  next.products.reference={status:'ok',total:2,assets:[asset(2,2)]};
  const data=validate(history(...old.snapshots,next));
  assert.deepEqual(old,original);
  assert.deepEqual(series(data,'p').slice(0,2),normal);
  assert.equal(series(data,'p')[2].delta,1);
  const rows=series(data,'reference');
  assert.deepEqual(rows.map(r=>r.total),[null,null,2]);
  assert.deepEqual(rows.map(r=>r.delta),[null,null,null]);
  assert.equal(rows[0].status,'not_recorded');
  assert.match(rows[0].note,/未記録/);
  assert.match(rows[2].note,/初回記録/);
  const recovered=structuredClone(next);recovered.observed_at='2026-10-28T15:17:00Z';
  recovered.products.reference.total=3;recovered.products.reference.assets[0].count=3;
  const missing=sample(27,[asset(1,19)]);missing.products.reference={status:'unavailable',total:null,assets:[]};
  const growth=series(validate(history(...data.snapshots,missing,recovered)),'reference').at(-1);
  assert.equal(growth.delta,1);assert.match(growth.note,/複数日/);
});

test('CSV keeps legacy columns and separates reference identity, meaning and unrecorded values',()=>{
  const products=JSON.parse(readFileSync(new URL('../stats/products.json',import.meta.url))).products;
  const initial=JSON.parse(readFileSync(new URL('../stats/initial.json',import.meta.url)));
  const next=structuredClone(initial.snapshots[0]);next.observed_at='2026-10-28T00:00:00Z';
  next.products['toku-control-portable']={status:'ok',total:1,assets:[asset(2,1)]};
  next.products['toku-control-update']={status:'ok',total:2,assets:[asset(3,2)]};
  const lines=csv(validate(history(...initial.snapshots,next)),products).slice(1).trim().split('\r\n');
  assert.equal(lines[0],['product','observed_at_utc','observed_at_jst','cumulative','increase','interval_start_utc','status','note','metric_id','metric_role','measurement_note'].map(v=>'"'+v+'"').join(','));
  assert.ok(lines[1].startsWith('"TOKU CONTROL",'));
  assert.ok(lines[1].includes('"6","","","ok"'));
  const references=lines.filter(line=>line.includes('"reference"'));
  assert.equal(references.length,4);
  assert.equal(references.filter(line=>line.includes('"","","","not_recorded"')).length,2);
  assert.ok(references.some(line=>line.includes('"2","","","ok"')&&line.includes('"toku-control-update","reference"')&&line.includes('更新成功数ではなく')));
  assert.ok(references.some(line=>line.includes('"1","","","ok"')&&line.includes('"toku-control-portable","reference"')&&line.includes('加算しません')));
});

function windowsSample(day, assets) {
  const snapshot=sample(day,assets);
  snapshot.products['toku-control']=snapshot.products.p;
  delete snapshot.products.p;
  return snapshot;
}
const zip=(id,name,count)=>({...asset(id,count),name:name+'-win-x64.zip'});

test('GCM-90 counts only ordinary ZIPs including legacy, with numeric versions first',()=>{
  const s=windowsSample(25,[
    zip(7,'GCM-90-v0.8.0',2),zip(8,'GCM-90-v0.10.0',0),
    zip(12,'TOKU-CONTROL-v0.7.0',5),zip(14,'GCM-90-v0.7.1',4)]);
  s.products['toku-control-update']={status:'ok',total:200,assets:[asset(15,200)]};
  s.products['toku-control-portable']={status:'ok',total:100,assets:[asset(16,100)]};
  const before=structuredClone(s);
  const result=windowsDownloads(s);
  assert.equal(result.total,11);
  assert.equal(result.current,6);
  assert.equal(result.legacy,5);
  assert.deepEqual(result.releases.map(r=>[r.version,r.count]),
    [['v0.10.0',0],['v0.8.0',2],['v0.7.1',4],['v0.7.0',5]]);
  assert.deepEqual(s,before);
});

test('missing, historical, unknown and observed zero downloads stay distinct',()=>{
  assert.equal(windowsDownloads({products:{}}),null);
  assert.equal(windowsDownloads({products:{'toku-control':{status:'unavailable',total:null}}}),null);
  assert.equal(windowsDownloads(windowsSample(24,[asset(2,3)])),null);
  const old=windowsDownloads(windowsSample(24,[zip(1,'TOKU-CONTROL-v0.7.0',5)]));
  assert.equal(old.current,null);
  assert.equal(old.legacy,5);
  const empty=windowsDownloads(windowsSample(25,[zip(3,'GCM-90-v0.8.0',0)]));
  assert.equal(empty.current,0);
  assert.equal(empty.legacy,null);
});

test('first inclusion of previously missed GCM ZIPs is not a daily gain',()=>{
  const old=zip(1,'TOKU-CONTROL-v0.7.0',5);
  const added=count=>zip(2,'GCM-90-v0.7.1',count);
  const data=validate(history(windowsSample(24,[old]),windowsSample(25,[old,added(4)]),
    windowsSample(26,[old,added(5)])));
  const rows=series(data,'toku-control');
  assert.deepEqual(rows.map(r=>r.total),[5,9,10]);
  assert.deepEqual(rows.map(r=>r.delta),[null,null,1]);
  assert.equal(summary(rows,'all').increase,1);
});
