(() => {
  'use strict';

  const root = document.getElementById('quiz');
  const welcome = document.getElementById('welcome');
  if (!root || !welcome) return;

  const routes = {
    budget: { kind: 'flat', steps: ['budget', 'rooms'] },
    area: { kind: 'flat', steps: ['area', 'rooms'] },
    rooms: { kind: 'flat', steps: ['rooms'] },
    parking: { kind: 'parking', steps: ['area', 'budget'] },
    commercial: { kind: 'commercial', steps: ['area', 'budget'] }
  };
  const names = { flat: 'Квартира', parking: 'Машино-место', commercial: 'Коммерческое помещение' };
  const roomNames = ['Студия', '1-комнатная', '2-комнатная', '3-комнатная'];
  const roomIcons = ['studio.webp', 'one.webp', 'two.webp', 'three.webp'];
  const caps = { flat: [3000000, 5000000, 8000000, 12000000], parking: [1000000, 1500000, 2000000], commercial: [5000000, 10000000, 20000000] };
  const rub = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  const cash = n => rub.format(n) + ' ₽';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const attr = (name, value) => ' ' + name + '="' + esc(value) + '"';
  const localImage = value => {
    if (!value) return '';
    try {
      const url = new URL(value, document.baseURI);
      if (location.protocol === 'file:') {
        const directory = new URL('./', document.baseURI);
        return url.protocol === 'file:' && url.host === directory.host && url.pathname.startsWith(directory.pathname) ? url.href : '';
      }
      return ['https:', 'http:'].includes(url.protocol) && url.origin === location.origin ? url.href : '';
    } catch { return ''; }
  };
  const initial = () => ({
    route: '', page: 'welcome', step: 0, chosen: null, detailOrigin: '', contactOrigin: '', refinement: null, area: [], rooms: [],
    any: { area: false, rooms: false }, cap: null, budgetMode: '', customText: ''
  });
  let state = initial();

  function button(action, label, cls = 'btn btn-secondary', extra = '') {
    return '<button type="button" class="' + cls + '"' + attr('data-action', action) + extra + '>' + esc(label) + '</button>';
  }
  function allLots() {
    return Array.isArray(window.QUIZ_DATA) ? window.QUIZ_DATA : [];
  }
  function catalog() {
    return allLots().filter(lot => lot.kind === routes[state.route]?.kind);
  }
  function track(event, extra = {}) {
    const fromWelcome = state.detailOrigin === 'welcome' && ['detail', 'contact', 'success'].includes(state.page);
    const route = fromWelcome ? 'welcome' : state.route || 'welcome';
    window.dispatchEvent(new CustomEvent('sk62:quiz', { detail: { event, route, ...extra } }));
  }
  function notice(text) {
    return '<p class="field-error" id="quiz-error" role="alert">' + esc(text) + '</p>';
  }
  function setError(text, input) {
    root.querySelector('#quiz-error')?.remove();
    const anchor = root.querySelector('.flow-actions');
    anchor.insertAdjacentHTML('beforebegin', notice(text));
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'quiz-error');
      input.focus();
    }
  }
  function clearError() {
    root.querySelector('#quiz-error')?.remove();
    for (const input of root.querySelectorAll('[aria-invalid]')) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  function layout(brow, title, lead, content, stepLabel = '') {
    root.innerHTML = '<section class="flow-shell"><div class="flow-top">' + button('back', '← Назад', 'back-link') +
      '<span class="step-label">' + esc(stepLabel) + '</span></div><div class="flow-body"><p class="eyebrow">' + esc(brow) +
      '</p><h1 class="flow-title" tabindex="-1">' + esc(title) + '</h1>' +
      (lead ? '<p class="flow-lead">' + esc(lead) + '</p>' : '') + content + '</div></section>';
    root.querySelector('.flow-title').focus({ preventScroll: true });
    const top = root.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.65) root.scrollIntoView({ block: 'start' });
  }
  function showWelcome(focus = true) {
    state.page = 'welcome';
    root.replaceChildren(welcome.content.cloneNode(true));
    if (focus) {
      root.focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    }
  }
  function choice(key, value, label, active) {
    return button('select', label, 'choice', attr('data-filter', key) + attr('data-value', value) + attr('aria-pressed', active));
  }
  function flatLocations() {
    return Array.isArray(window.QUIZ_LOCATIONS) ? window.QUIZ_LOCATIONS : [];
  }
  function locationChoice(location) {
    const photo = localImage(location.photo);
    return '<button type="button" class="choice location-choice" data-action="select" data-filter="area"' +
      attr('data-value', location.id) + attr('aria-pressed', state.area.includes(location.id)) + '>' +
      (photo ? '<img class="location-photo" alt=""' + attr('src', photo) + '>' : '') + '<span class="location-copy"><strong class="location-label">' +
      esc(location.label) + '</strong><span class="location-address">' + esc(location.address) + '</span></span></button>';
  }
  function roomChoice(label, index) {
    const value = String(index);
    return '<button type="button" class="choice room-choice" data-action="select" data-filter="rooms"' +
      attr('data-value', value) + attr('aria-pressed', state.rooms.includes(value)) + '>' +
      '<img class="room-icon" alt=""' + attr('src', './assets/rooms/' + roomIcons[index]) + '>' +
      '<span class="room-label">' + esc(label) + '</span></button>';
  }
  function stepPage() {
    state.page = 'step';
    const route = routes[state.route];
    const step = state.refinement?.filter || route.steps[state.step];
    const chooseLocations = step === 'area' && route.kind === 'flat';
    let title, lead, choices, extra = '';
    if (step === 'budget') {
      title = 'Какую сумму рассматриваете?';
      lead = 'Укажите максимальную стоимость или посмотрите предложения в разных ценовых категориях.';
      choices = caps[route.kind].map(n => choice(step, String(n), 'До ' + cash(n), state.budgetMode === String(n)));
      choices.push(choice(step, 'custom', 'Укажу свою сумму', state.budgetMode === 'custom'), choice(step, 'all', 'Сравню цены', state.budgetMode === 'all'));
      extra = '<div class="form-field custom-budget" id="custom-budget"' + (state.budgetMode === 'custom' ? '' : ' hidden') +
        '><label for="budget-value">Максимальная стоимость, ₽</label><input id="budget-value" type="text" inputmode="numeric" placeholder="Например, 6 500 000" maxlength="16"' +
        attr('value', state.customText) + '></div>';
    } else if (chooseLocations) {
      title = 'В каком жилом комплексе хотите посмотреть квартиры?';
      lead = 'Можно выбрать несколько жилых комплексов.';
      choices = flatLocations().map(locationChoice);
      extra = button('skip-location', 'Пропустить, подойдёт любой ЖК', 'text-link skip-location');
    } else if (step === 'rooms') {
      title = 'Сколько комнат рассматриваете?';
      lead = 'Можно выбрать несколько вариантов.';
      choices = roomNames.map(roomChoice);
      choices.push(choice(step, '*', 'Любая планировка', state.any[step]));
    } else {
      title = 'Где хотите посмотреть варианты?';
      lead = 'Можно выбрать несколько вариантов.';
      const areas = [...new Set(catalog().map(lot => lot.areaName).filter(Boolean))];
      choices = areas.map(area => choice(step, area, area, state[step].includes(area)));
      choices.push(choice(step, '*', 'Любой район', state.any[step]));
    }
    const last = state.step === route.steps.length - 1;
    const gridClass = chooseLocations ? ' location-grid' : step === 'rooms' ? ' room-grid' : '';
    layout(names[route.kind], title, lead, '<div class="choice-grid' + gridClass + '" role="group"' + attr('aria-label', title) + '>' + choices.join('') +
      '</div>' + extra + '<div class="flow-actions">' + button('next', state.refinement ? 'Применить фильтр' : last ? 'Показать варианты' : 'Далее', 'btn btn-primary') + '</div>',
      state.refinement ? '' : 'Шаг ' + (state.step + 1) + ' из ' + route.steps.length);
  }
  function selectOption(target) {
    const { filter, value } = target.dataset;
    clearError();
    if (filter === 'budget') {
      state.budgetMode = value;
      state.cap = value === 'all' || value === 'custom' ? null : Number(value);
      root.querySelector('#custom-budget').hidden = value !== 'custom';
    } else if (value === '*') {
      state.any[filter] = true;
      state[filter] = [];
    } else {
      state.any[filter] = false;
      const current = state[filter];
      state[filter] = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    }
    for (const option of root.querySelectorAll('.choice')) {
      const key = option.dataset.value;
      const selected = filter === 'budget' ? state.budgetMode === key : key === '*' ? state.any[filter] : state[filter].includes(key);
      option.setAttribute('aria-pressed', String(selected));
    }
    if (filter === 'budget' && value === 'custom') root.querySelector('#budget-value').focus();
  }
  function advance() {
    const route = routes[state.route];
    const filter = state.refinement?.filter || route.steps[state.step];
    if (filter === 'budget') {
      if (!state.budgetMode) return setError('Выберите сумму или вариант «Сравню цены».');
      if (state.budgetMode === 'custom') {
        const input = root.querySelector('#budget-value');
        const digits = input.value.replace(/\s/g, '');
        const number = Number(digits);
        if (!/^\d+$/.test(digits) || !Number.isSafeInteger(number) || number < 1) return setError('Введите максимальную сумму в рублях цифрами.', input);
        state.cap = number;
      }
    } else if (!state[filter].length && !state.any[filter]) {
      const locationMessage = route.kind === 'flat' ? 'Выберите жилой комплекс или пропустите этот вопрос.' : 'Выберите район или вариант «Любой район».';
      return setError(filter === 'rooms' ? 'Выберите число комнат или любую планировку.' : locationMessage);
    }
    if (state.refinement) { state.refinement = null; resultsPage(); }
    else if (state.step === route.steps.length - 1) resultsPage();
    else { state.step += 1; stepPage(); }
  }
  const hasPrice = lot => Number.isFinite(lot.price) && lot.price > 0;
  function matches(lot) {
    const locationKey = lot.kind === 'flat' ? lot.locationId : lot.areaName;
    return (!state.area.length || state.area.includes(locationKey)) && (!state.rooms.length || (Number.isInteger(lot.rooms) && state.rooms.includes(String(lot.rooms))));
  }
  function summary() {
    const parts = [];
    if (state.rooms.length) parts.push(state.rooms.map(n => roomNames[Number(n)]).join(', '));
    if (state.area.length) {
      const labels = routes[state.route]?.kind === 'flat' ? flatLocations().filter(location => state.area.includes(location.id)).map(location => location.label) : state.area;
      if (labels.length) parts.push(labels.join(', '));
    }
    if (state.cap) parts.push('до ' + cash(state.cap));
    return parts.join(' · ') || 'Все варианты по выбранному типу недвижимости';
  }
  function lotTitle(lot) {
    const room = lot.kind === 'flat' && Number.isInteger(lot.rooms) ? roomNames[lot.rooms] : '';
    const kind = room ? room + (lot.rooms ? ' квартира' : '') : names[lot.kind];
    const area = Number.isFinite(lot.sqm) && lot.sqm > 0 ? ', ' + rub.format(lot.sqm) + ' м²' : '';
    return kind + area;
  }
  function lotLocation(lot) {
    return [lot.project, lot.address, lot.number ? '№ ' + String(lot.number).replace(/^№\s*/, '') : ''].filter(Boolean).join(' · ');
  }
  function priceBlock(lot) {
    const priceNote = lot.priceNote || (lot.priceKind === 'catalog' ? 'Цена из каталога застройщика. Цену по акции нужно уточнить.' : '');
    return (lot.example ? '<strong class="demo-note">Пример для согласования</strong>' : '') +
      '<p class="lot-price">' + esc(hasPrice(lot) ? cash(lot.price) : 'Цена по запросу') + '</p>' +
      (priceNote ? '<p class="lot-note price-note">' + esc(priceNote) + '</p>' : '');
  }
  function lotImage(lot) {
    return lot.kind === 'flat' ? localImage(lot.plan) || localImage(lot.photo) : localImage(lot.photo) || localImage(lot.plan);
  }
  function card(lot) {
    const image = lotImage(lot);
    const plan = image && image === localImage(lot.plan);
    const promo = lot.promo === 'list' ? 'Новогодняя подборка' : lot.promo === 'meter' ? 'Акция «Новогодние скидки»' : '';
    return '<article class="lot-card">' + (image ? '<img class="lot-image' + (plan ? ' lot-plan' : '') + '" loading="lazy" alt=""' + attr('src', image) + '>' : '') +
      '<div class="lot-body"><p class="lot-kicker">' + esc(promo) + '</p><h2 class="lot-title">' + esc(lotTitle(lot)) + '</h2><p class="lot-note">' + esc(lotLocation(lot)) +
      '</p>' + priceBlock(lot) +
      button('detail', plan ? 'Посмотреть планировку' : 'Посмотреть объект', 'text-link lot-detail-trigger', attr('data-lot', lot.id)) +
      button('contact', 'Уточнить цену и наличие', 'btn btn-primary', attr('data-lot', lot.id)) +
      '</div></article>';
  }
  function detailPage(lotID, origin) {
    const lot = allLots().find(item => String(item.id) === lotID);
    if (!lot) return;
    state.page = 'detail';
    state.chosen = lot;
    state.detailOrigin = origin;
    const image = lotImage(lot);
    const isPlan = image && image === localImage(lot.plan);
    const caption = (isPlan ? 'Планировка' : 'Фото объекта') + ' · ' + lotLocation(lot);
    const picture = image ? '<figure class="lot-detail"><img class="lot-detail-image"' + attr('src', image) +
      attr('alt', caption) + '><figcaption class="lot-detail-caption">' + esc(caption) + '</figcaption></figure>' : '';
    const returnLabel = origin === 'welcome' ? 'К началу подбора' : 'Назад к подборке';
    layout('Карточка объекта', lotTitle(lot), lotLocation(lot), picture + '<div class="lot-detail-price">' + priceBlock(lot) +
      '</div><p class="lot-note">Наличие и действующие условия покупки уточняет отдел продаж.</p><div class="flow-actions detail-actions">' +
      button('contact', 'Уточнить цену и наличие', 'btn btn-primary', attr('data-lot', lot.id)) + button('listing', returnLabel) + '</div>');
    track('lot_view', { lot_id: lot.id, kind: lot.kind, from: origin });
  }
  function returnToListing() {
    const lotID = state.chosen?.id;
    if (state.detailOrigin === 'welcome' || !routes[state.route]) showWelcome();
    else resultsPage();
    if (lotID) {
      const source = Array.from(root.querySelectorAll('button[data-action="detail"]')).find(el => el.dataset.lot === String(lotID));
      source?.focus();
    }
  }
  function resetButtons() {
    const active = [];
    if (state.cap) active.push(['budget', 'Посмотреть любой бюджет']);
    if (state.area.length) active.push(['area', routes[state.route]?.kind === 'flat' ? 'Посмотреть все ЖК' : 'Посмотреть другие районы']);
    if (state.rooms.length) active.push(['rooms', 'Посмотреть все планировки']);
    return active.map(([filter, label]) => button('relax', label, 'btn btn-secondary', attr('data-filter', filter))).join('');
  }
  function resultsPage() {
    if (!routes[state.route]) return showWelcome();
    state.page = 'results';
    state.chosen = null;
    const considered = catalog().filter(matches);
    const matched = considered.filter(lot => !state.cap || (hasPrice(lot) && lot.price <= state.cap));
    const unknown = state.cap ? considered.filter(lot => !hasPrice(lot)) : [];
    const title = matched.length === 1 ? 'По вашим параметрам — один вариант' : matched.length ? 'Варианты по вашим параметрам' : 'Точных совпадений в подборке пока нет';
    const list = matched.length ? '<div class="result-grid">' + matched.map(card).join('') + '</div>' :
      '<p class="flow-lead">Можно изменить один параметр или попросить отдел продаж проверить другие предложения.</p>';
    const more = unknown.length ? '<section class="more-results"><h2>Варианты с ценой по запросу</h2><p class="lot-note">Совпадают по остальным параметрам. Соответствие бюджету нужно уточнить.</p><div class="result-grid">' + unknown.map(card).join('') + '</div></section>' : '';
    const filters = [['area', routes[state.route].kind === 'flat' ? 'Уточнить жилой комплекс' : 'Уточнить район'], ['budget', 'Уточнить бюджет']];
    if (routes[state.route].kind === 'flat') filters.push(['rooms', 'Изменить планировку']);
    const refinements = filters.map(([filter, label]) => button('refine', label, 'btn btn-secondary', attr('data-filter', filter))).join('');
    const actions = (matched.length ? '' : resetButtons()) + (!matched.length ? button('contact', 'Запросить индивидуальный подбор', 'btn btn-primary') : '') +
      button('restart', 'Начать заново', 'text-link');
    layout('Результат подбора', title, '', '<p class="result-filters">' + esc(summary()) + '</p><div class="flow-actions refinement-actions" role="group" aria-label="Уточнить параметры">' + refinements + '</div>' + list + more +
      '<p class="lot-note">Актуальную цену, наличие и применимость акции проверяет отдел продаж.</p><div class="flow-actions">' + actions + '</div>');
    track('results_view', { matched_count: matched.length, unknown_price_count: unknown.length, kind: routes[state.route].kind });
  }
  function contactPage(lotID) {
    state.contactOrigin = state.page === 'detail' ? 'detail' : 'results';
    if (state.contactOrigin === 'results') state.detailOrigin = 'results';
    state.page = 'contact';
    state.chosen = allLots().find(lot => String(lot.id) === lotID) || null;
    const lot = state.chosen;
    const lead = lot ? [lotTitle(lot), lotLocation(lot)].filter(Boolean).join(' · ') : summary();
    const demo = lot?.example ? '<p class="demo-note">Пример для согласования</p>' : '';
    layout('Уточнение у отдела продаж', lot ? 'Уточнить цену и наличие' : 'Запросить индивидуальный подбор', lead, demo +
      '<form id="quiz-contact" novalidate><p class="lot-note">Это демонстрация. Можно пройти с тестовым номером. Введённый номер никуда не отправляется и не сохраняется.</p>' +
      '<div class="form-field"><label for="quiz-phone">Номер телефона</label><input id="quiz-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="+7 (___) ___-__-__" maxlength="24"></div>' +
      '<div class="flow-actions"><button type="submit" class="btn btn-primary">Проверить отправку</button>' +
      button('test', 'Пройти с тестовым номером', 'btn btn-secondary') + '</div></form>');
    track('contact_open', { lot_id: lot?.id ?? null, kind: lot?.kind || routes[state.route]?.kind, from: state.contactOrigin });
  }
  function finish() {
    const input = root.querySelector('#quiz-phone');
    const phone = input.value.trim();
    const digits = phone.replace(/\D/g, '');
    if (!/^\+?[\d\s()\-]+$/.test(phone) || !/^[78]\d{10}$/.test(digits)) return setError('Введите 11 цифр российского номера, начиная с +7 или 8.', input);
    input.value = '';
    state.page = 'success';
    const fromLot = state.chosen && state.contactOrigin === 'detail';
    const returnLabel = state.detailOrigin === 'welcome' ? 'К началу подбора' : 'Вернуться к вариантам';
    layout('Проверка завершена', 'Демонстрационная заявка готова', 'Номер не сохранён. Отдел продаж не получал заявку и звонить не будет.',
      '<div class="flow-actions">' + (fromLot ? button('back', 'Вернуться к объекту', 'btn btn-primary') : '') +
      button('listing', returnLabel, fromLot ? 'btn btn-secondary' : 'btn btn-primary') +
      (state.detailOrigin !== 'welcome' ? button('restart', 'Начать заново', 'btn btn-secondary') : '') + '</div>');
    track('demo_complete', { lot_id: state.chosen?.id ?? null, demo: true });
  }
  function back() {
    if (state.refinement) {
      Object.assign(state, state.refinement.before);
      state.refinement = null;
      return resultsPage();
    }
    if (state.page === 'results') return stepPage();
    if (state.page === 'detail') return returnToListing();
    if (state.page === 'contact' || state.page === 'success') {
      if (state.contactOrigin === 'detail' && state.chosen) return detailPage(String(state.chosen.id), state.detailOrigin);
      return returnToListing();
    }
    if (state.step > 0) { state.step -= 1; stepPage(); }
    else showWelcome();
  }
  root.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el || !root.contains(el)) return;
    if (el.dataset.start && Object.hasOwn(routes, el.dataset.start)) {
      if (state.route !== el.dataset.start) state = initial();
      state.route = el.dataset.start;
      state.step = 0;
      stepPage();
      track('quiz_start', { kind: routes[state.route].kind });
      return;
    }
    switch (el.dataset.action) {
      case 'back': back(); break;
      case 'select': selectOption(el); break;
      case 'skip-location':
        state.area = [];
        state.any.area = true;
        advance();
        break;
      case 'next': advance(); break;
      case 'listing': returnToListing(); break;
      case 'detail': detailPage(el.dataset.lot, state.page === 'welcome' ? 'welcome' : 'results'); break;
      case 'refine': {
        const { area, rooms, any, cap, budgetMode, customText } = state;
        state.refinement = { filter: el.dataset.filter, before: { area: [...area], rooms: [...rooms], any: { ...any }, cap, budgetMode, customText } };
        stepPage();
        break;
      }
      case 'contact': contactPage(el.dataset.lot); break;
      case 'relax': {
        const filter = el.dataset.filter;
        if (filter === 'budget') { state.cap = null; state.budgetMode = 'all'; }
        else { state[filter] = []; state.any[filter] = true; }
        resultsPage();
        break;
      }
      case 'test': root.querySelector('#quiz-phone').value = '+7 (000) 000-00-00'; finish(); break;
      case 'restart': state = initial(); showWelcome(); break;
    }
  });
  root.addEventListener('input', event => {
    if (event.target.id === 'budget-value') state.customText = event.target.value;
    clearError();
  });
  root.addEventListener('submit', event => {
    if (event.target.id !== 'quiz-contact') return;
    event.preventDefault();
    finish();
  });
  showWelcome(false);
})();
