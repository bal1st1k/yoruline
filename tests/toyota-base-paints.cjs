'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const catalog = require('../js/catalog.js');
const { Engine } = require('../js/engine.js');
const progress = require('../js/progress.js');

const expected = {
  altezza: {'576':'#F2C418','8M6':'#1E407A','3P0':'#C81A22','040':'#F2F3EE','1C0':'#C2C6CA','202':'#18191C'},
  ae85: {'3E5':'#C41E24','041':'#F0EFEA','147':'#B8BDC2','547':'#DFB830','8B4':'#1E3654','202':'#1A1B1E'},
  mrs: {'3P0':'#C81A22','576':'#F2C418','8M6':'#1E407A','6R4':'#28523A','040':'#F2F3EE','1D0':'#BFC4C8'},
  mr2: {'3E5':'#C41E24','746':'#1B6B6E','576':'#F2C418','8B6':'#1F4578','040':'#F2F3EE','202':'#18191C'},
  ae86: {'3E5':'#C41E24','041':'#F2F1EC','138':'#B5BAC0','557':'#E8BE28','8B4':'#1D324D','202':'#191A1D'},
  supra: {'3L2':'#C11B24','8L5':'#1E325C','6P3':'#1B382C','040':'#F2F3EE','199':'#BFC4C8','202':'#18191C'}
};

for (const [id, colors] of Object.entries(expected)) {
  const car = catalog.cars.find(item => item.id === id);
  assert.ok(car && !car.shopExclusive, id);
  const palette = catalog.getCarPaints(id);
  assert.deepEqual(Object.keys(palette), Object.keys(colors), id);
  const hashes = new Set();
  for (const [code, hex] of Object.entries(colors)) {
    assert.equal(palette[code][1], hex, `${id} ${code}`);
    assert.equal(catalog.hasCarPaint(id, code), true);
    const sprite = catalog.getCarSprite(car, code, true);
    const data = fs.readFileSync(path.resolve(__dirname, '..', sprite));
    assert.equal(data.subarray(1,4).toString(), 'PNG', sprite);
    assert.equal(data[25], 6, `RGBA sprite: ${sprite}`);
    assert.ok(data.readUInt32BE(16) >= 1024, `High-resolution sprite: ${sprite}`);
    hashes.add(createHash('sha256').update(data).digest('hex'));
    assert.equal(new Engine({carId:id,paint:code}).player.sprite, sprite);
  }
  assert.equal(hashes.size, 6, `${id} paint variants must differ`);
  const save = progress.defaults();
  save.owned.push(id);
  save.paints[id] = Object.keys(colors)[0];
  assert.equal(progress.sanitize(save).paints[id], save.paints[id], `${id} paint must survive save validation`);
}
console.log('PASS six base Toyota models have all 36 requested paints, saved choices and distinct RGBA race sprites');
