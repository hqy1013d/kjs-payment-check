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
for(const [raw,expected] of [['5300','300'],['5500','500'],['51000','1000'],['5000','5000'],['55000','55000'],['53000','3000']]){
 const sample='900000001 示例店铺A 临时单量升级 '+raw+' 2030-12-29 62天 2030-12-29 | 2031-02-28 35.00 | 35.00 300单升级500单2个月35元';
 const p=parseText(sample);assert.equal(p.rechargeVersion,expected+'单');if(raw!==expected)assert.ok(p.versionCorrection);else assert.equal(p.versionCorrection,null);
}
assert.equal(parseText('充值版本：5500\n300单升级500单2个月35元').rechargeVersion,'500单');
console.log('PASS OCR ≤ read as 5 corrected only for invalid tiers; real 5000 and 55000 preserved');
for(const version of ['=300','≤300 |','<300；','300,','300','5300|','s300']){
 const text='900000001 示例店铺A 临时单量升汲 '+version+' 2030-12-29 348天 2030-12-29 | 2031-12-11 225.00 | 225.00 100单升级300单11个月225元';
 const p=parseText(text,{plan:'upgrade'});assert.equal(p.rechargeVersion,'300单',version);assert.equal(p.periodDays,347);assert.equal(p.warnings.length,0);
 const mismatch=parseText(text.replace('升级300单11','升级500单11'),{plan:'upgrade'});assert.ok(mismatch.warnings.some(w=>w.includes('充值版本不一致')));
}
assert.equal(parseText('900000001 示例店铺A 临时单量升级 2030-12-29 348天 2030-12-29 | 2031-12-11 225.00 | 225.00 100单升级300单11个月225元').rechargeVersion,null);
console.log('PASS first-date column fallback with OCR service/symbol/separator errors, independent mismatch and missing-version safety');
for(const token of ['EI000','<I000','<l000','100O','1OOO']){
 const text='900000001 示例店铺A 临时单量升级 '+token+' 2030-12-29 86天 2030-12-29 | 2031-03-24 290.00 | 290.00 100单升级1000单3个月290元';
 assert.equal(parseText(text,{plan:'upgrade'}).rechargeVersion,'1000单',token);
}
assert.equal(parseText('充值版本：I000\n100单升级1000单3个月290元').rechargeVersion,'1000单');
console.log('PASS actual engine I000 pattern with synthetic row; isolated I/l and O digit confusion');
