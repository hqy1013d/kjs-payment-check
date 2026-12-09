const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseText,detectCheckType}=require('../parser.js');
const row='682391939 洁丽雅GRACE千灿专卖店 软件订购/定制 ≤2000 2026-12-04 366天 2026-12-04 | 2027-12-04 1,260.00 | 1,260.00 2000单1年线下9折 (1789-389)*0.9=1260';
assert.equal(detectCheckType(row),'bulk');
assert.equal(detectCheckType('临 时 单 量 升 级 100单升级到300单1个月30元'),'upgrade');
assert.equal(detectCheckType(row+' 多店优惠'),'bulk');
assert.equal(detectCheckType(row+' 大单线下优惠'),'bulk');
assert.equal(detectCheckType('这是店铺名称'),null);
assert.equal(parseText(row,{plan:'multi'}).warnings.length,0);
const nodes={},events={};
const $=id=>nodes[id]||(nodes[id]={value:'',dataset:{},addEventListener:(event,callback)=>events[id+':'+event]=callback});
const ctx=vm.createContext({$,detectCheckType,parseText,location:{protocol:'https:'},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},cancelOCR(){},cancelActiveOCR(){},recognizeLocally:async()=>row,getOCRPersistenceNotice:()=>''});
vm.runInContext(fs.readFileSync('paste.js','utf8'),ctx);
ctx.quickCheck=()=>{};
(async()=>{
 $('pastePlan').value='upgrade';await ctx.recognizeImage({size:20});assert.equal($('pastePlan').value,'bulk');
 $('pasteText').value='100单升级300单1个月30元';events['pasteText:input']();assert.equal($('pastePlan').value,'upgrade');
 $('pasteText').value=row+' 多店优惠';events['pasteText:input']();assert.equal($('pastePlan').value,'bulk');
 $('pasteText').value=row+' 大单优惠';events['pasteText:input']();assert.equal($('pastePlan').value,'bulk');
 ctx.recognizeLocally=async()=> '软件线下订购（小红书） 100单3个月139元';await ctx.recognizeImage({size:20});assert.equal($('pasteGroup').value,'full');assert.equal($('pastePlan').value,'full');
 ctx.recognizeLocally=async()=> '淘宝代付 软件订购/定制 2000单1年9折';await ctx.recognizeImage({size:20});assert.equal($('pasteGroup').value,'taobaopay');
 for(const service of ['软件订购/定制（小红书）','软件线下订购（小红书）']){
  ctx.recognizeLocally=async()=>service+' 100单3个月139元';await ctx.recognizeImage({size:20});assert.equal($('pasteGroup').value,'full');assert.equal($('pastePlan').value,'full');
  ctx.recognizeLocally=async()=> '临时单量升级 100单升级到300单1个月30元';await ctx.recognizeImage({size:20});assert.equal($('pasteGroup').value,'regular');assert.equal($('pastePlan').value,'upgrade');
  $('pasteGroup').value='full';ctx.recognizeLocally=async()=> '软件订购/定制 2000单1年9折 (1789-389)*0.9=1260';await ctx.recognizeImage({size:20});assert.equal($('pasteGroup').value,'regular');assert.equal($('pastePlan').value,'bulk');
 }
 $('pasteText').value='软件订购/定制（小红书）100单3个月139元';events['pasteText:input']();assert.equal($('pasteGroup').value,'full');
 $('pasteText').value='软件订购/定制 2000单一年1260元';events['pasteText:input']();assert.equal($('pasteGroup').value,'regular');assert.equal($('pastePlan').value,'bulk');
 console.log('PASS screenshot and text auto-switch, order defaults to bulk; upgrade detection retained');
})().catch(error=>{console.error(error);process.exitCode=1;});
