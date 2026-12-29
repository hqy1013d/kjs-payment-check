const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseText,detectCheckType,splitRecords}=require('../parser.js');
const row=(id,name,version,note,amount)=>`${id} ${name} 临时单量升级 ≤${version} 2030-12-29 32天 2030-12-29 | 2031-01-29 ${amount}.00 | ${amount}.00 ${note}`;
const a=row('900000001','示例店铺A',2000,'1000单升级到2000单1个月260-160=100',100),b=row('900000002','示例店铺B',500,'300单升级到500单1个月100-80=20元',20),c=row('900000003','示例店铺C',2000,'1000单升级到2000单1个月260-160=100',100);
const raw=[a,b,c].join('\n');assert.equal(splitRecords(raw).length,3);assert.deepEqual(splitRecords(a),[a]);assert.equal(splitRecords('店铺ID | 名称 服务类型\n'+raw).length,3);assert.equal(splitRecords(a+'\n'+b.replace('100-80=20元','\n100-80=20元')+'\n'+c).length,3);
const html=fs.readFileSync('index.html','utf8'),pricing=html.match(/<script id="pricing-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const nodes={};function element(){return {value:'',dataset:{},style:{},children:[],addEventListener(){},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]}}}const get=id=>nodes[id]||(nodes[id]=element());
const ctx=vm.createContext({parseText,detectCheckType,splitRecords,document:{getElementById:id=>id==='pricing-data'?{textContent:pricing}:get(id),createElement:element},location:{protocol:'https:'}});
vm.runInContext(html.slice(html.indexOf('const DATA='),html.indexOf("for(const id of ['before','after'])")),ctx);vm.runInContext(fs.readFileSync('paste.js','utf8'),ctx);
get('pastePlan').value='upgrade';get('pasteGroup').value='regular';get('paymentScope').value='offline';
function check(text,expected){get('pasteText').value=text;ctx.quickCheck();assert.equal(get('pasteResult').children[0].textContent,expected);assert.equal(get('pasteText').value,text);assert.equal(get('pastePlan').value,'upgrade');assert.equal(get('pasteGroup').value,'regular');}
check(raw,'共 3 家 · 通过 3 家 · 异常 0 家 · 待确认 0 家');
check([a,b.replace('≤500','≤300'),c].join('\n'),'共 3 家 · 通过 2 家 · 异常 1 家 · 待确认 0 家');
check([a,b.replace('1个月',''),c].join('\n'),'共 3 家 · 通过 2 家 · 异常 0 家 · 待确认 1 家');
console.log('PASS batch split, wrapped note, independent amount/version/period results, counts and original input preservation');
check(raw,'共 3 家 · 通过 3 家 · 异常 0 家 · 待确认 0 家');
const table=get('pasteResult').children[1].children[0];assert.equal(table.className,'batch-table');assert.equal(table.children[0].children[0].children.length,8);const tableRows=table.children[1].children;assert.equal(tableRows.length,3);assert.equal(tableRows[1].children[0].textContent,'示例店铺B');assert.equal(tableRows[1].children[2].textContent,'500单 / 500单');assert.equal(tableRows[1].children[4].textContent,'¥ 20.00');assert.equal(tableRows[1].children[5].textContent,'¥ 20.00');assert.equal(tableRows[1].children[7].children[0].children[0].textContent,'展开');assert.equal(tableRows[1].children[7].children[0].open,undefined);
console.log('PASS compact table columns, three shop rows, amounts, independent details collapsed by default');
