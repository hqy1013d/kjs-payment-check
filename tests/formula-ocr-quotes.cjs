const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{parseText,detectCheckType}=require('../parser.js');
const row='店铺名：示例店铺A\n店铺ID | 名称 服务类型 充值版本 充值日期 周期 生效日期 | 到期日期 实付 | 应付 备注 支付状态\n900000001 示例店铺A 软件订购/定制 <1000 2030-12-30 “366天 2030-12-30 | 2031-12-30 792.00 | 792.00 1000单一年 (1269-389)*“0.9=792 待支付';
const html=fs.readFileSync('index.html','utf8'),pricing=html.match(/<script id="pricing-data" type="application\/json">([\s\S]*?)<\/script>/)[1],ctx=vm.createContext({document:{getElementById:()=>({textContent:pricing})}});vm.runInContext(html.slice(html.indexOf('const DATA='),html.indexOf("for(const id of ['before','after'])")),ctx);
for(const char of ['“','”','"',"'",'‘','’','「','」']){
 const p=parseText(row.replace('*“','*'+char),{plan:'bulk'});assert.equal(p.discount,0.9);assert.equal(p.formula.amount,792);assert.equal(p.amount,792);assert.equal(p.months,12);assert.equal(p.missing.length,0);assert.equal(p.warnings.length,0);assert.equal(p.shopName,'示例店铺A');assert.equal(detectCheckType(row),'bulk');assert.equal(ctx.quote({...p,group:'regular',paymentScope:'offline'}).total,792);
}
assert.ok(parseText(row.replace('0.9=792','0.9=700'),{plan:'bulk'}).warnings.length);
const full=parseText('软件线下订购（小红书）100单12个月389*“0.85=330元',{plan:'full'});assert.equal(full.discount,0.85);assert.equal(full.formula.base,0);assert.equal(full.warnings.length,0);
console.log('PASS quoted OCR discount expression, amount and tier/date preservation, full-price discount and conflicting amount safety');

const implicit=parseText(row.replace('*“0.9','“0.9'),{plan:'bulk'});assert.equal(implicit.discount,0.9);assert.equal(implicit.warnings.length,0);assert.equal(implicit.missing.length,0);
