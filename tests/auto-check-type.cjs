const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseText,detectCheckType}=require('../parser.js');
const row='900000001 示例店铺A 软件订购/定制 ≤2000 2030-01-01 366天 2030-01-01 | 2031-01-01 1,260.00 | 1,260.00 2000单1年线下9折 (1789-389)*0.9=1260';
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
 for(const version of [300,500]){
  const small='900000002 示例店铺B 软件订购/定制 ≤'+version+' 2030-01-01 367天 2030-01-01 | 2031-01-01 220.00 | 220.00 '+version+'单线下92折一年：220';
  assert.equal(detectCheckType(small),'multi');ctx.recognizeLocally=async()=>small;await ctx.recognizeImage({size:20});assert.equal($('pastePlan').value,'multi');assert.equal($('pasteGroup').value,'regular');
  $('pasteText').value=small;events['pasteText:input']();assert.equal($('pastePlan').value,'multi');
 }
 assert.equal(detectCheckType('软件订购/定制 <300 2030-01-01 220.00 | 220.00 一年92折'),'multi');
 assert.equal(detectCheckType('软件订购/定制 <500 2030-01-01 377.00 | 377.00 一年92折'),'multi');
 assert.equal(detectCheckType('软件订购/定制 1000单一年9折792元'),'bulk');
 assert.equal(detectCheckType('临时单量升级300单升级500单1个月20元'),'upgrade');
 assert.equal(detectCheckType('软件线下订购（小红书）300单3个月229元'),'full');
 console.log('PASS screenshot and text auto-switch, order defaults to bulk; upgrade detection retained');
})().catch(error=>{console.error(error);process.exitCode=1;});
