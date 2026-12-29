/*! YORULINE | Тольяттинский цех */
(function(root){
  'use strict';
  const {vazModels,cars,engines,getCarSprite}=root.NDCatalog;
  const number=value=>value.toLocaleString('ru-RU',{maximumFractionDigits:1});
  const library='https://vazbook.libavtograd.ru';
  const tass='https://tass.ru/ekonomika/23721299';
  const classic='https://www.zr.ru/content/articles/922714-bal-lady-4/';
  const histories={
    '2101':['Первые «Жигули»',
      'Первые шесть машин собрали в Тольятти в апреле 1970 года. Основой послужил Fiat 124, но для местных дорог изменили подвеску, увеличили дорожный просвет и переработали двигатель. С этого седана началась линия заднеприводных «Жигулей».',
      'Приметы кузова: одна круглая фара с каждой стороны и тонкие хромированные бамперы с клыками.',
      library+'/vaz-2101/01','Библиотека Автограда'],
    '2103':['Четыре фары и новый салон',
      '«Тройку» разработали как более дорогую модель рядом с ВАЗ-2101. Она сохранила задний привод, но получила более мощный мотор, другую облицовку и более богатую отделку. На панели появились тахометр и часы.',
      'У «тройки» четыре круглые фары, а хромированная решётка проходит через весь передок.',
      'https://auto.yuga.ru/articles/616.html','История ВАЗ-2103'],
    '2106':['Продолжение «тройки»',
      'ВАЗ-2106 вырос из ВАЗ-2103. Завод обновил внешность и сократил число дорогих хромированных деталей. Базовая «шестёрка» получила двигатель объёмом 1,6 литра.',
      'Четыре круглые фары остались, но теперь каждая пара заключена в тёмную прямоугольную рамку.',
      library+'/model-vaz/vaz-2106','Библиотека Автограда'],
    '2121':['Полный привод в коротком кузове',
      'Серийную сборку «Нивы» начали в апреле 1977 года. У неё трёхдверный несущий кузов, постоянный полный привод, понижающая передача и блокировка межосевого дифференциала.',
      'У ранней ВАЗ-2121 задние фонари расположены горизонтально. Короткий кузов и высокий дорожный просвет отличают её от седанов в ведомости.',
      library+'/model-vaz/vaz-2121','Библиотека Автограда'],
    '2105':['Прямоугольные фары для «классики»',
      '«Пятёрка» сменила ВАЗ-2101 в роли базового седана. Завод сохранил заднеприводную компоновку, но переделал кузов, приборную панель и светотехнику. У штатного 1,3-литрового мотора ВАЗ-2105 распредвал приводился зубчатым ремнём.',
      'Приметы кузова: прямоугольные фары, плоская решётка и угловатые бамперы.',
      classic,'«За рулём»'],
    '2107':['Старшая модель рядом с «пятёркой»',
      'ВАЗ-2107 был более дорогим седаном на базе ВАЗ-2105. Он получил другую переднюю облицовку, более богатый салон и сиденья с высокими спинками. Набор двигателей менялся в зависимости от версии и рынка.',
      'Проще всего отличить «семёрку» спереди по высокой решётке, которая заходит на капот.',
      classic,'«За рулём»'],
    '2108':['Три двери и передний привод',
      'Первую партию «восьмёрок» собрали в декабре 1984 года. Трёхдверный хетчбэк с поперечным мотором и передним приводом положил начало семейству «Спутник». Для экспорта семейство получило имя Samara.',
      'Длинная передняя дверь и неподвижное боковое окно сзади отличают кузов 2108 от пятидверной 2109.',
      library+'/vaz-2108/05','Заводская хроника в Библиотеке Автограда'],
    '2109':['Пять дверей для «Самары»',
      'ВАЗ-2109 вышел на конвейер в 1987 году. Он использовал переднеприводную схему «восьмёрки», но получил две отдельные двери для задних пассажиров. Пятая дверь открывала доступ к багажнику.',
      'В профиль видны две дверные ручки с каждой стороны. За задним рядом остаётся короткий хвост хетчбэка.',
      tass,'ТАСС, история модельных семейств'],
    '2110':['Седан нового семейства',
      '«Десятка» открыла отдельное семейство переднеприводных машин в середине 1990-х. Седан получил более обтекаемый кузов и новый салон. Позже на этой базе появились универсал ВАЗ-2111 и хетчбэк ВАЗ-2112.',
      'ВАЗ-2110 узнаётся по отдельному багажнику и округлому профилю крыши. Шестнадцатиклапанный мотор в игре представляет одну из версий семейства.',
      tass,'ТАСС, история модельных семейств'],
    '2114':['Пятидверная «Самара» после обновления',
      'ВАЗ-2114 продолжил линию ВАЗ-2109 в семействе «Самара-2». У машины обновили фары, бамперы и салон. Последней «Самарой», выпущенной на АвтоВАЗе в декабре 2013 года, стал пятидверный хетчбэк.',
      'От «девятки» модель отличают узкие фары и бамперы в цвет кузова, а от ВАЗ-2113 — две боковые двери с каждой стороны.',
      'https://www.interfax.ru/photo/1421/18327','Интерфакс, последний выпуск Samara'],
    '2113':['Трёхдверная «Самара-2»',
      'ВАЗ-2113 продолжил линию трёхдверной «восьмёрки». У него передок обновлённого семейства «Самара-2» и длинные боковые двери. Это трёхдверный родственник пятидверного ВАЗ-2114.',
      'В ведомости цеха представлена игровая 16-клапанная комплектация. Её двигатель указан в игровом паспорте.',
      tass,'ТАСС, история модельных семейств']
  };
  const checks=[
    ['body','кузов','Кузов осмотрен.'],
    ['motor','мотор','Мотор осмотрен.'],
    ['drive','ходовую','Ходовая осмотрена.']
  ];
  function swapList(carId){
    const {canUseEngine,getSwapPrice}=root.NDCatalog;
    const swaps=engines.filter(engine=>engine.layouts);
    return `<ul class="tlt-swap-list">${swaps.map(engine=>{
      const compatible=canUseEngine(carId,engine.id);
      const price=compatible?getSwapPrice(carId,engine.id):engine.gamePrice;
      return `<li><strong>${engine.name}</strong><span>${engine.powerHp} л.с. · ${engine.weightKg} кг</span>
        <b class="tlt-swap-price">₡ ${number(price)}</b>
        <small class="tlt-swap-fit${compatible?' is-compatible':''}">${compatible?'Подходит выбранной машине':'Только для переднеприводных ВАЗ'}</small></li>`;
    }).join('')}</ul>`;
  }

  function desk(save, state){
    const id=state.tltModel, model=vazModels[id],car=cars.find(item=>item.id===id);
    const motor=engines.find(item=>item.id===model.motor);
    const [historyTitle,history,features,source,sourceName]=histories[model.index];
    const views=id==='vaz-2101'?['vaz-2101-front',id,'vaz-2101-rear']:[id,id+'-side',id+'-rear'];
    const photos=views.map(key=>root.NDShop.tlt.photoCredits[key]);
    const paint=state.tltPaint||save.paints[id]||model.paint;
    const owned=save.owned.includes(id), done=state.tltChecks.size===checks.length;
    const data=[
      [model.year+' г. выпуска',model.nick],
      [motor.name,motor.description+' · ≈'+motor.weightKg+' кг'],
      [{FR:'Задний привод',FF:'Передний привод',AWD:'Полный привод'}[model.drive],number(model.mass)+' кг']
    ];
    return `
      <div class="tlt-counter">
        <nav class="tlt-ledger" aria-label="Ведомость автомобилей">${Object.entries(vazModels).map(([key,m],i)=>`
          <button type="button" data-tlt-model="${key}" aria-pressed="${key===id}"><small>${String(i+1).padStart(2,'0')}</small><span><b>ВАЗ-${m.index}</b><small>${m.nick} · ${m.year}</small></span><span>₡ ${number(m.price)}</span></button>`).join('')}</nav>
        <div class="tlt-bay">
          <header class="tlt-bay-head"><div><span>КОНТРОЛЬНАЯ КАРТА / ${model.year}</span><h3>${car.name}</h3><div class="tlt-model-links"><a class="tlt-history-link" href="#tlt-history">История модели ↓</a><a class="tlt-history-link" href="#tlt-swaps">Доп. двигатели ↓</a><button type="button" class="tlt-card-link" data-car-card="${id}">Карточка с фото ↗</button></div></div><strong>${owned?'В ГАРАЖЕ':done?'ПРИНЯТО':'НА ОСМОТРЕ'}</strong></header>
          <figure class="tlt-platform"><span>ПОСТ ПРИЁМКИ</span><img src="${getCarSprite(car,paint)}" alt="${car.name} · ${model.palette[paint][0]}"><figcaption>Вид сверху · цвет ${paint}</figcaption></figure>
          <fieldset class="tlt-paints"><legend>Окрас кузова</legend><div>${model.paintCodes.map(code=>`<button type="button" data-tlt-paint="${code}" aria-pressed="${code===paint}" aria-label="${model.palette[code][0]} · ${code}"><i style="--tlt-swatch:${model.palette[code][1]}"></i><span>${code}</span></button>`).join('')}</div><p>${model.palette[paint][0]} · ${model.palette[paint][1]}</p></fieldset>
          <section class="tlt-checklist" aria-labelledby="tlt-checklist-title">
            <header><h4 id="tlt-checklist-title">${owned?'Осмотр машины':'Приёмка перед покупкой'}</h4><strong aria-live="polite">${state.tltChecks.size} / ${checks.length}</strong></header>
            <p>${owned?'Машина уже выдана. Пункты осмотра доступны для справки.':done?'Все три пункта осмотра отмечены.':'Нажми на каждую из трёх кнопок осмотра. После этого станет доступна кнопка «Оформить выдачу».'}</p>
            <div class="tlt-inspection">${checks.map(([key,title,note],i)=>{
            const checked=state.tltChecks.has(key);
            return `<div><button type="button" data-tlt-check="${key}" aria-pressed="${checked}"><span>${checked?'✓':'0'+(i+1)}</span> Осмотреть ${title}</button><b>${data[i][0]}</b><small>${data[i][1]}</small>${checked?`<small class="tlt-check-note">${note}</small>`:''}</div>`;
          }).join('')}</div>
          </section>
          <dl class="tlt-passport"><div><dt>Мощность</dt><dd>${model.power} PS</dd></div><div><dt>Момент</dt><dd>${motor.torque} Н·м</dd></div><div><dt>Отсечка</dt><dd>${number(motor.redline)} об/мин</dd></div><div><dt>0–100 км/ч</dt><dd>${number(model.seconds)} с</dd></div><div><dt>Макс. скорость*</dt><dd>${model.top} км/ч</dd></div></dl>
          <div class="tlt-invoice"><div><small>ЦЕНА В ВЕДОМОСТИ</small><b>₡ ${number(model.price)}</b><p aria-live="polite">${owned?'Автомобиль уже выдан.':done?'Осмотр завершён. Можно оформить выдачу.':`Осмотрено: ${state.tltChecks.size} из ${checks.length}`}</p></div>
            <div>${owned&&paint!==(save.paints[id]||model.paint)?`<button type="button" class="tlt-button tlt-secondary" data-apply-paint="${id}:${paint}">Сохранить окрас</button>`:''}
              ${owned||done?`<button type="button" class="tlt-button" data-exclusive-car="${id}" ${!owned&&save.credits<car.price?'disabled':''}>${owned?'Выбрать из гаража':'Оформить выдачу'}</button>`:`<button type="button" class="tlt-button" disabled>Оформить выдачу</button>`}${!owned&&save.credits<car.price?`<small>Не хватает ₡ ${number(car.price-save.credits)}.</small>`:''}
            </div>
          </div>
          <p class="tlt-disclaimer">* Скорость указана по техпаспорту. Тюнинг и совместимые свапы — в гараже.</p>
          <section class="tlt-history tlt-swaps" id="tlt-swaps" aria-labelledby="tlt-swaps-title">
            <span>ОТДЕЛ КОМПЛЕКТАЦИИ</span><h4 id="tlt-swaps-title">Дополнительные двигатели</h4>
            ${swapList(id)}
            ${owned?`<button type="button" class="tlt-button" data-exclusive-car="${id}" data-tlt-engines>Открыть свап мотора в гараже</button>`:'<p>Купи машину, чтобы установить подходящий двигатель в гараже.</p>'}
          </section>
          <section class="tlt-history" id="tlt-history" aria-labelledby="tlt-history-title">
            <span>АРХИВ МОДЕЛИ / ВАЗ-${model.index}</span>
            <h4 id="tlt-history-title">${historyTitle}</h4>
            <p>${history}</p>
            <p>${features}</p>
            <a href="${source}" target="_blank" rel="noopener noreferrer">${sourceName} ↗</a>
            <div class="tlt-history-photos${photos.length>1?' tlt-history-photos-multi':''}">
              ${photos.map(photo=>`<figure>
                <a href="${photo.source}" target="_blank" rel="noopener noreferrer" aria-label="${photo.caption}: ${car.name}, источник фотографии"><img src="${photo.src}" alt="${car.name} · ${photo.caption}" loading="lazy" decoding="async"></a>
                <figcaption><strong>${photo.caption}</strong><small>${photo.artist} · <a href="${photo.licenseUrl}" target="_blank" rel="noopener noreferrer">${photo.license}</a></small></figcaption>
              </figure>`).join('')}
            </div>
          </section>
        </div>
      </div>`;
  }
  function render(save,state){
    const offer=root.NDShop.tlt,count=save.inventory.cases.tlt||0;
    return `<article class="tlt-depot">
      <header class="tlt-sign"><div class="tlt-mark" aria-hidden="true">ТЦ</div><div><span>АВТОМАГАЗИН · ОТДЕЛ ВЫДАЧИ</span><h2>Тольяттинский цех</h2><p>Выбери машину в ведомости и нажми на три кнопки осмотра, чтобы оформить выдачу.</p></div><div class="tlt-stamp">СКЛАД<br><strong>11</strong></div></header>
      <div class="tlt-strip"><span>ВЕДОМОСТЬ ПОСТАВКИ</span><span>1970–2004 · 11 МОДЕЛЕЙ</span></div>
      <div id="tlt-desk">${desk(save,state)}</div>
      <section class="tlt-crate"><img src="${offer.assets.closed}" alt="Деревянный ящик с маркировкой «Цех 11»" loading="lazy"><div><span>ОТДЕЛ ПРИЁМКИ · ТАРА № 11</span><h3>Ящик поставки</h3><p>Внутри одна награда. У всех 11 машин равные шансы; повтор машины даёт красную деталь.</p>
        <dl><div><dt>Синяя деталь</dt><dd>75%</dd></div><div><dt>Жёлтая деталь</dt><dd>10%</dd></div><div><dt>Монеты</dt><dd>9%</dd></div><div><dt>Любой ВАЗ</dt><dd>6%</dd></div></dl>
        <p class="tlt-disclaimer">Базовые шансы вне гаранта.</p>
        <div class="tlt-case-actions"><button type="button" class="tlt-button" data-action="buy-case" data-case="tlt">Купить за ₡ 500</button><button type="button" class="tlt-button tlt-secondary" data-action="open-case" data-case="tlt" ${count?'':'disabled'}>Открыть свой ×${count}</button></div>
      </div></section>
      <footer>Игровые данные и спрайты из комплекта «Тольяттинский цех». Фотографии и лицензии указаны в архиве каждой модели.</footer>
    </article>`;
  }
  root.NDTlt={desk,render,checks,swapList};
})(globalThis);
