const assert=require('node:assert/strict'),{parseText}=require('../parser.js');
for(const service of ['临时单量升级','临时单蛇升级','临时胆量升级','临时升级']){
 const p=parseText(`652283582 独驰服饰旋舰店 ” ${service} <300 2026-12-03 65天 2026-12-03 | 2027-02-05 60.00 | 60.00 100单升级300单，2个月，60元`,{plan:'upgrade'});
 assert.equal(p.shopName,'独驰服饰旗舰店');assert.equal(p.amount,60);assert.equal(p.months,2);assert.equal(p.warnings.length,0);
}
assert.equal(parseText('店铺名：独驰服饰旗舰店 (652283582)\n100单升级300单2个月60元').shopName,'独驰服饰旗舰店');
assert.equal(parseText('店铺：独驰服饰旗舰店 ” 临时单蛇升级 <300\n100单升级300单2个月60元').shopName,'独驰服饰旗舰店');
assert.equal(parseText('66d990f502383e001536b6bd TXBX旗舰店 软件线下订购（小红书）300单一季度229元').shopName,'TXBX旗舰店');
assert.equal(parseText('12345678 FDR旗舰店 软件订购/定制 300单一年9折216元').shopName,'FDR旗舰店');
assert.equal(parseText('店铺名：旋风服饰专卖店\n100单升级300单1个月30元').shopName,'旋风服饰专卖店');
for(const prefix of ['7 河北家装卫浴','河北家装卫浴','名称 服务类型 充值版本 备注 7 河北家装卫浴']){
 const p=parseText(prefix+' 临时单量升级 ≤300 2026-12-03 32天 2026-12-03 | 2027-01-03 30.00 | 30.00 100单升级300单，1个月，30元');assert.equal(p.shopName,'河北家装卫浴');assert.equal(p.amount,30);assert.equal(p.shopId,null);
}
assert.equal(parseText('名称\n7 河北家装卫浴\n临时单量升级 ≤300\n100单升级300单1个月30元').shopName,'河北家装卫浴');
assert.equal(parseText('名称\n服务类型\n临时单量升级\n100单升级300单1个月30元').shopName,null);
assert.equal(parseText('100单临时升级300单1个月30元').shopName,null);
assert.equal(parseText('7号家居 临时单量升级 100单升级300单1个月30元').shopName,'7号家居');
for(const prefix of ['1735/0428','51735/0428','1 735 / 0428']){
 const p=parseText('店铺名：'+prefix+'魅沫离车品旗舰店\n517570428 魅沫离车品旗舰店 临时单量升级 300单升级1000单5个月286元');assert.equal(p.shopName,'魅沫离车品旗舰店');assert.equal(p.amount,286);assert.equal(p.months,5);
}
assert.equal(parseText('店铺名：7号家居\n100单升级300单1个月30元').shopName,'7号家居');
assert.equal(parseText('店铺名：1688家居专卖店\n100单升级300单1个月30元').shopName,'1688家居专卖店');
assert.equal(parseText('1735/0428魅沫离车品旗舰店 临时单量升级 ≤1000 300单升级1000单5个月286元').shopName,'魅沫离车品旗舰店');
console.log('PASS OCR service boundaries, trailing quotes, common suffix typo, labeled shops, hex IDs and unchanged store-name prefixes');
