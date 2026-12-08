function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForScript(value) {
  return JSON.stringify(value, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function hint(config) {
  return 'Можно выбрать дату в ближайшие ' + config.schedule.days + ' дней.';
}

function serviceOption(service) {
  const parts = [service.name];
  if (service.price) parts.push(service.price);
  if (service.duration) parts.push(service.duration);
  return parts.join(' · ');
}

function fieldError(id, name) {
  return '<p class="bw__error" id="' + id + '-error-' + name + '" data-bw-error-for="' +
    name + '" hidden></p>';
}

function channelField(channel, config) {
  const id = config.id + '-channel-' + channel;
  const item = config.channels[channel];
  const checked = channel === config.defaultChannel ? ' checked' : '';
  return [
    '<label class="bw__channel" for="' + id + '">',
    '<input class="bw__channel-input" type="radio" id="' + id + '" name="channel" value="' +
      escapeHtml(channel) + '"' + checked + ' required>',
    '<span class="bw__channel-label">' + escapeHtml(item.label) + '</span>',
    '</label>'
  ].join('');
}

function consentField(config) {
  const id = config.id + '-consent';
  const label = escapeHtml(config.consent.text);
  const text = config.consent.url
    ? '<a href="' + escapeHtml(config.consent.url) + '" target="_blank" rel="noopener noreferrer">' +
      label + '</a>'
    : label;
  return [
    '<div class="bw__consent">',
    '<input class="bw__check" type="checkbox" id="' + id + '" name="consent" value="yes" required aria-describedby="' + config.id + '-error-consent">',
    '<label class="bw__consent-label" for="' + id + '">' + text + '</label>',
    '<p class="bw__error" id="' + config.id + '-error-consent" data-bw-error-for="consent" hidden></p>',
    '</div>'
  ].join('');
}

export function renderWidget(config) {
  const id = config.id;
  const options = config.services.map(function (service) {
    return '<option value="' + escapeHtml(service.id) + '">' +
      escapeHtml(serviceOption(service)) + '</option>';
  }).join('');
  const slots = config.schedule.slots.map(function (slot) {
    return '<option value="' + escapeHtml(slot) + '">' + escapeHtml(slot) + '</option>';
  }).join('');
  const channels = config.channelOrder.map(function (channel) {
    return channelField(channel, config);
  }).join('');
  const consent = config.consent.required ? consentField(config) : '';
  const description = config.business.description
    ? '<p class="bw__lead">' + escapeHtml(config.business.description) + '</p>'
    : '';

  return [
    '<section class="bw" data-bw data-bw-id="' + escapeHtml(id) + '" aria-labelledby="' +
      escapeHtml(id) + '-title">',
    '  <div class="bw__head">',
    '    <p class="bw__eyebrow">Онлайн-запись</p>',
    '    <h2 class="bw__title" id="' + escapeHtml(id) + '-title">' +
      escapeHtml(config.business.headline) + '</h2>',
    description ? '    ' + description : '',
    '  </div>',
    '  <form class="bw__form" id="' + escapeHtml(id) + '-form" novalidate>',
    '    <div class="bw__grid">',
    '      <div class="bw__field bw__field--full">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-service">Услуга</label>',
    '        <select class="bw__control" id="' + escapeHtml(id) + '-service" name="service" required aria-describedby="' + escapeHtml(id) + '-error-service">',
    '          <option value="">Выберите услугу</option>',
    '          ' + options,
    '        </select>',
    '        ' + fieldError(id, 'service'),
    '      </div>',
    '      <div class="bw__field">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-date">Дата</label>',
    '        <input class="bw__control" id="' + escapeHtml(id) + '-date" name="date" type="date" required aria-describedby="' + escapeHtml(id) + '-date-hint ' + escapeHtml(id) + '-error-date" autocomplete="off">',
    '        <p class="bw__hint" id="' + escapeHtml(id) + '-date-hint">' + escapeHtml(hint(config)) + '</p>',
    '        ' + fieldError(id, 'date'),
    '      </div>',
    '      <div class="bw__field">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-time">Время</label>',
    '        <select class="bw__control" id="' + escapeHtml(id) + '-time" name="time" required aria-describedby="' + escapeHtml(id) + '-error-time">',
    '          <option value="">Выберите время</option>',
    '          ' + slots,
    '        </select>',
    '        ' + fieldError(id, 'time'),
    '      </div>',
    '      <div class="bw__field">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-name">Имя</label>',
    '        <input class="bw__control" id="' + escapeHtml(id) + '-name" name="name" type="text" required autocomplete="name" aria-describedby="' + escapeHtml(id) + '-error-name" maxlength="80" placeholder="Как к вам обращаться">',
    '        ' + fieldError(id, 'name'),
    '      </div>',
    '      <div class="bw__field">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-phone">Телефон</label>',
    '        <input class="bw__control" id="' + escapeHtml(id) + '-phone" name="phone" type="tel" required autocomplete="tel" aria-describedby="' + escapeHtml(id) + '-error-phone" inputmode="tel" maxlength="40" placeholder="+7 999 000-00-00">',
    '        ' + fieldError(id, 'phone'),
    '      </div>',
    '      <div class="bw__field bw__field--full">',
    '        <label class="bw__label" for="' + escapeHtml(id) + '-comment">Комментарий <span class="bw__optional">необязательно</span></label>',
    '        <textarea class="bw__control bw__control--area" id="' + escapeHtml(id) + '-comment" name="comment" rows="3" maxlength="500" aria-describedby="' + escapeHtml(id) + '-error-comment" placeholder="Пожелания, аллергии, удобный способ связи"></textarea>',
    '        ' + fieldError(id, 'comment'),
    '      </div>',
    '    </div>',
    '    <fieldset class="bw__channels" aria-describedby="' + escapeHtml(id) + '-error-channel">',
    '      <legend class="bw__legend">Куда отправить заявку</legend>',
    '      <div class="bw__channel-list">',
    '        ' + channels,
    '      </div>',
    '      ' + fieldError(id, 'channel'),
    '    </fieldset>',
    '    <div class="bw__hp" aria-hidden="true">',
    '      <label for="' + escapeHtml(id) + '-company">Компания</label>',
    '      <input id="' + escapeHtml(id) + '-company" name="company" type="text" tabindex="-1" autocomplete="off">',
    '    </div>',
    '    ' + consent,
    '    <button class="bw__submit" type="submit">Отправить заявку</button>',
    '    <p class="bw__status" data-bw-status role="status" aria-live="polite"></p>',
    '    <noscript><p class="bw__noscript">Для отправки заявки включите JavaScript.</p></noscript>',
    '  </form>',
    '<script type="application/json" class="bw__config">' + jsonForScript(config) + '</script>',
    '</section>',
    ''
  ].filter(Boolean).join('\n');
}

export function renderDemoPage(config, fragment) {
  const name = escapeHtml(config.business.name);
  return [
    '<!doctype html>',
    '<html lang="ru">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <meta name="robots" content="noindex">',
    '  <title>Демо виджета записи — ' + name + '</title>',
    '  <link rel="stylesheet" href="./widget.css">',
    '  <style>',
    '    :root { color-scheme: light; }',
    '    * { box-sizing: border-box; }',
    '    body { margin: 0; min-height: 100vh; background: #f1ece3; color: #2a2420; font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif; }',
    '    .demo-head { padding: 32px clamp(18px, 5vw, 56px) 8px; max-width: 980px; margin: 0 auto; }',
    '    .demo-head p { margin: 0 0 6px; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: #7a6c60; }',
    '    .demo-head h1 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: clamp(26px, 5vw, 44px); font-weight: 500; }',
    '    .demo-main { max-width: 980px; margin: 0 auto; padding: 24px clamp(18px, 5vw, 56px) 56px; display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr); }',
    '    @media (min-width: 900px) { .demo-main { grid-template-columns: minmax(0, 1.35fr) minmax(0, .65fr); align-items: start; } }',
    '    .demo-note { background: #fffdf9; border: 1px solid #ded4c6; border-radius: 18px; padding: 22px; font-size: 14px; line-height: 1.6; color: #5c5249; }',
    '    .demo-note h2 { margin: 0 0 10px; font-size: 15px; color: #2a2420; }',
    '    .demo-note ol { margin: 0; padding-left: 18px; }',
    '    .demo-note li + li { margin-top: 8px; }',
    '    .demo-note code { background: #f1ece3; border-radius: 5px; padding: 1px 5px; font-size: 13px; }',
    '    .demo-foot { max-width: 980px; margin: 0 auto; padding: 0 clamp(18px, 5vw, 56px) 40px; color: #7a6c60; font-size: 13px; }',
    '    .demo-foot a { color: inherit; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <header class="demo-head">',
    '    <p>BookingWidget · демо</p>',
    '    <h1>' + name + '</h1>',
    '  </header>',
    '  <main class="demo-main">',
    fragment,
    '    <aside class="demo-note">',
    '      <h2>Что проверить</h2>',
    '      <ol>',
    '        <li>Отправьте заявку в Telegram, WhatsApp или почту — откроется готовое сообщение.</li>',
    '        <li>Включите endpoint в <code>config.json</code>, чтобы проверить POST JSON.</li>',
    '        <li>Попробуйте отправить пустую форму: ошибки появятся у полей и в статусе.</li>',
    '        <li>Измените размер окна — форма перестроится в одну колонку.</li>',
    '      </ol>',
    '    </aside>',
    '  </main>',
    '  <footer class="demo-foot">Демо статическое: данные никуда не сохраняются на странице. <a href="../docs/index.html">О проекте</a></footer>',
    '  <script src="./widget.js" defer></script>',
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

export { escapeHtml, jsonForScript };
