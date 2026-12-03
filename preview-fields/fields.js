let reviewedFields=null,fieldSignature='';
function fieldKey(raw,type,group){return JSON.stringify([raw,type,group]);}
function clearReviewedFields(){reviewedFields=null;fieldSignature='';}
function getReviewedFields(raw,type,group){return reviewedFields?.key===fieldKey(raw,type,group)?reviewedFields.parsed:null;}
function syncFields(parsed,original,raw,type,group){
 const key=fieldKey(raw,type,group);$('fieldPanel').hidden=false;
 $('fieldBeforeLabel').hidden=type!=='upgrade';$('fieldDiscountLabel').hidden=type==='upgrade';
 if(fieldSignature!==key){
  reviewedFields=null;fieldSignature=key;
  $('fieldShop').value=parsed.shopName||'';
  for(const [id,value] of [['fieldBefore',parsed.before],['fieldAfter',parsed.after]]){
   const options=[['','请选择版本'],...DATA.versions.map(v=>[v,v])];
   $(id).replaceChildren(...options.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));$(id).value=value||'';
  }
  $('fieldMonths').value=parsed.months??'';$('fieldAmount').value=parsed.amount??'';$('fieldDiscount').value=parsed.discount??'';
  $('fieldFeedback').textContent='';
 }
 $('amountSource').textContent='金额来源：'+(parsed.amountSource||'未识别到金额');
 const evidence=$('amountEvidence');evidence.replaceChildren();
 for(const item of original.amountCandidates||[]){const p=document.createElement('p');p.className='muted';p.textContent=`${item.label}：${money(item.value)}；依据：${item.evidence}`;evidence.append(p);}
 if(!evidence.childNodes.length){const p=document.createElement('p');p.textContent='原文中未找到明确金额，可对照截图填写。';evidence.append(p);}
 $('fieldWarnings').textContent=[...(original.missing||[]).map(s=>'原文缺少：'+s),...(original.warnings||[])].join('；');
}
function reviewFieldValues(values,type,group){
 if(!DATA.versions.includes(values.after))throw Error('请选择订购或升级后版本。');
 if(type==='upgrade'&&!DATA.versions.includes(values.before))throw Error('请选择升级前版本。');
 if(!Number.isInteger(values.months)||values.months<1||values.months>12)throw Error('时长须为1至12的整数。');
 if(!Number.isFinite(values.amount)||values.amount<0||Math.abs(values.amount*100-Math.round(values.amount*100))>1e-6)throw Error('金额须为非负数，最多两位小数。');
 const platform={regular:'淘宝',jd:'京东','1688':'1688',full:'小红书',taobaopay:'淘宝代付'}[group];
 if(!platform)throw Error('请先选择平台。');
 const parts=[platform,'店铺：'+values.shop.replace(/[\r\n]/g,' ')];
 if(type==='upgrade')parts.push(`临时单量升级\n升级前版本：${values.before}\n升级后版本：${values.after}`);
 else parts.push(`软件订购/定制\n订购版本：${values.after}`);
 parts.push(`时长：${values.months}个月`,`实付金额：${values.amount}`);
 if(values.discount)parts.push(`折扣：${Number(values.discount)*10}折`);
 const parsed=parseText(parts.join('\n'),{plan:type});
 parsed.shopName=values.shop.trim();parsed.amountSource='人工确认金额';parsed.manualReview=true;
 return parsed;
}
$('applyFields').onclick=()=>{
 try{
  if($('fieldMonths').value===''||$('fieldAmount').value==='')throw Error('请填写时长和核对金额。');
  const type=$('pastePlan').value,group=$('pasteGroup').value;
  const parsed=reviewFieldValues({shop:$('fieldShop').value,before:$('fieldBefore').value,after:$('fieldAfter').value,months:Number($('fieldMonths').value),amount:Number($('fieldAmount').value),discount:$('fieldDiscount').value},type,group);
  reviewedFields={key:fieldKey($('pasteText').value,type,group),parsed};
  $('fieldFeedback').textContent='已按上方人工确认字段重新核对，原始文字保留。';quickCheck();
 }catch(error){$('fieldFeedback').textContent=error.message;}
};
$('restoreFields').onclick=()=>{clearReviewedFields();quickCheck();};
for(const id of ['fieldShop','fieldBefore','fieldAfter','fieldMonths','fieldAmount','fieldDiscount'])$(id).addEventListener('input',()=>{
 $('fieldFeedback').textContent='字段已修改，尚未应用。请点击“按确认字段核对”。';
 $('pasteResult').className='status pending';$('pasteResult').textContent='字段已修改，等待按确认字段重新核对。';
});
