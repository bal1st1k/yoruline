/*! YORULINE | Made by bal1st1k */
/* YORULINE — supplied garage data, transparent game economy and build maths. */
(function (root) {
  'use strict';

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const round50 = amount => Math.round(amount / 50) * 50;
  const spriteRoot = 'for promt/car/SPRITE 2D/';
  const discount = 0.65;
  const offerDate = '2026-10-27';
  // referenceUsd contains observed asking prices only when priceBasis === 'offer'.
  // Other ranges are explicitly editorial estimates; see ECONOMY.md.
  const engineRows = [
    ['cepa','2.5L CEPA TFSI',340,183,[0,0],'stock-only','https://www.audi.com/en/highlights-from-40-years-of-audi-sport-gmbh-15337/the-return-of-a-unique-concept-15347','Рядный I5 Turbo 2480 см³, CGI-блок, непосредственный впрыск, порядок 1–2–4–5–3. Данные пользователя.'],
    ['vw-kr','1.8L KR 16V',139,128,[0,0],'stock-only',null,'Атмосферный I4 с механическим впрыском Bosch K-Jetronic.'],
    ['vw-1h','1.8L 1H G-Lader',160,142,[0,0],'stock-only',null,'Омологационный I4 объёмом 1763 см³ со спиральным нагнетателем G60.'],
    ['vw-abv','2.9L ABV VR6',190,178,[0,0],'stock-only',null,'Узкоугольный VR6 с развалом 15° и одной 12-клапанной головкой.'],
    ['vw-bfh','3.2L BFH VR6',241,185,[0,0],'stock-only',null,'24-клапанный VR6 с фазовращателями и впуском изменяемой геометрии.'],
    ['vw-axx','2.0L AXX TFSI',200,152,[0,0],'stock-only',null,'EA113 с непосредственным впрыском FSI и турбокомпрессором BorgWarner K03.'],
    ['182-b6', '182 B6.000', 220, 168, [0,0], 'stock-only', null, 'Штатная пятицилиндровая турбо-двадцатиклапанная версия Fiat. Данные пользователя.'],
    ['ar67203', 'AR 67203', 190, 158, [0,0], 'stock-only', null, '2.0 16V Turbo Q4. Данные пользователя.'],
    ['ar16102', 'AR 16102 Busso V6', 220, 172, [0,0], 'stock-only', null, '3.0 V6 24V. Данные пользователя.'],
    ['835a8', '835A8.046', 215, 158, [0,0], 'stock-only', null, '2.0 16V Turbo Sedici. Данные пользователя.'],
    ['1jz-gte', '1JZ-GTE', 180, 217, [5800, 5800], 'offer',
      'https://www.jdmofwa.com/product/jdm-toyota-1jz-gte-vvti-turbo-engine-with-automatic-transmission-swap-1jzgte',
      '1JZ-GTE VVT-i с автоматической КПП, ECU и жгутом; ориентир предложения, характеристики игры сохранены.'],
    ['sr20det', 'SR20DET', 250, 139, [6799, 6799], 'offer',
      'https://lajdm.com/nissan/engines/nissan-silvia-sr20det-red-top-black-top/545/nissan-silvia-s13-blacktop-engine-5-speed-manual-rwd-trans-jdm-sr20det-motor/',
      'Турбо-четвёрка Nissan. Одна выбранная котировка за комплект S13 с механической КПП.'],
    ['ca18det', 'CA18DET', 175, 150, [3800, 3800], 'offer',
      'https://jdmsource.ca/products/jdm-nissan-sr20det-s14-engine-and-transmission-sr20-silvia-240sx-turbo-copy',
      'Компактный турбомотор ранней Silvia. Одна найденная котировка за мотор с КПП.'],
    ['rb25det', 'RB25DET', 225, 189, [4599.99, 7000], 'offer',
      'https://jdmsource.ca/collections/nissan-engines/products/jdm-nissan-rb25det-neo-engine-turbo-2-5l-awd-model-skyline-stagea-rb25',
      'Рядная турбо-шестёрка. Диапазон включает NEO AWD и Series 2 RWD с КПП; верхняя карточка распродана.'],
    ['rb26dett', 'RB26DETT', 290, 240, [4895, 4895], 'offer',
      'https://jdmracingmotors.com/product/nissan-skyline-bnr32-gtr-rb26dett-engine-swap-for-1989-1994-nissans-w-ecu-complete-engine-harness-no-transmission/',
      'Рядная шестёрка GT-R. Котировка за мотор с ECU и жгутом, без КПП; карточка OUT OF STOCK.'],
    ['3sge', '3S-GE', 175, 129, [2199, 2199], 'offer',
      'https://www.jdm-online.com/products/3s-ge-1994-1999-toyota-celica-st202-2-0l-na-engine-mr2-non-turbo-jdm',
      'Атмосферный 3S-GE из Celica ST202; применимость к MR2 требует проверки.'],
    ['2jzgte', '2JZ-GTE', 280, 269, [12800, 12800], 'offer',
      'https://www.suprastore.com/2jzgteengine.html',
      'Рядная турбо-шестёрка Supra. Одна подтверждённая котировка; наличие и комплектность требуют уточнения у продавца.'],
    ['3au', '3A-U', 80, 189, [600, 1400], 'estimate', null,
      'Штатный мотор AE85. Масса сохранена из пользовательской таблицы; цена оценочная.'],
    ['f5a-turbo', 'F5A Turbo', 64, 60, [0, 0], 'stock-only', null,
      'Штатный мотор Suzuki Alto Works RS-X. Внутриигровая масса двигателя — оценка; свап отключён.'],
    ['5a-f', '5A-F', 85, 126, [0, 0], 'stock-only', null,
      'Штатный мотор Toyota Corolla Levin AE91. Масса двигателя взята как внутриигровая оценка; свап отключён.'],
    ['4k-u', '4K-U', 72, 105, [0, 0], 'stock-only', null,
      'Штатный мотор Toyota Starlet KP61. Внутриигровая масса двигателя — оценка; свап отключён.'],
    ['4age', '4A-GE 16V', 130, 111, [3250, 3250], 'offer',
      'https://partnests.com/engine/toyota-4a-ge-engine-for-sale/',
      'Предложение семейства 4A-GE; продавец предлагает уточнять 16-клапанную версию перед покупкой.'],
    ['1zzfe', '1ZZ-FE', 140, 102, [1399, 1399], 'offer',
      'https://www.jdmcalifornia.com/product/jdm-toyota-celica-corolla-matrix-2000-2004-1zz-fe-engine-1-8l-vvti-1zz/',
      'Лёгкий мотор MR-S. Ценовой ориентир — предложения семейства 1ZZ для Corolla/Celica, без гарантии комплекта MR-S.'],
    ['3sge-beams', '3S-GE BEAMS', 209, 177, [1749, 2799], 'offer',
      'https://www.jdmenginedepotinc.com/toyota-altezza-engines/',
      'Версия для Altezza с отдельной массой из таблицы. Цены относятся к разным комплектам мотора и трансмиссии.'],
    ['b16b', 'B16B', 185, 184, [7000, 7000], 'offer',
      'https://dmvjdmdepot.com/products/1996-1997-1998-1999-2000-honda-civic-jdm-b16b-type-r-1-6l-vtec-engine-5-speed-manual-transmission-s4c-lsd',
      'Высокооборотная четвёрка. Котировка за B16B с КПП; мотор EG6 сохранён именно как B16B по исходным данным.'],
    ['b18c', 'B18C', 200, 184, [7599, 7599], 'offer',
      'https://lajdm.com/honda/engines/jdm-b20b-b16a-b16b-b18b-b18c-spec-r-gsr-type-r-motorss/399/honda-integra-dc2-b18c-type-r-96-spec-itr-5-speed-lsd-complete-swap-jdm/',
      'Мотор Integra Type R. Единственная выбранная котировка — комплект с 5-ступенчатой LSD КПП.'],
    ['c30a', 'C30A', 274, 147, [7000, 14000], 'estimate', null,
      'Атмосферный V6 NSX; в таблице масса без маховика и коллекторов. Цена оценочная.'],
    ['4g63t', '4G63T', 275, 119, [2899, 2899], 'offer',
      'https://www.jdm-online.com/products/jdm-96-98-mitsubishi-lancer-evolution-iv-4g63-2-0l-dohc-turbo-engine-evo-4-2',
      'Котировка семейства Evo IV; SOLD OUT. Состав комплекта описан противоречиво и требует проверки. Масса сохранена из пользовательской таблицы.'],
    ['ej207', 'EJ207', 280, 151, [6450, 6450], 'offer',
      'https://www.jdmcalifornia.com/product/jdm-subaru-wrx-ej207-version8/',
      'Оппозитный турбомотор STI. Одна выбранная котировка за Version 8 с 6-ступенчатой КПП.'],
    ['13b-rew', '13B-REW', 230, 175, [7499, 7999.99], 'offer',
      'https://www.jdmenginedepotinc.com/product/96-98-mazda-rx7-1-3l-twin-turbo-engine-5spd-trans-loom-ecu-jdm-13b-201533/',
      'Роторный twin-turbo RX-7. Масса 175 кг — округлённая середина исходного интервала 172–177; цены комплектов с 5-ступенчатой КПП.'],
    ['f20c', 'F20C', 250, 148, [7995, 7995], 'offer',
      'https://jdmenginedirect.com/products/jdm-2000-2003-honda-s2000-motor-6-speed-f20c-2-0l-4-cyl-engine',
      'Атмосферный мотор S2000. 250 PS и 148 кг по твоей таблице; масса относится к сухому блоку с внутренними деталями. Ценовой ориентир — предложение мотора с 6-ступенчатой КПП.'],
    ['1g-fe', '1G-FE', 155, 175, [1613, 1613], 'offer',
      'https://japexpressja.com/product/1g-fe-2-0l-complete-engine-for-toyota-altezza-gxe10-crown-lexus-is200-mark-ii-gx100/',
      'Подержанный 1G-FE для Altezza и IS200; мощность и масса по предоставленным характеристикам.'],
    ['2jz-ge', '2JZ-GE', 217, 215, [2100, 2100], 'offer',
      'https://jdmofsandiego.com/product/1998-2005-jdm-2jz-ge-vvti-3-0l-lexus-gs300-is300-sc300-engine-2jz/',
      'Подержанный 2JZ-GE VVT-i с навесным; ориентир предложения для IS300.'],
    ['k20a', 'K20A', 225, 143, [2900, 2900], 'offer',
      'https://ajgonzalezjdm.com/product/k20a-type-r-engine-transmission/',
      'Комплект K20A Type R с КПП; продавец указывает FD2/EP3, точную модификацию следует уточнить.'],
    ['bp-ve', 'BP-VE', 160, 130, [1895.25, 1895.25], 'offer',
      'https://shop.foreignengines.com/jdm-mazda-mx-5-miata-bp-ve-1-8l-vvt-engine-2001-2005/',
      'Подержанный BP-VE 1,8 VVT для Miata 2001–2005; ориентир предложения.'],
    ['b6-ze', 'B6-ZE', 116, 120, [2199, 2199], 'offer',
      'https://jdmalliancela.com/products/jdm-90-97-mazda-miata-b6ze-1-6l-dohc-engine-5-speed-manual-transmission',
      'B6-ZE для Miata NA с 5-ступенчатой КПП и ECU; ориентир предложения.'],
    ['l24', 'L24', 150, 165, [3000, 3000], 'offer',
      'https://www.californiadatsun.com/engine/long-block-short-block-engines/',
      'Восстановленный L24 long block с головкой E88; без дополнительных опций.'],
    ['vq35de', 'VQ35DE', 280, 195, [1550, 1550], 'offer',
      'https://jdmflorida.com/product/jdm-2003-2005-nissan-350z-35l-v6-engine-only-vq35deeng',
      'Штатный VQ35DE 350Z; ориентир предложения двигателя без КПП. Свап недоступен.'],
    ['4ageu', '4A-GEU', 150, 123, [0, 0], 'stock-only', null,
      'Мотор AE86 Akina Spec: 150 PS и 123 кг. Доступен только в штатной машине, без свапа.'],
    ['s14b25','S14B25',238,152,[0,0],'stock-only',null,'Штатный 2.5L I-4 M3 Sport Evolution; параметры пользователя, свап отключён.'],
    ['s50b32','S50B32',321,204,[0,0],'stock-only',null,'Европейский 3.2L I-6 с Double-VANOS; параметры пользователя, свап отключён.'],
    ['s54b32','S54B32',343,212,[0,0],'stock-only',null,'Штатный 3.2L I-6 M3 E46; параметры пользователя, свап отключён.'],
    ['modular-46-3v', '4.6L Modular 3V V8', 300, 205, [0, 0], 'stock-only', null, 'Штатный V8 Mustang GT; масса и мощность по данным пользователя. Свап отключён.'],
    ['type-930-60', 'Type 930/60', 300, 225, [0, 0], 'stock-only', null,
      '3,3-литровый оппозитный турбомотор с воздушным охлаждением. Параметры Blackbird по данным пользователя; свап недоступен.'],
    ['m102-992', 'M102.992', 235, 168, [0, 0], 'stock-only', null,
      'Штатный двигатель Mercedes 190 E Evolution II; масса по пользовательским данным.'],
    ['trd-4age', 'TRD 4A-GE Group A', 240, 100, [0, 0], 'fixed', null,
      'Гоночная версия для AE86 Project D Spec. 240 PS и 100 кг. Доступна для установки в другие машины.']
  ];
  const engines = engineRows.map(([id, name, powerHp, weightKg, referenceUsd, priceBasis, sourceUrl, description]) => ({
    id, name, powerHp, weightKg, referenceUsd, priceBasis, sourceUrl, description,
    gamePrice: (id === 'trd-4age' ? 12000 : round50((referenceUsd[0] + referenceUsd[1]) / 2 * discount)), swapAllowed: !id.startsWith('vw-') && !['cepa','s14b25','s50b32','s54b32','modular-46-3v','182-b6','ar67203','ar16102','835a8','4ageu','vq35de','m102-992','type-930-60','f5a-turbo','5a-f','4k-u'].includes(id), offerDate: ['1jz-gte','3sge','4age','1g-fe','2jz-ge','k20a','bp-ve','b6-ze','l24','vq35de'].includes(id) ? '2026-10-30' : ['f20c','4ageu','trd-4age'].includes(id) ? '2026-10-28' : offerDate
  }));
  // Игровые параметры и палитры из техпаспорта «Тольяттинский цех».
  const vazRows = [
    ['2101','Копейка',1970,'2101',64,955,'FR',20,142,1800,'165/Коррида/C92A1D|127/Вишня/6E1820|209/Охра золотистая/C89228|205/Палевый/DFD5B8|423/Голубой/5E94B8|445/Морская волна/1E4D58'],
    ['2103','Тройка',1972,'2103',77,1030,'FR',16,152,2400,'118/Ярко-красный/B81D18|410/Васильковый/234B82|209/Охра золотистая/C89228|325/Зелёный/1F422B|235/Светло-бежевый/E2D7BD|424/Дипломат/1C2A44'],
    ['2106','Шестёрка',1976,'2106',80,1035,'FR',15.5,154,2700,'215/Сафари/DDD2B4|110/Рубин/8C161E|201/Белая ночь/EEF0EC|447/Синяя полночь/1B283C|315/Липа зелёная/6B8C42|377/Мурена/1B4B52'],
    ['2121','Нива',1977,'2121',80,1150,'AWD',19,132,3400,'209/Охра золотистая/C89228|165/Коррида/C92A1D|307/Зелёный сад/2B4F32|235/Бежевый/DDD1B5|419/Светло-голубой/75A2C4|127/Вишнёвый/6E1820'],
    ['2105','Пятёрка',1980,'2105',64,995,'FR',18,145,2100,'165/Коррида/C92A1D|425/Адриатика/3A6E8C|235/Бежевый/DDD1B5|315/Липа зелёная/6B8C42|202/Белый/F2F3EE|180/Гранатовый/5E151E'],
    ['2107','Семёрка',1982,'2103-ozon',75,1030,'FR',15,150,2900,'107/Баклажан/3B1932|377/Мурена/1B4B52|110/Рубин/8C161E|420/Балтика/1E3E59|140/Яшма/6B1B29|202/Белый/F2F3EE'],
    ['2108','Восьмёрка',1984,'21083',70,900,'FF',14,156,3200,'182/Кармен/B81A22|626/Мокрый асфальт/4A4E52|464/Валентина/483E6B|215/Сафари/DDD2B4|481/Голубой/6495B8|202/Белый/F2F3EE'],
    ['2109','Девятка',1987,'21083',72,945,'FF',13.5,156,3600,'127/Вишня/75161E|626/Мокрый асфальт/4A4E52|464/Валентина/483E6B|371/Амулет/234B3C|276/Приз/C5B99E|690/Снежная королева/C8CCD0'],
    ['2110','Десятка',1995,'2112',92,1040,'FF',12,185,4800,'387/Папирус/9FA392|690/Снежная королева/C8CCD0|371/Амулет/234B3C|408/Чароит/3A3D52|280/Мираж/B8C2BA|606/Млечный путь/262930'],
    ['2114','Четырка',2001,'2111',78,985,'FF',13,160,4200,'630/Кварц/6E7378|690/Снежная королева/C8CCD0|606/Млечный путь/262930|360/Сочи/3A5458|391/Робин Гуд/1E3B2B|192/Портвейн/5E1924'],
    ['2113','Тришка 16V',2004,'21124',90,965,'FF',11.5,185,5200,'606/Млечный путь/262930|240/Белое облако/F4F5F2|630/Кварц/6E7378|104/Калина/A81B24|665/Космос/17181B|690/Снежная королева/C8CCD0']
  ];
  const vazModels = Object.fromEntries(vazRows.map(([index,nick,year,motor,power,mass,drive,seconds,top,price,colors]) => {
    const palette=Object.fromEntries(colors.split('|').map(entry=>{const [code,name,hex]=entry.split('/');return [code,[name,'#'+hex]];}));
    return ['vaz-'+index,{index,nick,year,paintCodes:colors.split('|').map(entry=>entry.split('/')[0]),motor:'vaz-'+motor,power,mass,drive,seconds,top,price,palette,paint:colors.split('/')[0]}];
  }));
  const vazEngines = [
    ['2101','1,2 л · 8V · Вебер',64,112,89,6200],
    ['2103','1,5 л · 8V · Вебер',77,118,106,6200],
    ['2106','1,6 л · 8V · Озон',80,121,116,6200],
    ['2121','1,6 л · 8V · Озон',80,122,116,6000],
    ['2105','1,3 л · 8V · ременной ГРМ',64,114,94,6200],
    ['2103-ozon','1,5 л · 8V · Озон',75,120,116,6200],
    ['21083','1,5 л · 8V · Солекс',70,104,106,6200],
    ['2112','1,5 л · 16V DOHC · впрыск',92,118,130,6500],
    ['2111','1,5 л · 8V SOHC · впрыск',78,106,116,6200],
    ['21124','1,6 л · 16V DOHC · Супер-Авто',90,120,131,6500],
    ['21126','1,6 л · 16V DOHC · валы и ресивер',135,118,155,7200,3500,['FF']],
    ['415','1,3 л · двухсекционный ротор Ванкеля',140,98,186,7000,6800,['FR','FF']],
    ['21124-t','1,6 л · 16V DOHC · турбина TD04L',240,132,310,7500,9500,['FF']]
  ].map(([index,description,powerHp,weightKg,torque,redline,gamePrice,layouts])=>({
    id:'vaz-'+index,name:'ВАЗ-'+({'2103-ozon':'2103 (Озон)','415':'415 РПД','21124-t':'21124-Т'}[index]||index),
    description,powerHp,weightKg,torque,redline,gamePrice:gamePrice||0,priceBasis:layouts?'fixed':'stock-only',referenceUsd:[0,0],
    swapAllowed:!!layouts,layouts
  }));
  engines.push(...vazEngines);
  const engineById = Object.fromEntries(engines.map(engine => [engine.id, engine]));

  // Columns: id, full supplied name, brand, layout, stock engine, PS, kg, sprite.
  // Input power/weight values intentionally take precedence over outside sources.
  const vwPaints = Object.freeze({
    LY3D: ['Tornado Red', '#C8102E'],
    LB5R: ['Deep Blue Pearl', '#1B365D'],
    L94E: ['Oak Green Metallic', '#2D4030'],
    LY1C: ['Ginster Yellow', '#F2C71B'],
    LA7W: ['Reflex Silver', '#BFC3C6'],
    LC9Z: ['Black Magic Pearl', '#1C1D21']
  });
  const toyotaPaints = {
    jzz30: {
      '051': ['Diamond White Pearl', '#ECEAE2'],
      '6N9': ['Dark Green Mica', '#1C352D'],
      '3L2': ['Renaissance Red', '#C11B24'],
      '6M2': ['Royal Jade Pearl', '#2E4B46'],
      '3K3': ['Garnet Pearl', '#5E1D28'],
      '6M3': ['Silver Spruce Metallic', '#939D9B']
    },
    jzx90: {
      '040': ['Super White II', '#F2F3EE'],
      '6N9': ['Dark Green Mica', '#1C352D'],
      '8K0': ['Dark Blue Mica', '#1B2942'],
      '3K4': ['Crimson Red Pearl', '#6B1923'],
      '181': ['Warm Grey Pearl', '#828588'],
      '202': ['Black Onyx', '#18191C']
    },
    jzx81: {
      '046': ['Crystal White', '#EFECE6'],
      '742': ['Dark Turquoise Mica', '#1B4247'],
      '3H4': ['Medium Red Pearl', '#7A1C24'],
      '179': ['Blue Grey Metallic', '#646E78'],
      '567': ['Champagne Gold Metallic', '#C5B79C'],
      '205': ['Astor Black Metallic', '#1E2022']
    },
    altezza: {
      '576': ['Super Bright Yellow', '#F2C418'],
      '8M6': ['Spectra Blue Mica', '#1E407A'],
      '3P0': ['Super Red V', '#C81A22'],
      '040': ['Super White II', '#F2F3EE'],
      '1C0': ['Millennium Silver Metallic', '#C2C6CA'],
      '202': ['Black Onyx', '#18191C']
    },
    ae85: {
      '3E5': ['Super Red II', '#C41E24'],
      '041': ['White', '#F0EFEA'],
      '147': ['Silver Metallic', '#B8BDC2'],
      '547': ['Citrus Yellow', '#DFB830'],
      '8B4': ['Dark Blue Metallic', '#1E3654'],
      '202': ['Black', '#1A1B1E']
    },
    mrs: {
      '3P0': ['Super Red V', '#C81A22'],
      '576': ['Super Bright Yellow', '#F2C418'],
      '8M6': ['Spectra Blue Mica', '#1E407A'],
      '6R4': ['Electric Green Mica', '#28523A'],
      '040': ['Super White II', '#F2F3EE'],
      '1D0': ['Liquid Silver Metallic', '#BFC4C8']
    },
    mr2: {
      '3E5': ['Super Red II', '#C41E24'],
      '746': ['Turquoise Pearl', '#1B6B6E'],
      '576': ['Super Bright Yellow', '#F2C418'],
      '8B6': ['Tropical Blue Metallic', '#1F4578'],
      '040': ['Super White II', '#F2F3EE'],
      '202': ['Black', '#18191C']
    },
    ae86: {
      '3E5': ['Super Red II', '#C41E24'],
      '041': ['White', '#F2F1EC'],
      '138': ['Silver Metallic', '#B5BAC0'],
      '557': ['Flash Yellow', '#E8BE28'],
      '8B4': ['Night Blue Metallic', '#1D324D'],
      '202': ['Black', '#191A1D']
    },
    supra: {
      '3L2': ['Renaissance Red', '#C11B24'],
      '8L5': ['Royal Sapphire Pearl', '#1E325C'],
      '6P3': ['Deep Jewel Green Pearl', '#1B382C'],
      '040': ['Super White II', '#F2F3EE'],
      '199': ['Alpine Silver Metallic', '#BFC4C8'],
      '202': ['Black Onyx', '#18191C']
    },
    ae91: {
      white: ['Белый', '#F0EFEA'],
      silver: ['Серебро', '#B8BDC2'],
      black: ['Чёрный', '#1A1B1E'],
      red: ['Красный', '#C41E24'],
      'dark-blue': ['Тёмно-синий', '#1E3654'],
      graphite: ['Серый графит', '#5F646B']
    },
    kp61: {
      white: ['Белый', '#F0EFEA'],
      red: ['Красный', '#C8281E'],
      yellow: ['Жёлтый', '#E3B51F'],
      'light-blue-metallic': ['Голубой металлик', '#6F9BC4'],
      silver: ['Серебро', '#B8BDC2'],
      black: ['Чёрный', '#1A1B1E']
    },
    'alto-works-cc72v': {
      white: ['Белый', '#F2F2EE'],
      red: ['Красный', '#CC1F2D'],
      black: ['Чёрный', '#17181B'],
      silver: ['Серебро', '#BCC1C6'],
      blue: ['Синий', '#1F4E9A'],
      burgundy: ['Бордовый', '#6E1F2B']
    }
  };
  const vwModels = {
    'vw-mk2-gti': {name:'Golf GTI 16V',generation:'Mk2',year:1989,engine:'vw-kr',power:139,mass:960,drive:'FF',torque:168,redline:7200,seconds:7.9,top:208,paint:'LY3D',price:13700},
    'vw-rallye': {name:'Golf Rallye G60',generation:'Mk2',year:1989,engine:'vw-1h',power:160,mass:1195,drive:'AWD',torque:225,redline:6500,seconds:8.6,top:216,paint:'LC9Z',price:23800},
    'vw-corrado': {name:'Corrado VR6',generation:'53i',year:1992,engine:'vw-abv',power:190,mass:1210,drive:'FF',torque:245,redline:6500,seconds:6.9,top:235,paint:'LB5R',price:24500},
    'vw-r32': {name:'Golf R32',generation:'Mk4',year:2002,engine:'vw-bfh',power:241,mass:1477,drive:'AWD',torque:320,redline:6800,seconds:6.4,top:247,paint:'LB5R',price:32600},
    'vw-mk5-gti': {name:'Golf GTI',generation:'Mk5',year:2005,engine:'vw-axx',power:200,mass:1336,drive:'FF',torque:280,redline:6800,seconds:7.2,top:235,paint:'LA7W',price:24200}
  };
  const audiPaints = Object.freeze({
    LZ3M:['Misano Red Pearl','#B81820'],
    LY5Q:['Sepang Blue Pearl','#183868'],
    LY1C:['Imola Yellow','#F2C21A'],
    LY7F:['Suzuka Grey Metallic','#E2E4E6'],
    LZ7S:['Daytona Grey Pearl','#4B4E53'],
    LZ9Z:['Panther Black Crystal','#19181B']
  });
  const getCarPaints = id => id==='ttrs-8j'?audiPaints:Object.hasOwn(vwModels,id)?vwPaints:vazModels[id]?.palette||toyotaPaints[id];
  const hasCarPaint = (id,paint) => typeof paint==='string' && Object.hasOwn(getCarPaints(id)??{},paint);
  const starterPaintCars = new Set(['ae91', 'kp61', 'alto-works-cc72v']);
  const paintSprite = (id, paint, race = false) => `assets/cars/${id}-${paint}${race && starterPaintCars.has(id)?'-race':''}.png`;
  const toyotaBaseSprites = new Set(['altezza', 'ae85', 'mrs', 'mr2', 'ae86', 'supra']);
  const vwPhoto = (id, paint, view = 0) => `assets/vw/${id}/${paint}-${view}.webp`;
  const getCarSprite = (car, paint, race = false) => {
    if (hasCarPaint(car.id,paint)) return paintSprite(car.id,paint,race);
    if (starterPaintCars.has(car.id)) return race ? car.raceSprite || car.sprite : `assets/cars/${car.id}-base.png`;
    if (!race && toyotaBaseSprites.has(car.id)) return `assets/cars/${car.id}-base.png`;
    return race || Object.hasOwn(toyotaPaints,car.id) ? car.raceSprite || car.sprite : car.sprite;
  };
  const carRows = [
    ...Object.entries(vazModels).map(([id,m])=>[id,`ВАЗ-${m.index} «${m.nick}»`,'ВАЗ',m.drive,m.motor,m.power,m.mass,paintSprite(id,m.paint)]),
    ['ttrs-8j','Audi TT RS Coupé (8J, 2009)','Audi','AWD','cepa',340,1450,'assets/cars/ttrs-8j-LZ3M.png'],
    ...Object.entries(vwModels).map(([id, model]) => [id,`Volkswagen ${model.name} (${model.generation})`,'Volkswagen',model.drive,model.engine,model.power,model.mass,paintSprite(id,model.paint)]),
    ['m3-e30','BMW M3 Sport Evolution (E30)','BMW','FR','s14b25',238,1200,'assets/bmw/m3-e30-sprite.jpg'],
    ['m3-e36','BMW M3 3.2 Euro (E36)','BMW','FR','s50b32',321,1440,'assets/bmw/m3-e36-sprite.jpg'],
    ['m3-e46','BMW M3 Coupé (E46)','BMW','FR','s54b32',343,1495,'assets/bmw/m3-e46-sprite.jpg'],
    ['mustang-gt','Ford Mustang GT (2005 S197)','Ford','FR','modular-46-3v',300,1570,'assets/mustang/mustang-gt-sprite.jpg'],
    ['fiat-coupe','Fiat Coupé 20V Turbo','Fiat','FF','182-b6',220,1310,'assets/italy/fiat-coupe-sprite.jpg'],
    ['alfa-155','Alfa Romeo 155 Q4','Alfa Romeo','AWD','ar67203',190,1390,'assets/italy/alfa-155-sprite.jpg'],
    ['alfa-gtv','Alfa Romeo GTV 3.0 V6 24V','Alfa Romeo','FF','ar16102',220,1410,'assets/italy/alfa-gtv-sprite.jpg'],
    ['delta-evo2','Lancia Delta HF Integrale Evoluzione II','Lancia','AWD','835a8',215,1340,'assets/italy/delta-evo2-sprite.jpg'],
    ['930-blackbird', 'Porsche 911 Turbo 3.3 (Typ 930) [Blackbird Spec]', 'Porsche', 'RR', 'type-930-60', 300, 1300, 'for promt/blackbird/blackbird-sprite.jpg'],
    ['w201-evo2', 'Mercedes-Benz 190 E 2.5-16 Evolution II (W201)', 'Mercedes-Benz', 'FR', 'm102-992', 235, 1340, 'for promt/major update 4.0/Mercedes-Benz 190E 2.5-16 Evolution II (W201)/w201-evo2-sprite.jpg'],
    ['na6ce', 'Mazda Roadster (NA6CE)', 'Mazda', 'FR', 'b6-ze', 116, 960, 'assets/source/na6ce-cutout.png'],
    ['jzz30', 'Toyota Soarer 2.5 GT-T (JZZ30)', 'Toyota', 'FR', '1jz-gte', 180, 1560, 'Toyota Soarer 2.5 GT-T (JZZ30)/jzz30-sprite.jpg'],
    ['jzx90', 'Toyota Mark II Tourer V (JZX90)', 'Toyota', 'FR', '1jz-gte', 180, 1450, 'Toyota Mark II Tourer V (JZX90)/jzx90-sprite.jpg'],
    ['jzx81', 'Toyota Chaser GT Twin Turbo (JZX81)', 'Toyota', 'FR', '1jz-gte', 180, 1470, 'Toyota Chaser GT Twin Turbo (JZX81)/jzx81-sprite.jpg'],
    ['is200', 'Lexus IS200 (GXE10)', 'Lexus', 'FR', '1g-fe', 155, 1360, 'is200-sprite.jpg'],
    ['is300', 'Lexus IS300 (JCE10)', 'Lexus', 'FR', '2jz-ge', 217, 1480, 'is300-sprite.jpg'],
    ['fd2', 'Honda Civic Type R (FD2)', 'Honda', 'FF', 'k20a', 225, 1260, 'honda civic (fd2)/sprite.jpg'],
    ['nb8c', 'Mazda Roadster RS (NB8C)', 'Mazda', 'FR', 'bp-ve', 160, 1040, 'Mazda Roadster RS (NB8C)/nb8c-sprite.jpg'],
    ['s30', 'Nissan Fairlady Z (S30)', 'Nissan', 'FR', 'l24', 150, 1050, 'Nissan Fairlady Z (S30)/s30-sprite.jpg'],
    ['z33', 'Nissan Fairlady Z Version S (Z33)', 'Nissan', 'FR', 'vq35de', 280, 1440, 'Nissan Fairlady Z Version S (Z33)/sprite.jpg'],
    ['ae86-akina', 'Toyota Sprinter Trueno GT-APEX (AE86) [Akina Spec]', 'Toyota', 'FR', '4ageu', 150, 925, 'ae86-akina-sprite.jpg'],
    ['ae86-project-d', 'Toyota Sprinter Trueno GT-APEX (AE86) [Project D Spec]', 'Toyota', 'FR', 'trd-4age', 240, 890, 'ae86-project-d-sprite.jpg'],
    ['s2000', 'Honda S2000 (AP1)', 'Honda', 'FR', 'f20c', 250, 1240, 's2000-sprite.jpg'],
    ['ae85', 'Toyota Corolla Levin SR (AE85)', 'Toyota', 'FR', '3au', 80, 900,
      'ae85-sprite-original.jpg'],
    ['alto-works-cc72v', 'Suzuki Alto Works RS-X (CA72V)', 'Suzuki', 'FF', 'f5a-turbo', 64, 610,
      'assets/source/starter-cars/alto-works-cc72v.jpg'],
    ['ae91', 'Toyota Corolla Levin (AE91)', 'Toyota', 'FF', '5a-f', 85, 940,
      'assets/source/starter-cars/ae91.jpg'],
    ['kp61', 'Toyota Starlet (KP61)', 'Toyota', 'FR', '4k-u', 72, 730,
      'assets/source/starter-cars/kp61.jpg'],
    ['ae86', 'Toyota Sprinter Trueno GT-APEX (AE86)', 'Toyota', 'FR', '4age', 130, 960,
      'ae86-sprite.jpg'],
    ['s13', "Nissan Silvia K's (S13)", 'Nissan', 'FR', 'ca18det', 175, 1120,
      's13-sprite-original.jpg'],
    ['s14', "Nissan Silvia K's Aero (S14)", 'Nissan', 'FR', 'sr20det', 220, 1250,
      's14-sprite-original.jpg'],
    ['s15', 'Nissan Silvia Spec-R (S15)', 'Nissan', 'FR', 'sr20det', 250, 1240,
      's15-sprite-original.jpg'],
    ['180sx', 'Nissan 180SX (RPS13)', 'Nissan', 'FR', 'sr20det', 205, 1190,
      '180sx-sprite-original.jpg'],
    ['sileighty', 'Nissan SilEighty (RPS13)', 'Nissan', 'FR', 'sr20det', 205, 1190,
      'sileighty-sprite-original.jpg'],
    ['er34', 'Nissan Skyline 25GT Turbo (ER34)', 'Nissan', 'FR', 'rb25det', 225, 1410,
      'er34-sprite-original.jpg'],
    ['bnr32', 'Nissan Skyline GT-R (BNR32)', 'Nissan', 'AWD', 'rb26dett', 280, 1480,
      'bnr32-sprite.jpg'],
    ['bnr32-vspec', 'Nissan Skyline GT-R V-Spec II (BNR32)', 'Nissan', 'AWD', 'rb26dett', 290, 1500,
      'bnr32-vspec-sprite.jpg'],
    ['bnr34', 'Nissan Skyline GT-R V-Spec II Nür (BNR34)', 'Nissan', 'AWD', 'rb26dett', 280, 1560,
      'bnr34-sprite.jpg'],
    ['mr2', 'Toyota MR2 (SW20)', 'Toyota', 'MR', '3sge', 175, 1190,
      'mr2-sprite.jpg'],
    ['supra', 'Toyota Supra RZ (JZA80)', 'Toyota', 'FR', '2jzgte', 280, 1510,
      'supra-sprite-original.jpg'],
    ['mrs', 'Toyota MR-S S-Edition (ZZW30)', 'Toyota', 'MR', '1zzfe', 140, 970,
      'mrs-sprite-original.jpg'],
    ['altezza', 'Toyota Altezza (SXE10)', 'Toyota', 'FR', '3sge-beams', 209, 1340,
      'altezza-sprite-original.jpg'],
    ['ek9', 'Honda Civic Type R (EK9)', 'Honda', 'FF', 'b16b', 185, 1070,
      'ek9-sprite.jpg'],
    ['eg6', 'Honda Civic SiR-II (EG6)', 'Honda', 'FF', 'b16b', 185, 1050,
      'eg6-sprite.jpg'],
    ['dc2', 'Honda Integra Type R (DC2)', 'Honda', 'FF', 'b18c', 200, 1100,
      'dc2-sprite.jpg'],
    ['nsx', 'Honda NSX (NA1)', 'Honda', 'MR', 'c30a', 274, 1350,
      'nsx-sprite.jpg'],
    ['evo3', 'Mitsubishi Lancer Evolution III GSR (CE9A)', 'Mitsubishi', 'AWD', '4g63t', 275, 1260,
      'evo3-sprite.jpg'],
    ['evo4', 'Mitsubishi Lancer Evolution IV RS (CN9A)', 'Mitsubishi', 'AWD', '4g63t', 275, 1260,
      'evo4-sprite.jpg'],
    ['evo5', 'Mitsubishi Lancer Evolution V RS (CP9A)', 'Mitsubishi', 'AWD', '4g63t', 275, 1260,
      'evo5-sprite.jpg'],
    ['evo6', 'Mitsubishi Lancer Evolution VI GSR Tommi Mäkinen Edition (CP9A)', 'Mitsubishi', 'AWD', '4g63t', 275, 1360,
      'evo6-sprite.jpg'],
    ['evo7', 'Mitsubishi Lancer Evolution VII GSR (CT9A)', 'Mitsubishi', 'AWD', '4g63t', 275, 1400,
      'evo7-sprite.jpg'],
    ['gc8', 'Subaru Impreza WRX STi Coupe Type R Version V (GC8F)', 'Subaru', 'AWD', 'ej207', 280, 1260,
      'gc8-sprite.jpg'],
    ['fd3s', 'Mazda RX-7 Type R (FD3S)', 'Mazda', 'FR', '13b-rew', 230, 1280,
      'fd3s-sprite.jpg']
  ];
  const colors = { 'ВАЗ':'#b54635', Audi:'#b81820', Volkswagen:'#aec4da', BMW:'#58a5d9', Ford:'#ba4534', Fiat:'#e5bc48', 'Alfa Romeo':'#c34b47', Lancia:'#83ae9e', Porsche:'#c9cbd0', 'Mercedes-Benz':'#c1c9d2', Lexus:'#b4c9dd', Toyota: '#d7ff63', Nissan: '#79edd7', Honda: '#ff839d', Mitsubishi: '#a6a0ff', Subaru: '#7da9ff', Mazda: '#ffb26c' };
  // Source nose directions were inspected in all supplied JPEGs by the renderer pass.
  const leftFacingSprites = new Set(['m3-e30','m3-e36','m3-e46','mustang-gt','alfa-155','alfa-gtv','930-blackbird','w201-evo2','na6ce','jzz30','jzx90','jzx81','is200','is300','altezza','ek9', 'dc2', '180sx', 's14', 's13', 's15', 'sileighty', 'er34', 'ae85', 'mrs', 'supra', 'fd3s', 'evo3', 'evo6', 's2000', 'ae86-akina']);
  const updateSprites = {
    '180sx':'180sx-sprite.jpg',
    sileighty:'sileighty-sprite.jpg',
    s13:"s13-sprite.jpg",
    s14:"s14-sprite.jpg",
    s15:'s15-sprite.jpg',
    er34:'er34-sprite.jpg',
    ae85:'ae85-sprite.jpg',
    mrs:'mrs-sprite.jpg'
  };
  const downFacingSprites = new Set(['eg6', 'nsx', 'gc8']);
  const revisedSprites = new Set(['altezza','ae86', 'bnr32', 'bnr32-vspec', 'bnr34', 'mr2']);
  function buildStats(powerHp, weightKg, drivetrain, levels) {
    const hpPerTonne = powerHp / weightKg * 1000;
    const layout = { FR: 0, FF: 5, MR: 8, RR: 2, AWD: 4 }[drivetrain] || 0;
    return {
      speed: Math.round(clamp(36 + hpPerTonne * 0.23 + levels.gearbox * 2.2, 25, 100)),
      handling: Math.round(clamp(72 + (1200 - weightKg) * 0.018 + layout + levels.tires * 2.5 + levels.suspension * 3.5 + levels.differential * 0.8, 30, 100)),
      boost: Math.round(clamp(48 + hpPerTonne * 0.16 + levels.nitro * 5, 30, 100))
    };
  }
  const stockLevels = { gearbox: 0, tires: 0, suspension: 0, differential: 0, nitro: 0 };
  const starterCarIds = new Set(['alto-works-cc72v','ae91','kp61']);
  const cars = carRows.map(([id, name, brand, drivetrain, stockEngineId, stockPowerHp, weightKg, sprite]) => {
    const starterCar = starterCarIds.has(id);
    const powerToWeight = stockPowerHp / weightKg;
    const vaz=vazModels[id];
    if(vaz)return {id,name,brand,drivetrain,stockEngineId,stockEngineLabel:engineById[stockEngineId].name,stockPowerHp,weightKg,
      sprite,raceSprite:sprite,spriteAngle:0,paint:vaz.paint,price:vaz.price,powerToWeight,hpPerTonne:powerToWeight*1000,
      shopExclusive:true,tuningLocked:false,swapLocked:false,team:'Тольяттинский цех',showcaseId:'tlt-showcase',
      tag:`${drivetrain} / ${stockPowerHp} PS`,color:colors[brand],stats:buildStats(stockPowerHp,weightKg,drivetrain,stockLevels),
      description:`${vaz.year} · ${stockPowerHp} PS · ${weightKg} кг. Тюнинг и совместимые свапы доступны в гараже.`};
    const stockEngineLabel = id === 'altezza' ? '3S-GE' : engineById[stockEngineId].name.replace(' 16V', '');
    const edition = id === 'ae86-akina' ? 'Akina Spec' : id === 'ae86-project-d' ? 'Project D Spec' : '';
    const legend = ['fd2','nb8c','s30','z33'].includes(id);
    const brother=['is200','is300'].includes(id);
    const roadster=id==='na6ce';
    const pityOnly=['jzz30','jzx90','jzx81'].includes(id);
    const italian=['fiat-coupe','alfa-155','alfa-gtv','delta-evo2'].includes(id);
    const bmw=['m3-e30','m3-e36','m3-e46'].includes(id);
    const vw=vwModels[id],audi=id==='ttrs-8j';
    const mustang=id==='mustang-gt';
    const mercedes=id==='w201-evo2',blackbird=id==='930-blackbird';
    const exclusive = audi || id === 's2000' || !!edition || legend || brother || pityOnly || roadster || mercedes || blackbird || italian || mustang || bmw || !!vw;
    return {
      id, name, brand, drivetrain, stockEngineId, stockEngineLabel, stockPowerHp, weightKg,
      sprite: starterCar ? sprite : audi||vw||bmw||mustang||italian||mercedes||blackbird?sprite:updateSprites[id]?'for promt/major update 4.0/машины реворк/'+updateSprites[id]:roadster?sprite:pityOnly?'for promt/гарант/'+sprite:id==='altezza'?'for promt/«Заокеанские братья»/altezza-sprite.jpg':brother?'for promt/«Заокеанские братья»/'+sprite:legend ? 'for promt/легенды интернета/' + sprite : edition ? 'for promt/призрак акины/' + sprite : id === 's2000' ? 'for promt/S2000/' + sprite : spriteRoot + sprite,
      raceSprite: starterCar ? `assets/cars/${id}.png` : audi||vw ? sprite : `assets/cars/${id}${updateSprites[id] ? '-v4' : revisedSprites.has(id) ? '-v2' : ''}.png`,
      spriteAngle: starterCar||audi||vw ? 0 : leftFacingSprites.has(id) ? Math.PI : downFacingSprites.has(id) ? Math.PI / 2 : -Math.PI / 2,
      ...(audi ? {paint:'LZ3M'} : vw ? {paint:vw.paint} : {}),
      powerToWeight, hpPerTonne: powerToWeight * 1000,
      price: starterCar?0:audi?44000:vw?vw.price:bmw?({'m3-e30':46000,'m3-e36':39000,'m3-e46':49000})[id]:mustang?32000:italian?({'fiat-coupe':24000,'alfa-155':26000,'alfa-gtv':28000,'delta-evo2':42000})[id]:blackbird?62000:mercedes?48000:roadster?12000:brother?({is200:23000,is300:27000})[id]:legend ? ({fd2:31000,nb8c:15000,s30:39000,z33:29000})[id] : id === 's2000' ? 43000 : id === 'ae86-akina' ? 23000 : id === 'ae86-project-d' ? 54000 : Math.round((6000 * Math.pow(powerToWeight / (80 / 900), 2)) / 100) * 100,
      shopExclusive: exclusive, pityOnly, swapLocked: audi||!!vw||bmw||mustang||italian||mercedes||blackbird, tuningLocked: !audi && !vw && !bmw && !italian && exclusive && !pityOnly && !brother && !roadster && !mercedes && !blackbird && (!legend || id === 'z33'), edition, team: audi?'Городской спорткласс':vw?'Народный калибр':bmw?'BMW Motorsport':mustang?'American Pony':italian?'Salone Italiano':blackbird?'Blackbird Spec':mercedes?'HOMOLOGATION 502':roadster?'Always the Answer':pityOnly?'Гарант':brother?'USDM Brothers':legend ? 'Legends of the Internet' : id === 's2000' ? 'Purple Shadow' : '', showcaseId: audi?'audi-showcase':vw?'vw-showcase':bmw?'bmw-showcase':mustang?'mustang-showcase':italian?'italy-showcase':blackbird?'blackbird-showcase':mercedes?'mercedes-showcase':roadster?'roadster-showcase':pityOnly?'pity-showcase':brother?'brothers-showcase':legend ? 'legends-showcase' : edition ? 'takumi-showcase' : 's2000-showcase',
      tag: `${drivetrain} / ${stockPowerHp} PS`, color: colors[brand],
      stats: buildStats(stockPowerHp, weightKg, drivetrain, stockLevels),
      description: `${stockEngineLabel} · ${stockPowerHp} PS · ${weightKg} кг · ${drivetrain}. ${audi||vw||bmw||italian||mercedes||blackbird?'Тюнинг доступен, замена мотора отключена.':exclusive && !pityOnly && !brother && !roadster && (!legend || id === 'z33') ? 'Эксклюзив магазина. Фиксированная сборка без тюнинга и замены мотора.' : 'Данные твоего каталога; доступные моторы и детали можно устанавливать в гараже.'}`
    };
  }).sort((a, b) => a.powerToWeight - b.powerToWeight);
  const carById = Object.fromEntries(cars.map(car => [car.id, car]));

  const upgrades = [
    { id: 'turbo', name: 'Турбокомплект', basePrice: 1600, maxLevel: 3, description: '+12% штатной мощности за уровень. Доступен для каждого двигателя.' },
    { id: 'intake', name: 'Впуск', basePrice: 300, maxLevel: 3, description: '+3% штатной мощности за уровень: фильтр, тракт и подача воздуха.' },
    { id: 'exhaust', name: 'Выпуск', basePrice: 450, maxLevel: 3, description: '+4% штатной мощности за уровень за счёт свободного выпуска.' },
    { id: 'ecu', name: 'Настройка ECU', basePrice: 650, maxLevel: 3, description: '+5% штатной мощности за уровень через настройку управления мотором.' },
    { id: 'tires', name: 'Полуслики', basePrice: 600, maxLevel: 3, description: '+11% сцепления и +4,5% точности руления за уровень.' },
    { id: 'suspension', name: 'Подвеска', basePrice: 750, maxLevel: 3, description: '+6% управляемости и +3,5% сцепления за уровень.' },
    { id: 'brakes', name: 'Тормоза', basePrice: 500, maxLevel: 3, description: '+12% тормозного усилия за уровень для позднего торможения.' },
    { id: 'weight', name: 'Облегчение', basePrice: 900, maxLevel: 3, description: '−4% массы собранной машины за уровень. Меньше инерция, выше мощность на тонну.' },
    { id: 'gearbox', name: 'Коробка передач', basePrice: 800, maxLevel: 3, description: '+7% к передаточной эффективности и +3,5% отклику разгона за уровень.' },
    { id: 'differential', name: 'Дифференциал LSD', basePrice: 700, maxLevel: 3, description: '+6% эффективности дифференциала за уровень: стабильнее тяга и контроль заноса.' },
    { id: 'nitro', name: 'Закись азота', basePrice: 550, maxLevel: 3, description: '+10% силы и +12% длительности нитро за уровень.' }
  ];
  const upgradeById = Object.fromEntries(upgrades.map(upgrade => [upgrade.id, upgrade]));
  function safeLevel(value, max = 3) {
    const numeric = typeof value === 'number' || typeof value === 'string' ? Number(value) : 0;
    return Number.isFinite(numeric) ? clamp(Math.floor(numeric), 0, max) : 0;
  }
  function canUseEngine(carId, engineId) {
    const car=carById[carId], engine=engineById[engineId];
    if(!car||!engine)return false;
    if(engine.id===car.stockEngineId)return true;
    if(car.tuningLocked||car.swapLocked||engine.swapAllowed===false)return false;
    if(car.id==='vaz-2121'&&engine.id==='vaz-415')return true;
    if(car.brand==='ВАЗ')return engine.layouts?.includes(car.drivetrain)??false;
    return !engine.layouts;
  }
  function computeBuild(carId, levels = {}, requestedEngineId) {
    const car = carById[carId] || carById.ae85;
    const engine = engineById[canUseEngine(car.id,requestedEngineId)?requestedEngineId:car.stockEngineId];
    const supplied = !car.tuningLocked && levels && typeof levels === 'object' && !Array.isArray(levels) ? levels : {};
    const tune = Object.fromEntries(upgrades.map(upgrade => [upgrade.id, safeLevel(supplied[upgrade.id], upgrade.maxLevel)]));
    const stockEngine = engineById[car.stockEngineId];
    const basePower = engine.id === car.stockEngineId ? car.stockPowerHp : engine.powerHp;
    const powerHp = basePower * (1 + tune.turbo * 0.12 + tune.intake * 0.03 + tune.exhaust * 0.04 + tune.ecu * 0.05);
    const weightKg = (car.weightKg - stockEngine.weightKg + engine.weightKg) * (1 - tune.weight * 0.04);
    const powerToWeight = powerHp / weightKg;
    return {
      car, engine, engineId: engine.id, powerHp, weightKg, powerToWeight, hpPerTonne: powerToWeight * 1000,
      stats: buildStats(powerHp, weightKg, car.drivetrain, tune),
      multipliers: {
        acceleration: 1 + tune.gearbox * 0.035,
        handling: 1 + tune.tires * 0.045 + tune.suspension * 0.06,
        braking: 1 + tune.brakes * 0.12,
        grip: 1 + tune.tires * 0.11 + tune.suspension * 0.035,
        nitroPower: 1 + tune.nitro * 0.1,
        nitroDuration: 1 + tune.nitro * 0.12,
        transmission: 1 + tune.gearbox * 0.07,
        differential: 1 + tune.differential * 0.06
      }
    };
  }
  function getSwapPrice(carId, engineId) {
    const car = carById[carId] || carById.ae85;
    const engine = engineById[engineId];
    if (!canUseEngine(car.id,engineId) || engine.id === car.stockEngineId) return 0;
    return engine.priceBasis === 'fixed' ? engine.gamePrice : Math.min(engine.gamePrice, round50(car.price * 0.75));
  }
  function getUpgradePrice(upgradeId, currentLevel, _carId) {
    const upgrade = upgradeById[upgradeId];
    return upgrade ? upgrade.basePrice * (safeLevel(currentLevel, upgrade.maxLevel) + 1) : 0;
  }

  const api = { cars, engines, upgrades, computeBuild, getSwapPrice, getUpgradePrice, canUseEngine, vazModels, vwModels, vwPaints, vwPhoto, audiPaints, getCarSprite, getCarPaints, hasCarPaint };
  root.NDCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
