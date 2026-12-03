const assert=require('node:assert/strict'),{parseText}=require('../parser.js');
const prefix='66d990f502383e001536b6bd TXBX旗舰店 软件线下订购（小红书） ≤300 2026-10-06 93天 2026-10-06 | 2027-01-06 ';
for(const pair of ['229.00 | 229.00','229.00 I 229.00','229.00 l229.00','229 | 229','229.00 229.00','229.00\n229.00']){
 const p=parseText(prefix+pair+' 300单一季度',{plan:'full'});assert.equal(p.months,3);assert.equal(p.amount,229);assert.equal(p.after,'300单');assert.equal(p.warnings.length,0);assert.equal(p.missing.length,0);
}
for(const phrase of ['一季度','一个季度','1季度','1个季度','一季'])assert.equal(parseText('软件线下订购（小红书）300单'+phrase+'229元',{plan:'full'}).months,3);
assert.equal(parseText(prefix+'300单一季度',{plan:'full'}).amount,null);
assert.ok(parseText(prefix+'229.00 | 230.00 300单一季度',{plan:'full'}).warnings.some(w=>w.includes('两列')));
console.log('PASS quarter durations, amount fallback before notes, OCR separators, integer and multiline amounts, dates excluded and conflict detection');
