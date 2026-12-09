const assert=require('node:assert/strict'),{parseText}=require('../parser.js');
const row='62755086 简云官方旗舰店 临时单量升级 ≤3000 2026-12-09 32天 2026-12-09 | 2027-01-09 260.00 | 260.00 500单升级3000单一个月360-100=260元';
const p=parseText(row,{plan:'upgrade'});assert.equal(p.months,1);assert.equal(p.amount,260);assert.equal(p.before,'500单');assert.equal(p.after,'3000单');assert.equal(p.warnings.length,0);assert.equal(p.missing.length,0);
for(const [time,months] of [['一个月',1],['二个月',2],['两个月',2],['三个月',3],['四个月',4],['五个月',5],['六个月',6],['七个月',7],['八个月',8],['九个月',9],['十个月',10],['十一个月',11],['十二个月',12],['一年',12],['一季度',3],['两个季度',6],['半 年',6]]){
 const p=parseText('100单升级300单'+time+'30',{plan:'upgrade'});assert.equal(p.months,months,time);if(!time.includes('季度'))assert.equal(p.amount,30,time);
}
const named=parseText('12345678 五月家居店 临时单量升级100单升级300单两个月60元',{plan:'upgrade'});assert.equal(named.shopName,'五月家居店');assert.equal(named.months,2);assert.equal(named.warnings.length,0);
assert.ok(parseText('100单升级300单十三个月30元',{plan:'upgrade'}).warnings.some(w=>w.includes('1至12')));
assert.ok(parseText('100单升级300单一个月，三个月30元',{plan:'upgrade'}).warnings.some(w=>w.includes('多个不同时长')));
console.log('PASS exact screenshot, Chinese month numerals 1–12, 两, year/quarter, amount fallback, unchanged shop names and invalid/conflicting durations');
