const groupNames={regular:'常规平台',jd:'京东','1688':'1688',full:'小红书',taobaopay:'淘宝代付'};
let imageURL=null, imageTask=0;
function autoSelectCheckType(){
 const detected=detectCheckType($('pasteText').value);
 if(detected)$('pastePlan').value=detected;
 const platform=parseText($('pasteText').value).group;
 if(detected)$('pasteGroup').value=platform||'regular';
 if(detected==='full')$('paymentScope').value='offline';
}
function quickCheck(options){
 const target=options&&options.single?options.target:null;
 const rows=!target&&typeof splitRecords==='function'?splitRecords($('pasteText').value):[];
 if(rows.length>1){
  const result=$('pasteResult');result.replaceChildren();result.className='status';delete result.dataset.ocrPending;
  const summary=document.createElement('h3');result.append(summary);
  const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
  const wrap=make('div');wrap.style.cssText='overflow-x:auto';const table=make('table');table.className='batch-table';
  const head=make('thead'),headRow=make('tr');for(const title of ['店铺','核对结果','充值 / 目标版本','周期','填写金额','应收金额','问题说明','明细'])headRow.append(make('th',title));head.append(headRow);
  const body=make('tbody');table.append(head,body);wrap.append(table);result.append(wrap);
  const saved={text:$('pasteText').value,plan:$('pastePlan').value,group:$('pasteGroup').value,scope:$('paymentScope').value,hint:$('typeHint').textContent,hidden:$('paymentScopeLabel').hidden};
  const counts={good:0,bad:0,pending:0};
  try{for(const [index,row] of rows.entries()){
   const card=document.createElement('section');
   $('pasteText').value=row;$('pastePlan').value=detectCheckType(row)||saved.plan;$('pasteGroup').value=parseText(row).group||saved.group;
   $('paymentScope').value=$('pastePlan').value==='full'?'offline':saved.scope;
   quickCheck({single:true,target:card});
   const state=card.className.split(' ').find(c=>['good','bad','pending'].includes(c))||'pending';counts[state]++;
   const p=parseText(row,{plan:$('pastePlan').value}),tr=make('tr');
   const metrics=[...card.children].find(e=>e.className==='result-metrics');const reference=metrics?metrics.children[0].children[1].textContent:'—';
   const issue=[...p.warnings,...(p.missing.length?['缺少：'+p.missing.join('、')]:[])].join('；')||(state==='good'?'—':card.children[1]?.textContent||'请展开明细确认');
   const version=(p.rechargeVersion||'未识别')+' / '+(p.after||'未识别');
   const period=(p.months?p.months+'个月':'未识别')+(p.periodDays!==null?' · '+p.periodDays+'天':'');
   for(const value of [p.shopName||'记录 '+(index+1),card.children[0]?.textContent||'待确认',version,period,p.amount===null?'未识别':money(p.amount),reference,issue])tr.append(make('td',value));
   tr.children[1].style.color=state==='good'?'#166844':state==='bad'?'#b32f22':'#895900';
   const detailCell=make('td'),button=make('button','展开');button.type='button';button.className='batch-toggle';button.setAttribute('aria-expanded','false');detailCell.append(button);tr.append(detailCell);
   const detailRow=make('tr');detailRow.className='batch-detail-row';detailRow.hidden=true;const expandedCell=make('td');expandedCell.colSpan=8;expandedCell.append(card);detailRow.append(expandedCell);
   button.onclick=()=>{detailRow.hidden=!detailRow.hidden;button.textContent=detailRow.hidden?'展开':'收起';button.setAttribute('aria-expanded',String(!detailRow.hidden));};body.append(tr,detailRow);
  }}finally{$('pasteText').value=saved.text;$('pastePlan').value=saved.plan;$('pasteGroup').value=saved.group;$('paymentScope').value=saved.scope;$('typeHint').textContent=saved.hint;$('paymentScopeLabel').hidden=saved.hidden;}
  summary.textContent='共 '+rows.length+' 家 · 通过 '+counts.good+' 家 · 异常 '+counts.bad+' 家 · 待确认 '+counts.pending+' 家';return;
 }
 const result=target||$('pasteResult');delete result.dataset.ocrPending;result.replaceChildren();result.className='status';
 const node=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e};
 const add=text=>result.append(node('p',text));
 const heading=(title,subtitle)=>{result.append(node('h3',title,'result-title'));if(subtitle)result.append(node('p',subtitle,'result-subtitle'))};
 // Xiaohongshu service labels also cover upgrades; the actual note decides.
 if(['full','upgrade'].includes($('pastePlan').value)&&$('pasteText').value.includes('小红书')){
  const actual=parseText($('pasteText').value);
  if(actual.mode==='upgrade')$('pastePlan').value='upgrade';
  else if(actual.mode==='order')$('pastePlan').value='full';
 }
 const selectedType=$('pastePlan').value;
 $('paymentScopeLabel').hidden=['upgrade','full'].includes(selectedType);
 $('typeHint').textContent=selectedType==='upgrade'?'临时升级：按相同时长的升级后价格减升级前价格，对照“单量升级费用”核对。':selectedType==='multi'?'多店优惠：仅查“多店优惠”价目表（1年）。差价优惠按（版本原价 − 最低版本价）× 折扣，向下取整至元。':'大单线下优惠：仅查“大单线下优惠”价目表（半年 / 1年）。差价优惠按（版本原价 − 最低版本价）× 折扣，向下取整至元。';
 if(selectedType==='full')$('typeHint').textContent='小红书线下订购：1至12个月按全额核对；12个月可按备注折扣核对全额优惠，不扣除线上基础版费用。';
 if(selectedType==='order')$('typeHint').textContent='已识别为软件订购/定制；请根据实际优惠资格选择多店优惠或大单线下优惠。';
 if(!$('pasteText').value.trim()){heading('等待核对','粘贴一段报价或截图，即可查看应收金额和差额。');return}
 if(selectedType==='order'){result.className='status pending';heading('已识别：软件订购/定制','截图已自动切换为订购业务。备注未注明多店还是大单优惠，请在“核对类型”中选择实际优惠方案后核对。');return}
 const parsed=parseText($('pasteText').value,{plan:selectedType}),override=$('pasteGroup').value;
 if(override&&parsed.group&&override!==parsed.group)parsed.warnings.push('补选平台与文字中的平台不一致，请先核实。');
 const group=override||parsed.group;
 const context=()=>{
  if(parsed.shopName){const shop=node('div',undefined,'result-shop');shop.append(node('strong','店铺名：'+parsed.shopName));result.append(shop)}
  const meta=node('div',undefined,'result-meta');
  for(const text of [selectedType==='upgrade'?'临时升级':selectedType==='full'?'小红书线下订购':selectedType==='multi'?'多店优惠':'大单线下优惠',parsed.after?(parsed.before?parsed.before+' → ':'')+parsed.after:null,parsed.months?(parsed.days!==null&&parsed.days!==undefined?parsed.days+'天（按'+parsed.months+'个月）':parsed.months+'个月'):(parsed.days?parsed.days+'天':null),group?groupNames[group]:null,parsed.discount?discountText(parsed.discount):null,parsed.mode==='order'?($('paymentScope').value==='offline'?'仅线下支付':'含基础版总额'):null])if(text)meta.append(node('span',text));result.append(meta);if(parsed.rechargeVersion)add('充值版本：'+parsed.rechargeVersion+(parsed.rechargeVersion===parsed.after?'（与备注一致）':'（与备注不一致）'));else add('充值版本：未识别，尚未核验。');if(parsed.periodStart)add('日期周期：'+parsed.periodStart+' 至 '+parsed.periodEnd+'（'+parsed.periodDays+'天）');else if(parsed.start&&parsed.end)add('日期周期：'+parsed.start.join('-')+' 至 '+parsed.end.join('-'));else add('日期周期：未识别完整日期，尚未核验。');
 };
 if(parsed.missing.length||parsed.warnings.length){
  const versionError=parsed.rechargeVersion&&parsed.after&&parsed.rechargeVersion!==parsed.after;
  const isPeriodWarning=w=>/日期周期不一致|表格周期|日期无效|备注\d+天与日期间隔|与生效至到期日期|生效与到期日期不是|天不在/.test(w);
  const periodWarnings=parsed.warnings.filter(isPeriodWarning),periodError=periodWarnings.length>0;
  const confirmedError=versionError||periodError;
  const summaries=[];
  if(versionError)summaries.push('当前选择：'+parsed.rechargeVersion+'；应选择：'+parsed.after+'（依据备注）。');
  for(const warning of periodWarnings){const mismatch=warning.match(/备注时长(\d+)个月，与生效至到期日期(\d+)个月不一致/);summaries.push(mismatch?'备注周期：'+mismatch[1]+'个月；所选日期实际为：'+mismatch[2]+'个月。':warning);}
  result.className='status '+(confirmedError?'bad':'pending');
  heading(versionError?(periodError?'充值版本和日期周期有误':'充值版本有误'):periodError?'日期周期有误':'暂无法核对',summaries[0]||'请先补全或确认以下信息，当前不作金额正确与否的判断。');
  summaries.slice(1).forEach(add);context();
  if(parsed.missing.length)add('需要补充：'+parsed.missing.join('、'));
  parsed.warnings.filter(w=>!isPeriodWarning(w)&&!(versionError&&w.startsWith('充值版本不一致'))).forEach(add);
  add(periodError?'请确认实际计费周期，再修改业务表单中的日期或备注，重新截图核对。':versionError?'请确认目标版本，再修改业务表单中的充值版本或备注，重新截图核对。':'可直接修改上方识别文字，再点击“核对金额”。');return;
 }

 const groups=group?[group]:parsed.mode==='upgrade'?['regular','jd','1688']:['regular','jd','1688','full','taobaopay'];
 if(!group){result.className='status pending';heading('请选择平台后确认','以下分别按各计价组试算，不作为最终核对结论。');context()}
 for(const g of groups){try{
  if(!DATA.versions.includes(parsed.after)||(parsed.mode==='upgrade'&&!DATA.versions.includes(parsed.before)))throw Error('版本不在原表价格清单中。');
  const q=quote({...parsed,group:g,paymentScope:$('paymentScope').value}),comparison=compareAmount(q,parsed.amount),diff=comparison.diff;
  if((parsed.roundingPairs||[]).some(pair=>pair.some(value=>!compareAmount(q,value).valid)))throw Error('表格与备注金额不一致，且并非同一计算结果的保留小数与取整两种金额。');
  if(group){
   result.className='status '+(diff===0?'good':'bad');
   heading(diff===0?'✓ 金额正确':`金额有误 · ${diff>0?'多算':'少算'} ${money(Math.abs(diff)/100)}`,diff===0?'金额正确，本次采用：'+comparison.basis+'。':`你填写了 ${money(parsed.amount)}，按价格表应为 ${money(comparison.reference)}。`);
   context();
   const metrics=node('div',undefined,'result-metrics');for(const [label,value] of [['应收金额（本次口径）',comparison.reference],['你填写的金额',parsed.amount],[diff>0?'多算金额':diff<0?'少算金额':'差额',Math.abs(diff)/100]]){const metric=node('div',undefined,'result-metric');metric.append(node('span',label),node('strong',money(value)));metrics.append(metric)}result.append(metrics);
   const calc=node('div',undefined,'result-calculation');calc.append(node('strong','计算明细'),node('p',q.formula));if(comparison.allowed.length>1)calc.append(node('p','两种金额均可接受：'+comparison.allowed.map(money).join(' 或 ')+'；仅接受保留两位小数或直接舍掉小数，不按任意差额容差判断。'));result.append(calc);
  }else{const candidate=node('div',undefined,'result-candidate');candidate.append(node('h4',groupNames[g]),node('p',`可接受 ${comparison.allowed.map(money).join(' 或 ')} · ${diff===0?'与填写金额一致':(diff>0?'多算 ':'少算 ')+money(Math.abs(diff)/100)}`),node('p',q.formula));result.append(candidate)}
 }catch(error){if(group){result.className='status pending';heading('暂无法核对','此项未生成金额结论。');context()}add(`${groupNames[g]}：${error.message}`)}}
 if(parsed.mode==='order'&&parsed.plan==='none')add('以上按原价订购核对；如有优惠，请在文字中注明“多店优惠95折”或“大单优惠9折”等。');
 if(parsed.mode==='order'&&parsed.plan!=='none')add('优惠资格需另行确认，此处仅核对金额。');
}
async function recognizeImage(file){
 const task=++imageTask;
 if(imageURL)URL.revokeObjectURL(imageURL);imageURL=URL.createObjectURL(file);$('imagePreview').src=imageURL;$('imagePreview').hidden=false;
 $('pasteText').value='';$('pasteResult').dataset.ocrPending='true';$('pasteResult').className='status';$('pasteResult').textContent='正在连接截图识别组件…';
 if(location.protocol==='file:'){$('pasteResult').textContent='请通过共享网址或已安装的桌面应用打开后识别截图。';return}
 try{
  if(file.size>15*1024*1024)throw Error('截图须小于15MB。');
  const text=await recognizeLocally(file);if(task!==imageTask)return;
  if(!text?.trim())throw Error('截图中未识别到文字，请更换清晰截图或输入文字。');
  $('pasteText').value=text;$('ocrHint').textContent='截图文字已在本机提取，可直接修正。请检查版本、时长、金额与原图一致。'+(typeof getOCRPersistenceNotice==='function'?getOCRPersistenceNotice():'');autoSelectCheckType();quickCheck();
 }catch(error){if(task!==imageTask)return;$('ocrHint').textContent='截图识别已停止；重新粘贴或上传即可重试，也可直接粘贴文字。';$('pasteResult').className='status bad';$('pasteResult').textContent='截图识别未完成：'+error.message+'。可改为粘贴文字，或更换清晰截图。'}
 finally{if(task===imageTask)delete $('pasteResult').dataset.ocrPending;}
}
$('checkPaste').onclick=quickCheck;
$('pasteText').addEventListener('input',()=>{imageTask++;cancelActiveOCR();autoSelectCheckType();quickCheck()});
$('pasteGroup').addEventListener('change',quickCheck);
$('pastePlan').addEventListener('change',quickCheck);
$('paymentScope').addEventListener('change',quickCheck);
$('clearPaste').onclick=()=>{imageTask++;cancelOCR();$('ocrHint').textContent='可重新粘贴文字或截图。';$('pasteText').value='';$('pasteGroup').value='regular';$('pastePlan').value='upgrade';$('paymentScope').value='offline';$('paymentScopeLabel').hidden=true;$('typeHint').textContent='临时升级：按相同时长的升级后价格减升级前价格，对照“单量升级费用”核对。';$('imageFile').value='';$('imagePreview').hidden=true;if(imageURL)URL.revokeObjectURL(imageURL);imageURL=null;quickCheck();$('pasteText').focus()};
$('pasteZone').addEventListener('paste',event=>{const image=[...event.clipboardData.items].find(item=>item.type.startsWith('image/'));if(image){event.preventDefault();recognizeImage(image.getAsFile())}});
$('imageFile').addEventListener('change',()=>{if($('imageFile').files[0])recognizeImage($('imageFile').files[0])});
