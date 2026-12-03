const assert=require('node:assert/strict');
const {parseText}=require('../parser.js');
const raw='66641b9b5d87470001349953 FDR 旗 舰 店 软 件 线 下 订 购（小 红 书）s300 2026-09-28 “183 天 2026-10-18 | 2027-04-18 389.00 | 389.00 “300 单 半 年 ,6 个 月 ,389 元';
const parsed=parseText(raw,{plan:'full'});
assert.equal(parsed.amount,389);assert.equal(parsed.months,6);assert.equal(parsed.after,'300单');assert.equal(parsed.missing.length,0);assert.equal(parsed.warnings.length,0);
for(const text of ['300单半年，6个月，389元','300单半年，6个月，389','300单6个月389元']){
 const p=parseText('软件线下订购（小红书） '+text,{plan:'full'});assert.equal(p.amount,389);assert.equal(p.months,6);assert.equal(p.warnings.length,0);
}
assert.equal(parseText('软件线下订购（小红书）300单半年，6个月',{plan:'full'}).amount,null);
assert.ok(parseText(raw.replace('389 元','390 元'),{plan:'full'}).warnings.some(w=>w.includes('金额')));
assert.ok(parseText(raw.replace('389.00 | 389.00','388.00 | 389.00'),{plan:'full'}).warnings.some(w=>w.includes('两列')));
assert.equal(parseText('100单升级300单1个月30',{plan:'upgrade'}).amount,30);
assert.equal(parseText('软件订购 100单1年9折',{plan:'bulk'}).amount,null);
console.log('PASS exact OCR sample, repeated duration, missing amount, payment-column and note conflicts, direct upgrade amount, discount exclusion');
