const assert=require('node:assert/strict'),{parseText}=require('../parser.js');
const row='900000001 示例店铺A 临时单量升级 ≤300 2030-12-28 91天 2030-12-28 | 2031-03-28 50.00 | 50.00 300单升级到500单3个月279-229=50元';
let p=parseText(row,{plan:'upgrade'});assert.equal(p.rechargeVersion,'300单');assert.equal(p.periodDays,90);assert.ok(p.warnings.some(w=>w.includes('充值版本不一致')));
p=parseText(row.replace('≤300','≤500'),{plan:'upgrade'});assert.equal(p.warnings.length,0);
p=parseText(row.replace('2031-03-28','2031-05-28'));assert.ok(p.warnings.some(w=>w.includes('日期周期不一致')));
p=parseText(row.replace('91天','120天'));assert.ok(p.warnings.some(w=>w.includes('表格周期')));
p=parseText(row.replace('2031-03-28','2030-02-30'));assert.ok(p.warnings.some(w=>w.includes('日期无效')));
p=parseText('充值版本：≤300\n300单升级500单3个月50元');assert.ok(p.warnings.some(w=>w.includes('充值版本不一致')));
p=parseText('300单升级500单3个月50元');assert.equal(p.rechargeVersion,null);assert.equal(p.periodDays,null);
console.log('PASS independent selected version, date interval, displayed day count, invalid dates, missing fields');
for(const sample of [row.replace('91天','91%'),row.replace('91天','91夭'),row.replace('临时单量升级','临时单蛇升级'),row.replace(/ /g,'\n'),row.replace('2030-12-28 91天 2030-12-28 | 2031-03-28','2030 - 12 - 28 “91 天” 2030 - 12 - 28 | 2031 - 03 - 28')]){
 const p=parseText(sample,{plan:'upgrade'});assert.equal(p.rechargeVersion,'300单');assert.equal(p.periodDays,90);assert.ok(p.warnings.some(w=>w.includes('充值版本不一致')));
}
console.log('PASS independent columns with OCR service errors, day-unit errors, newlines, date spacing and quotes');
