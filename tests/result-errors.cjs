const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),{parseText,detectCheckType}=require('../parser.js');
const nodes={};function element(){return {value:'',dataset:{},children:[],addEventListener(){},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]}}}const $=id=>nodes[id]||(nodes[id]=element());const ctx=vm.createContext({$,parseText,detectCheckType,document:{createElement:element},location:{protocol:'https:'}});vm.runInContext(fs.readFileSync('paste.js','utf8'),ctx);
$('pastePlan').value='upgrade';$('pasteGroup').value='regular';
function check(text,title,basis){$('pasteText').value=text;ctx.quickCheck();assert.equal($('pasteResult').className,'status bad');assert.equal($('pasteResult').children[0].textContent,title);if(basis)assert.match($('pasteResult').children[1].textContent,basis);}
check('服务类型 临时单量升级\n充值版本 ≤300\n生效日期 2030-12-28\n到期日期 2031-02-28\n应付金额30\n实付金额30\n备注100单升级300单一个月80-50=30元','日期周期有误',/备注周期：1个月；所选日期实际为：2个月/);
assert.equal($('pasteResult').children.filter(n=>n.textContent&&n.textContent.includes('备注时长')).length,0);
assert.match($('pasteResult').children.at(-1).textContent,/修改业务表单中的日期或备注/);
check('900000001 示例店铺A 临时单量升级 ≤300 2030-12-28 91天 2030-12-28 | 2031-03-28 50.00 | 50.00 300单升级到500单3个月50元','充值版本有误',/当前选择：300单；应选择：500单/);
$('pasteText').value='100单升级300单30元';ctx.quickCheck();assert.equal($('pasteResult').children[0].textContent,'暂无法核对');
assert.match(fs.readFileSync('index.html','utf8'),/网页版：v\.111\.43/);
console.log('PASS form date mismatch error, table version error, incomplete input pending, new version format');
