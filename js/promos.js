/*! YORULINE | Made by bal1st1k */
/* YORULINE — local promo codes catalog and redemption. */
(function (root) {
  'use strict';
  const MAX_CREDITS = 1e9;
  const MAX_CASES = 99999;

  const list = Object.freeze([
    Object.freeze({
      code: 'YORULINE100K',
      title: '₡ 100 000',
      description: 'Крупный стартовый бонус на любую машину или кейсы.',
      type: 'credits',
      credits: 100000
    }),
    Object.freeze({
      code: 'NEWYEAR2027',
      title: '₡ 50 000 + 3 кейса',
      description: 'Новогодний набор: кредиты и кейсы Touge Tuned.',
      type: 'bundle',
      credits: 50000,
      cases: 3
    }),
    Object.freeze({
      code: 'STARTCASH',
      title: '₡ 25 000',
      description: 'Запас кредитов для тюнинга и первых покупок.',
      type: 'credits',
      credits: 25000
    }),
    Object.freeze({
      code: 'BLACKBIRD930',
      title: 'Porsche 911 Turbo 3.3',
      description: 'Blackbird Spec из магазина (компенсация при наличии).',
      type: 'car',
      carId: '930-blackbird'
    }),
    Object.freeze({
      code: 'PROJECTD86',
      title: 'Toyota AE86 Project D',
      description: 'Project D Spec из витрины «Призрак Акины».',
      type: 'car',
      carId: 'ae86-project-d'
    }),
    Object.freeze({
      code: 'S2000SHADOW',
      title: 'Honda S2000 (AP1)',
      description: 'Из витрины Purple Shadow.',
      type: 'car',
      carId: 's2000'
    }),
    Object.freeze({
      code: 'BMWM3E46',
      title: 'BMW M3 Coupé (E46)',
      description: 'Из витрины BMW Motorsport.',
      type: 'car',
      carId: 'm3-e46'
    }),
    Object.freeze({
      code: 'EVO2W201',
      title: 'Mercedes-Benz 190 E Evo II',
      description: 'Из витрины Homologation 502.',
      type: 'car',
      carId: 'w201-evo2'
    }),
    Object.freeze({
      code: 'AUDITTRS8J',
      title: 'Audi TT RS Coupé (8J)',
      description: 'Из витрины «Городской спорткласс».',
      type: 'car',
      carId: 'ttrs-8j'
    }),
    Object.freeze({
      code: 'DELTAINTEGRALE',
      title: 'Lancia Delta HF Evo II',
      description: 'Из витрины Salone Italiano.',
      type: 'car',
      carId: 'delta-evo2'
    })
  ]);

  const known = new Set(list.map(item => item.code));
  const normalize = value => String(value ?? '').trim().toUpperCase();
  const find = value => {
    const code = normalize(value);
    return list.find(item => item.code === code) || null;
  };
  const isRedeemed = (save, code) => {
    const normalized = normalize(code);
    return Array.isArray(save?.redeemedPromos) && save.redeemedPromos.includes(normalized);
  };
  const formatCredits = value => Math.floor(value || 0).toLocaleString('ru-RU');

  function ensureList(save) {
    if (!Array.isArray(save.redeemedPromos)) save.redeemedPromos = [];
    save.redeemedPromos = [...new Set(save.redeemedPromos.map(normalize).filter(code => known.has(code)))];
    return save.redeemedPromos;
  }

  function redeem(save, input, cars = []) {
    const code = normalize(input);
    if (!code) return { ok: false, reason: 'empty', message: 'Введи промокод.' };
    const promo = find(code);
    if (!promo) return { ok: false, reason: 'invalid', message: `Промокод «${code}» не найден.` };
    const redeemed = ensureList(save);
    if (redeemed.includes(promo.code)) {
      return { ok: false, reason: 'used', code: promo.code, message: `Промокод ${promo.code} уже активирован.` };
    }

    let duplicateCar = false;
    let message = '';
    const reward = { type: promo.type, credits: 0, cases: 0, carId: null };

    if (promo.type === 'credits' || promo.type === 'bundle') {
      const addCredits = Math.max(0, Math.floor(promo.credits || 0));
      const addCases = Math.max(0, Math.floor(promo.cases || 0));
      save.credits = Math.min(MAX_CREDITS, Math.max(0, Math.floor(save.credits || 0)) + addCredits);
      reward.credits = addCredits;
      if (addCases > 0) {
        if (!save.inventory) save.inventory = { cases: {}, cards: {} };
        if (!save.inventory.cases) save.inventory.cases = {};
        const current = Math.max(0, Math.floor(save.inventory.cases.street || 0));
        save.inventory.cases.street = Math.min(MAX_CASES, current + addCases);
        reward.cases = addCases;
        message = `Активирован ${promo.code}: +₡ ${formatCredits(addCredits)} и ×${addCases} кейса Touge Tuned.`;
      } else {
        message = `Активирован ${promo.code}: +₡ ${formatCredits(addCredits)}.`;
      }
    } else if (promo.type === 'car') {
      const car = cars.find(item => item.id === promo.carId);
      if (!car) return { ok: false, reason: 'missing-car', message: 'Машина из промокода не найдена в каталоге.' };
      if (!Array.isArray(save.owned)) save.owned = [];
      if (save.owned.includes(car.id)) {
        duplicateCar = true;
        const comp = Math.max(0, Math.floor(car.price || 0));
        save.credits = Math.min(MAX_CREDITS, Math.max(0, Math.floor(save.credits || 0)) + comp);
        reward.credits = comp;
        reward.carId = car.id;
        message = `${car.name} уже в гараже! Компенсация по ${promo.code}: +₡ ${formatCredits(comp)}.`;
      } else {
        save.owned.push(car.id);
        reward.carId = car.id;
        message = `Активирован ${promo.code}: добавлена ${car.name}!`;
      }
    }

    redeemed.push(promo.code);
    return { ok: true, code: promo.code, promo, reward, duplicateCar, message };
  }

  root.NDPromos = { list, normalize, find, isRedeemed, ensureList, redeem };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NDPromos;
})(globalThis);
