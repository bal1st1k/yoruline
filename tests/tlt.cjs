'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const catalog=require('../js/catalog.js'),shop=require('../js/shop.js'),progress=require('../js/progress.js'),loot=require('../js/loot.js');
const {Engine}=require('../js/engine.js');
const ids=Object.keys(catalog.vazModels);
assert.equal(ids.length,11);
assert.deepEqual(ids.map(id=>catalog.vazModels[id].price),[1800,2400,2700,3400,2100,2900,3200,3600,4800,4200,5200]);
const offer=shop.tlt;
assert.deepEqual([offer.casePrice,offer.blueChance,offer.yellowChance,offer.currencyChance,offer.carChance,offer.maxRewards],[500,.75,.10,.09,.06,1]);
function open(roll,alreadyOwned){
  const save=progress.defaults();save.credits=500;
  assert.ok(shop.purchaseCase(save,'tlt').ok);
  assert.equal(save.credits,0);
  if(alreadyOwned)save.owned.push(alreadyOwned);
  const rolls=[.999,roll,0];
  const result=loot.openCase(save,()=>rolls.shift()??0,'tlt');
  assert.equal(result.count,1);assert.equal(save.inventory.cases.tlt,0);
  return result.rewards[0];
}
const {getCard}=require('../js/tuning-cards.js');
assert.equal(getCard(open(.7499).cardId).rarity,'blue');
assert.equal(getCard(open(.75).cardId).rarity,'yellow');
assert.equal(open(.9399).type,'currency');
const save=progress.defaults();save.credits=50000;
for(const [i,id] of ids.entries()){
  const reward=open(.94+.06*(i+.5)/ids.length);
  assert.equal(reward.carId,id);
  assert.equal(open(.94+.06*(i+.5)/ids.length,id).duplicate,true);
  assert.ok(shop.purchaseExclusiveCar(save,id).ok);
  const model=catalog.vazModels[id],car=catalog.cars.find(item=>item.id===id);
  assert.equal(model.paintCodes.length,6);
  const spriteHashes=new Set();
  for(const code of model.paintCodes){
    const file=catalog.getCarSprite(car,code,true),png=fs.readFileSync(file);
    assert.equal(png[25],6);
    spriteHashes.add(require('node:crypto').createHash('sha256').update(png).digest('hex'));
  }
  assert.equal(spriteHashes.size,6);
  save.paints[id]=model.paintCodes.at(-1);
  const engine=new Engine({carId:id,paint:save.paints[id]});
  assert.equal(engine.player.sprite,catalog.getCarSprite(car,save.paints[id],true));
}
assert.deepEqual(progress.sanitize(save).paints,save.paints);
assert.equal(catalog.getSwapPrice('vaz-2108','vaz-21126'),3500);
assert.equal(catalog.getSwapPrice('vaz-2107','vaz-415'),6800);
assert.equal(catalog.getSwapPrice('vaz-2121','vaz-415'),6800);
assert.equal(catalog.computeBuild('vaz-2121',{},'vaz-415').engineId,'vaz-415');
save.ownedEngines['vaz-2121'].push('vaz-415');save.selectedEngines['vaz-2121']='vaz-415';
assert.equal(progress.sanitize(save).selectedEngines['vaz-2121'],'vaz-415');
assert.equal(catalog.getSwapPrice('vaz-2114','vaz-21124-t'),9500);
for(const [car,engine] of [['vaz-2101','vaz-21126'],['ae85','vaz-415'],['vaz-2121','vaz-21126'],['vaz-2121','vaz-21124-t'],['ae85','vaz-21124-t'],['vaz-2108','2jzgte'],['vaz-2107','sr20det'],['vaz-2121','4age']]){
  assert.equal(catalog.canUseEngine(car,engine),false);
  assert.equal(catalog.getSwapPrice(car,engine),0);
  assert.notEqual(catalog.computeBuild(car,{},engine).engineId,engine);
  save.ownedEngines[car].push(engine);save.selectedEngines[car]=engine;
  const sanitized=progress.sanitize(save);
  assert.ok(!sanitized.ownedEngines[car].includes(engine));
  assert.equal(sanitized.selectedEngines[car],catalog.cars.find(item=>item.id===car).stockEngineId);
}
console.log('PASS Tolyatti: 11 cars, one reward, all outcome bins, 66 paint sprites, save round trip and layout-gated swaps');
