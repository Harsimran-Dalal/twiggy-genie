import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
const dir = process.argv[2] ?? 'data/twiggy_genie_v1';
const [r,d,i] = ['restaurants','dishes','intents'].map(n => JSON.parse(readFileSync(join(dir,n+'.json'),'utf8')));
for (const [rows, size] of [[r,120],[d,3000],[i,40]]) {
  assert.equal(rows.length,size);
  assert.equal(new Set(rows.map(x=>x.id)).size,size);
}
const ids = new Set(r.map(x=>x.id));
for(const x of r) {
  assert.match(x.id,/^R\d{3}$/);
  assert.equal(d.filter(y=>y.restaurant_id===x.id).length,25);
  assert.equal(typeof x.is_open,'boolean');
}
for(const x of d){
  assert.match(x.id,/^D\d{4}$/);
  assert(ids.has(x.restaurant_id));
  assert(Array.isArray(x.allergens));
  assert(['veg','egg','nonveg'].includes(x.veg_type));
  assert(x.price>0 && x.prep_minutes>0);
}
assert.equal(d.find(x=>x.id==='D0001').restaurant_id,'R001');
console.log({restaurants:r.length,closed:r.filter(x=>!x.is_open).length,dishes:d.length,
 cities:[...new Set(r.map(x=>x.city))],allergens:[...new Set(d.flatMap(x=>x.allergens))],
 intents:i.length,distinctTexts:new Set(i.map(x=>x.text)).size,
 hasSpiceHouse7:r.some(x=>x.name==='Spice House 7'),R007:r.find(x=>x.id==='R007').name});
