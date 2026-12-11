const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseText,detectCheckType}=require('../parser.js');
const row='6aa8bd37fedd9c00156343fb 佩云珠宝的店 软件线下订购（小红书） ≤100 2026-12-03 91天 2026-12-03 | 2027-03-03 139.00 | 139.00 100单3个月139元';
assert.equal(detectCheckType(row),'full');
const parsed=parseText(row,{plan:'full'});assert.equal(parsed.group,'full');assert.equal(parsed.plan,'none');assert.equal(parsed.amount,139);assert.equal(parsed.months,3);assert.equal(parsed.shopName,'佩云珠宝的店');assert.equal(parsed.warnings.length,0);assert.equal(parsed.missing.length,0);
const html=fs.readFileSync('index.html','utf8');const pricing=html.match(/<script id="pricing-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const code=html.slice(html.indexOf('const DATA='),html.indexOf("for(const id of ['before','after'])"));
const ctx=vm.createContext({document:{getElementById:()=>({textContent:pricing})}});vm.runInContext(code,ctx);
for(let months=1;months<=12;months++){
 const q=ctx.quote({mode:'order',group:'full',after:'100单',months,plan:'none',paymentScope:'offline'});
 assert.equal(q.total,JSON.parse(pricing).prices.regular['100单'][months-1]);
}
assert.equal(ctx.quote({...parsed,group:'full',paymentScope:'offline'}).total,139);
assert.equal(detectCheckType('软件订购/定制 2000单1年线下9折 (1789-389)*0.9=1260'),'bulk');
assert.equal(parseText('软件线下订购（小红书） 京东店 100单3个月139元').group,'full');
assert.equal(parseText('软件订购/定制 淘宝代付 2000单1年9折').group,'taobaopay');
for(const id of ['pasteGroup','group']){
 const select=html.match(new RegExp('<select id="'+id+'">([\\s\\S]*?)</select>'))[1];
 const options=[...select.matchAll(/<option[^>]*value="([^"]*)"[^>]*>([^<]*)<\/option>/g)];
 assert.equal(options.at(-1)[1],'taobaopay');assert.equal(options.at(-1)[2],'淘宝代付');
 assert.ok(options.some(item=>item[1]==='full'&&item[2]==='小红书'));
}
const pay={mode:'order',after:'2000单',months:12,plan:'bulk',discount:0.9,paymentScope:'offline'};
assert.equal(ctx.quote({...pay,group:'taobaopay'}).total,ctx.quote({...pay,group:'full'}).total);
const discounted='68e3980cf00d4a0015921425 莱事达厨房用具旗舰店 软件线下订购（小红书） ≤100 2026-11-25 343天 2026-11-25 | 2027-11-03 330.00 | 330.00 100单1年85折389*0.85=330';
const dp=parseText(discounted,{plan:'full'});assert.equal(dp.discount,0.85);assert.equal(dp.months,12);assert.equal(dp.formula.base,0);assert.equal(dp.warnings.length,0);assert.equal(dp.missing.length,0);
const dq=ctx.quote({...dp,paymentScope:'offline'});assert.equal(dq.total,330);assert.equal(ctx.compareAmount(dq,330).valid,true);assert.equal(ctx.compareAmount(dq,330.65).valid,true);assert.equal(ctx.compareAmount(dq,300).valid,false);
for(const text of ['100单1年85折330元','100单12个月8.5折330元']){
 const parsed=parseText('软件线下订购（小红书） '+text,{plan:'full'});assert.equal(parsed.discount,0.85);assert.equal(parsed.missing.length,0);assert.equal(parsed.warnings.length,0);assert.equal(ctx.quote({...parsed,paymentScope:'offline'}).total,330);
}
assert.ok(parseText('软件线下订购（小红书）100单3个月85折118元',{plan:'full'}).warnings.some(w=>w.includes('12个月')));
assert.ok(parseText(discounted.replace('85折','9折'),{plan:'full'}).warnings.some(w=>w.includes('折扣不一致')));
const upgradeRow='65124b86e1b5df0001a0c308 York Zoom男装旗舰店 软件线下订购（小红书） ≤300 2026-12-11 148天 2026-12-11 | 2027-05-07 130.00 | 130.00 100单升级300单5个月130元';
assert.equal(detectCheckType(upgradeRow),'upgrade');const upgrade=parseText(upgradeRow,{plan:'upgrade'});assert.equal(upgrade.group,'full');assert.equal(upgrade.warnings.length,0);assert.equal(upgrade.missing.length,0);
const uq=ctx.quote({...upgrade,paymentScope:'offline'});assert.equal(uq.total,130);assert.equal(ctx.compareAmount(uq,130).valid,true);assert.equal(ctx.compareAmount(uq,129).valid,false);
for(let months=1;months<=12;months++){
 const args={mode:'upgrade',before:'100单',after:'300单',months};assert.equal(ctx.quote({...args,group:'full'}).total,ctx.quote({...args,group:'regular'}).total);
}
assert.throws(()=>ctx.quote({mode:'upgrade',group:'taobaopay',before:'100单',after:'300单',months:5}),/淘宝代付/);
console.log('PASS Xiaohongshu upgrade note overrides order label, 5-month amount 130 and upgrade table equivalence across 1–12 months');
console.log('PASS Xiaohongshu annual discount: 85折, 8.5折, full-price equation, truncation, wrong amount and invalid duration');
console.log('PASS Xiaohongshu row, hex shop ID, full offline amount 139, all 12 durations, regular-order bulk default retained');
