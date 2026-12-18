const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseText}=require('../parser.js');
const parse=note=>parseText('100单升级到500单，'+note,{plan:'upgrade'});
for(let n=1;n<=12;n++){
 const p=parse('共'+30*n+'天，95元');
 assert.equal(p.months,n);assert.deepEqual(p.dayCandidates,[n]);assert.equal(p.warnings.length,0);assert.equal(p.amount,95);assert.equal(p.missing.length,0);
}
for(const [days,months] of [[28,1],[32,1],[56,2],[62,2],[64,2],[384,12]])assert.equal(parse('共'+days+'天，95元').months,months);
for(const days of [27,33,55,385]){const p=parse('共'+days+'天，95元');assert.equal(p.months,null);assert.ok(p.warnings.length);assert.ok(p.missing.includes('时长'));}
for(const [days,candidates] of [[224,[7,8]],[308,[10,11]],[336,[11,12]]]){
 for(const amount of [95,100,999]){const p=parse('共'+days+'天，'+amount+'元');assert.equal(p.months,null);assert.deepEqual(p.dayCandidates,candidates);assert.ok(p.warnings.some(w=>w.includes('同时符合')));}
}
assert.equal(parse('8个月共224天，95元').warnings.length,0);
assert.ok(parse('2个月共70天，95元').warnings.some(w=>w.includes('不在')));
assert.equal(parseText('900000001 示例店铺A 临时单量升级 ≤500 2030-01-01 148天 95.00 | 95.00 100单升级到500单共62天95元',{plan:'upgrade'}).days,62);
assert.equal(parseText('软件线下订购（小红书） 343天 100单1年85折330元',{plan:'full'}).days,null);
assert.equal(parse('共62天100').amount,100);
assert.equal(parse('共62天').amount,null);
assert.equal(parse('共62天95元 生效日期2030-01-01 到期日期2030-03-04').warnings.length,0);
assert.ok(parse('共62天95元 生效日期2030-03-04 到期日期2030-01-01').warnings.length);
const html=fs.readFileSync('index.html','utf8'),pricing=html.match(/<script id="pricing-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const ctx=vm.createContext({document:{getElementById:()=>({textContent:pricing})}});
vm.runInContext(html.slice(html.indexOf('const DATA='),html.indexOf("for(const id of ['before','after'])")),ctx);
const p=parse('共62天100元'),q=ctx.quote({...p,group:'regular'});
assert.equal(q.total,95);assert.equal(ctx.compareAmount(q,100).valid,false);assert.equal(ctx.compareAmount(q,95).valid,true);
console.log('PASS day ranges 1–12, boundaries, overlapping months, explicit months, table duration, amount parsing and actual price comparison');
