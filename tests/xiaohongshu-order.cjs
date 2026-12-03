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
console.log('PASS Xiaohongshu row, hex shop ID, full offline amount 139, all 12 durations, regular-order bulk default retained');
