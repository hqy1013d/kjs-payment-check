(function(root){
function parseText(raw,options={}){
 const text=raw.normalize('NFKC').replace(/([\u3400-\u9fff])[ \t]+(?=[\u3400-\u9fff])/g,'$1').replace(/(?<![\d,])\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\d,])/g,value=>value.replace(/,/g,'')).replace(/[≤≦]/g,'');
 const warnings=[], missing=[], roundingPairs=[];
 const checkAmounts=(a,b,message)=>{
  if(a===b)return;
  if((Number.isInteger(a)&&Math.floor(b+1e-8)===a)||(Number.isInteger(b)&&Math.floor(a+1e-8)===b)){roundingPairs.push([a,b]);return;}
  warnings.push(message);
 };
 function cleanShopName(value){value=value.replace(/^(\d[\d \t]*[\/\\|][\d \t]+)(?=[\u3400-\u9fffA-Za-z])/,(all,prefix)=>prefix.replace(/\D/g,'').length>=7?'':all);return value.split(/(?:软件(?:线下)?订购(?:\s*[/／]\s*定制)?|临时[\u3400-\u9fff]{0,5}升级|服务类型\s*[:：]?|充值版本\s*[:：]?|\s+\d{4}-\d{2}-\d{2})/)[0].replace(/[\s"'“”「」]+$/g,'').replace(/\s*\([a-fA-F0-9]+\)\s*$/,'').trim().replace(/(?:旗艦|旋舰|旋艦)店$/,'旗舰店');}
 const shopMatch=text.match(/(?:^|\n)[ \t]*(?:店铺名称|店铺名|店铺)(?![ \t]*ID)[ \t]*[:：]?[ \t]*(?:\r?\n[ \t]*)?([^\r\n]+)/i);
 const shopLine=shopMatch?shopMatch[1].trim():'';
 const validShop=shopLine&&!/^(?:店铺ID|版本|过期日期|服务类型|充值版本|生效日期|到期日期|应付金额|实付金额|备注)\s*[:：]?/i.test(shopLine);
 const trailingId=validShop?shopLine.match(/\s*\((\d+)\)\s*$/):null;
 const explicitId=text.match(/(?:^|\n)[ \t]*店铺\s*ID[ \t]*[:：]?[ \t]*(?:\r?\n[ \t]*)?(\d+)/i);
 let shopName=validShop?cleanShopName(shopLine):null;
 let shopId=explicitId?explicitId[1]:trailingId?trailingId[1]:null;
 const tableShop=text.match(/(?:^|\n)[ \t]*([a-fA-F0-9]{8,}|\d{5,})[ \t]+([^\r\n\t]+)/);
 if(!shopName&&tableShop){shopName=cleanShopName(tableShop[2]);shopId=shopId||tableShop[1]}
 // Cropped rows may have no complete shop ID. Use the name immediately before
 // an explicit service type, without treating a truncated ID as a real ID.
 if(!shopName){
  const lines=text.split(/\r?\n/),service=/软件(?:线下)?订购|临时(?:单.{0,2}|胆量)?升级/;
  for(let i=0;i<lines.length;i++){
   const at=lines[i].search(service);if(at<0)continue;
   let candidate=(lines[i].slice(0,at).trim()||lines[i-1]||'').trim();
   const clipped=candidate.match(/(?:^|\s)\d{1,4}[ \t|｜]+(.+)$/);
   if(clipped)candidate=clipped[1];
   candidate=cleanShopName(candidate).replace(/^[|｜"“”'\s]+/,'').trim();
   if(!candidate||candidate.length>80||!/[\u3400-\u9fffA-Za-z]/.test(candidate)||/^(?:名称|服务类型|充值版本|备注|版本|周期|店铺\s*ID|店铺名称|店铺名|应付|实付|生效|到期|过期|图片|\d+\s*(?:单|月|天|个))/.test(candidate)||/\d{4}[-/.]\d/.test(candidate))continue;
   shopName=candidate;break;
  }
 }
 const group=/小红书/.test(text)?'full':/淘宝代付/.test(text)?'taobaopay':/(?<!\d)1688(?!\d)/.test(text)?'1688':/京东/.test(text)?'jd':/常规|淘宝|拼多多|抖店|快手|微信/.test(text)?'regular':null;
 // Treat OCR quotation marks as whitespace only in the calculation view.
 // Preserve character positions for separating payment columns from notes.
 const calculationText=text.replace(/[“”"'‘’「」]/g,' ');
 const differenceExpression=calculationText.match(/\(\s*(\d+(?:\.\d+)?)\s*[-−–]\s*(\d+(?:\.\d+)?)\s*\)\s*(?:[*×xX]\s*)?(0?\.\d+|1(?:\.0+)?)\s*(?:=\s*(\d+(?:\.\d+)?))?/);
 const fullExpression=group==='full'?calculationText.match(/(?<![\d.])(\d+(?:\.\d+)?)\s*[*×xX]\s*(0?\.\d+|1(?:\.0+)?)\s*(?:=\s*(\d+(?:\.\d+)?))?/):null;
 const expression=differenceExpression||(fullExpression?Object.assign([fullExpression[0],fullExpression[1],'0',fullExpression[2],fullExpression[3]],{index:fullExpression.index}):null);
 const formula=expression?{original:+expression[1],base:+expression[2],discount:+expression[3],amount:expression[4]===undefined?null:+expression[4]}:null;
 const detectedMode=/升级/.test(text)?'upgrade':/订购|续订|新订/.test(text)||formula?'order':null;
 const selectedMode=options.plan==='upgrade'?'upgrade':['multi','bulk','full'].includes(options.plan)?'order':null;
 const mode=selectedMode||detectedMode;
 if(selectedMode&&detectedMode&&selectedMode!==detectedMode)warnings.push('所选核对类型与文字业务类型不一致，请切换核对类型或修正文字。');
 let before=null,after=null;
 const up=text.match(/(\d+)\s*单?\s*(?:临时)?升级\s*(?:到|至|为|成)?\s*(\d+)\s*单?/);
 if(up){before=up[1]+'单';after=up[2]+'单'}
 if(!before){const b=text.match(/升级前(?:版本)?\s*[:：]?\s*(\d+)\s*单?/);if(b)before=b[1]+'单'}
 if(!after){const a=text.match(/(?:升级后(?:版本)?|充值版本|订购(?:版本)?|续订(?:版本)?|新订(?:版本)?)\s*[:：]?\s*(\d+)\s*单?/);if(a)after=a[1]+'单'}
 if(!after&&mode==='order'){const a=text.match(/(?:日均\s*)?(\d+)\s*单/);if(a)after=a[1]+'单'}
 if(!after&&mode==='order'){const a=text.match(/软件(?:线下)?订购(?:\s*[/／]\s*定制)?(?:\s*\([^)]*\))?\s*[:：]?\s*[<s]?\s*(\d+)(?![\d./-])/i);if(a)after=a[1]+'单';}
 // Extract the selected recharge version independently of the note's target.
 const rowText=text.replace(/\s+/g,'').replace(/[“”"'「」]/g,'');
 // Read columns independently: OCR may alter the service label or day unit.
 const dates=[...rowText.matchAll(/\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g)];
 const beforeDate=dates.length?rowText.slice(0,dates[0].index):rowText;
 const trailingVersion=dates.length?beforeDate.match(/(?<![\dIlOo])([\dIlOo]{1,6})(?:单)?[|｜,，;；:：。=<>≤≦\[\](){}]*$/):null;
 const versionColumn=beforeDate.match(/[<≤≦s]\s*(\d+)(?:单)?$/i)||beforeDate.match(/(?:升级|订购(?:\/定制)?(?:\([^)]*\))?)(\d+)(?:单)?$/)||trailingVersion;
 const dayColumn=dates.length>=2?rowText.slice(dates[0].index+dates[0][0].length,dates[1].index).match(/^(\d+)(?:天|夭|大|%|日)$/):null;
 const rowFields=dates.length>=3?[null,versionColumn?versionColumn[1]:null,dates[0][0],dayColumn?dayColumn[1]:null,dates[1][0].replace(/[/.]/g,'-'),dates[2][0].replace(/[/.]/g,'-')]:null;
 const selectedVersion=text.match(/充值版本\s*[:：]?\s*[<s=≤≦]*\s*([\dIlOo]+)/i);
 const rawRechargeToken=selectedVersion?selectedVersion[1]:versionColumn?versionColumn[1]:null;
 const rawRecharge=rawRechargeToken?rawRechargeToken.replace(/[Il]/g,'1').replace(/[Oo]/g,'0'):null;
 const validTiers=new Set(['100','300','500','1000','2000','3000','4000','5000','6000','7000','8000','10000','15000','20000','25000','30000','35000','40000','45000','50000','55000','60000']);
 const correctedRecharge=rawRecharge&&!validTiers.has(rawRecharge)&&rawRecharge.startsWith('5')&&validTiers.has(rawRecharge.slice(1))?rawRecharge.slice(1):rawRecharge;
 const versionCorrection=rawRecharge!==correctedRecharge?'“≤”可能被识别成5，已按'+correctedRecharge+'单核验，请对照原图确认。':null;
 const rechargeVersion=correctedRecharge?correctedRecharge+'单':null;
 if(versionCorrection&&after===rawRecharge+'单'&&!up)after=rechargeVersion;

 if(rechargeVersion&&after&&rechargeVersion!==after)warnings.push(`充值版本不一致：表单选择${rechargeVersion}，备注要求${after}。`);
 // 充值页面的“当前版本”可能已被充值覆盖；不将其推断为升级前版本。
 // Normalize Chinese numerals only in the duration parsing view, never in names.
 const chineseNumber=value=>{
  const digits={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
  if(value.includes('十')){const parts=value.split('十');if(parts.length!==2||parts.some(part=>part.length>1))return value;return (parts[0]?digits[parts[0]]:1)*10+(parts[1]?digits[parts[1]]:0);}
  return Number([...value].map(char=>digits[char]).join(''));
 };
 const durationText=(shopName?text.replace(shopName,''):text).replace(/([零〇一二两三四五六七八九十]+)\s*((?:个\s*)?(?:月|季度)|年)/g,(_,number,unit)=>chineseNumber(number)+unit);
 const spans=[...durationText.matchAll(/(\d+(?:\.\d+)?)\s*(?:个)?月|半年|一年|(?<!\d)(\d{1,2})\s*年(?![-/.])|([1-4一二三四])(?:个)?季度|一季/g)].map(m=>m[0]==='半年'?6:m[0]==='一年'?12:m[0]==='一季'?3:m[3]?(Number(m[3])||'一二三四'.indexOf(m[3])+1)*3:m[2]?+m[2]*12:+m[1]);
 let months=spans[0]||null;if(new Set(spans).size>1)warnings.push('文字中有多个不同时长，请核实。');
 let days=null;const explicitDays=durationText.match(/共\s*(\d+)\s*天/);
 if(explicitDays)days=+explicitDays[1];
 else if(!months){
  const noteAt=up?durationText.indexOf(up[0]):-1;
  const dayText=noteAt>=0?durationText.slice(noteAt+up[0].length):durationText;
  const values=[...new Set([...dayText.matchAll(/(?<!\d)(\d+)\s*天/g)].map(m=>+m[1]))];
  if(values.length===1)days=values[0];else if(values.length>1)warnings.push('文字中有多个不同天数，请明确备注中的实际升级或订购天数。');
 }
 const dayCandidates=days===null?[]:Array.from({length:12},(_,i)=>i+1).filter(n=>days>=28*n&&days<=32*n);
 const dateAt=label=>{const m=text.match(new RegExp(label+'\\s*[:：]?\\s*(\\d{4})[-/.年](\\d{1,2})[-/.月](\\d{1,2})'));if(!m)return null;const a=m.slice(1).map(Number),d=new Date(Date.UTC(a[0],a[1]-1,a[2]));return d.getUTCFullYear()===a[0]&&d.getUTCMonth()===a[1]-1&&d.getUTCDate()===a[2]?a:null};
 const start=dateAt('生效日期'),end=dateAt('到期日期');
 if(start&&end){const span=(end[0]-start[0])*12+end[1]-start[1];if(span>0&&start[2]===end[2]){if(months&&months!==span)warnings.push(`备注时长${months}个月，与生效至到期日期${span}个月不一致。`);else months=span}else if(days===null||Date.UTC(end[0],end[1]-1,end[2])<=Date.UTC(start[0],start[1]-1,start[2]))warnings.push('生效与到期日期不是正向的整月周期，暂不能自动按月核对。')}
 if(days!==null){
  if(months){if(!dayCandidates.includes(months))warnings.push(`备注${days}天不在${months}个月的${28*months}–${32*months}天范围内，请核实。`);}
  else if(dayCandidates.length===1)months=dayCandidates[0];
  else if(dayCandidates.length>1)warnings.push(`${days}天同时符合${dayCandidates.join('、')}个月，请在备注补充实际计费月份后核对。`);
  else warnings.push(`${days}天无法按每月28–32天匹配1至12个月，请核实天数。`);
 }
 const periodStart=rowFields?rowFields[4]:null,periodEnd=rowFields?rowFields[5]:null;
 let periodDays=null;
 if(rowFields){
  const asDate=value=>{const [y,m,d]=value.split('-').map(Number),date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?date.getTime():NaN};
  periodDays=(asDate(periodEnd)-asDate(periodStart))/86400000;
  if(!Number.isFinite(periodDays)||periodDays<=0)warnings.push('生效至到期日期无效，请核实日期顺序与日期值。');
  else {
   if(months&&(periodDays<28*months||periodDays>32*months))warnings.push(`日期周期不一致：${periodStart}至${periodEnd}共${periodDays}天，不符合备注${months}个月的${28*months}–${32*months}天范围。`);
   if(rowFields[3]!==null&&Math.abs(+rowFields[3]-periodDays)>1)warnings.push(`表格周期${rowFields[3]}天与日期间隔${periodDays}天不一致。`);
   if(days!==null&&Math.abs(days-periodDays)>1)warnings.push(`备注${days}天与日期间隔${periodDays}天不一致。`);
  }
 }
 const labeledAmount=label=>{const m=text.match(new RegExp(label+'\\s*[:：]?\\s*[¥￥]?\\s*(-?\\d+(?:\\.\\d+)?)'));return m?Number(m[1]):null};
 let amount=labeledAmount('实付金额');if(amount===null)amount=labeledAmount('应付金额');
 const upgradeEquation=mode==='upgrade'?text.slice(up?up.index:0).match(/(\d+(?:\.\d+)?)\s*[-−–]\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/):null;
 const prefixEnd=formula?expression.index:up?up.index:null;
 const tableRegion=prefixEnd!==null?text.slice(0,prefixEnd):text;
 const tablePairs=[...tableRegion.matchAll(/(?<![\d./-])(\d+(?:\.\d{1,2})?)\s*[|｜Il]\s*(\d+(?:\.\d{1,2})?)(?![\d./-])|(?<![\d.])(\d+\.\d{2})\s+(\d+\.\d{2})(?!\d)/g)];
 if(tablePairs.length===1){
  const values=tablePairs[0].slice(1).filter(value=>value!==undefined).map(Number);
  checkAmounts(values[0],values[1],'表格两列支付金额不一致，请核实。');
  if(amount!==null)checkAmounts(amount,values[1],'表格支付金额与标注的付款金额不一致。');
  if(amount===null)amount=values[1];
 }
 if(amount===null&&formula)amount=formula.amount;
 if(upgradeEquation){
  const equationAmount=+upgradeEquation[3];
  if(amount!==null)checkAmounts(amount,equationAmount,`表单金额${amount}元与升级算式结果${equationAmount}元不一致。`);
  if(amount===null)amount=equationAmount;
 }
 const due=labeledAmount('应付金额'),paid=labeledAmount('实付金额');
 if(due!==null&&paid!==null)checkAmounts(due,paid,`应付${due}元与实付${paid}元不一致。`);
 // 时长后的数字若紧接“折”，属于折扣；同时禁止回退截取95或8.5的一部分。
 const tail=durationText.match(/(?:\d+(?:\.\d+)?\s*(?:个)?月|半年|一年|\d+\s*年|\d+\s*天)\s*(?:[,，;；。\s]|共|金额|费用|应付|实付|支付|收款|为|是|[:：]|[¥￥])*\s*(-?\d+(?:\.\d+)?)(?![\d.]|\s*(?:折|(?:个\s*)?月|年|天|单)|\s*[-−–+*/×÷=])\s*元?/);
 const yuan=[...text.matchAll(/(-?\d+(?:\.\d+)?)\s*元/g)];
 if(yuan.length===1){if(amount===null)amount=+yuan[0][1];else checkAmounts(amount,+yuan[0][1],'表单金额与备注元金额不一致。');}
 if(amount===null&&tail)amount=+tail[1];
 if(tail&&amount!==null)checkAmounts(+tail[1],amount,`文字金额${tail[1]}元与表单金额${amount}元不一致。`);
 const d=text.match(/(?<![\d.])(95|92|85|9\.5|9\.2|8\.5|9|8)(?:\s*)折/);const discount=d?(+d[1]>10?+d[1]/100:+d[1]/10):formula?formula.discount:null;
 let plan=/多店/.test(text)?'multi':/大单/.test(text)?'bulk':/原价|无优惠|不打折/.test(text)?'none':null;
 if(['multi','bulk'].includes(options.plan)){if(plan&&plan!==options.plan)warnings.push('选择的优惠方案与文字不一致。');plan=options.plan}
 if(!plan&&formula)plan='formula';
 if(formula&&d&&Math.abs(discount-formula.discount)>1e-8)warnings.push('文字折扣与备注算式折扣不一致。');
 if(formula&&amount!==null&&formula.amount!==null)checkAmounts(amount,formula.amount,`表单金额${amount}元与备注算式结果${formula.amount}元不一致。${amount===Math.round(formula.amount*100)?'支付金额可能漏识别小数点，请对照原图确认。':''}`);
 if(mode==='order'&&!plan&&!discount)plan='none';
 if(mode==='order'&&group==='full'&&discount){if(!plan)plan='fullDiscount';if(months!==12)warnings.push('小红书订购优惠仅支持12个月，请确认周期或取消折扣。');}
 if(mode==='order'&&discount&&!plan)missing.push('优惠类型（多店或大单）');
 if(mode==='order'&&plan!=='none'&&!discount)missing.push('折扣');
 if(mode==='upgrade'&&discount)warnings.push('升级文字包含折扣，原表升级公式未规定折扣处理，需人工确认。');
 if(!mode)missing.push('业务类型（升级或订购）');
 if(mode==='upgrade'&&!before)missing.push('升级前版本');
 if(!after)missing.push(mode==='order'?'订购版本':'升级后版本');
 if(!months)missing.push('时长');else if(!Number.isInteger(months)||months<1||months>12)warnings.push('时长须为1至12个月。');
 if(amount===null)missing.push('待核对金额');else if(amount<0||Math.abs(amount*100-Math.round(amount*100))>1e-6)warnings.push('金额须为非负数，最多两位小数。');
 return {mode,group,before,after,months,amount,plan,discount,missing,warnings,start,end,shopName,shopId,formula,roundingPairs,days,dayCandidates,rechargeVersion,versionCorrection,periodStart,periodEnd,periodDays};
}
function detectCheckType(raw){
 const parsed=parseText(raw);
 if(parsed.mode==='upgrade')return 'upgrade';
 if(parsed.mode==='order'){
  if(parsed.group==='full')return 'full';
  return ['300单','500单'].includes(parsed.after)?'multi':'bulk';
 }
 return null;
}
function splitRecords(raw){
 const lines=raw.normalize('NFKC').split(/\r?\n/),records=[];let current=[];
 const startsRow=line=>/^[ \t]*(?:[a-fA-F0-9]{8,}|\d{5,})[ \t]+(?=[^\d\s])/.test(line);
 for(const line of lines){if(startsRow(line)){if(current.length)records.push(current.join('\n'));current=[line];}else if(current.length)current.push(line);}
 if(current.length)records.push(current.join('\n'));
 return records.length>1?records:[raw];
}
if(typeof module!=='undefined')module.exports={parseText,detectCheckType,splitRecords};else {root.parseText=parseText;root.detectCheckType=detectCheckType;root.splitRecords=splitRecords;}
})(globalThis);
