import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig } from '../src/config.js';
import { escapeHtml, jsonForScript, renderDemoPage, renderWidget } from '../src/render.js';

function base(overrides) {
  const raw = {
    business: { name: 'Салон «Тихий свет»', headline: 'Записаться', description: 'Подтвердим запись.' },
    services: [
      { id: 'cut', name: 'Стрижка', price: '2 500 ₽', duration: '60 мин' },
      { id: 'color', name: 'Окрашивание', price: 'от 6 000 ₽' }
    ],
    schedule: { slotStart: '10:00', slotEnd: '12:00', slotStep: 30 },
    channels: {
      telegram: { enabled: true, username: 'tihoisvet' },
      whatsapp: { enabled: true, phone: '+7 999 000-00-00' },
      mailto: { enabled: false, email: 'hello@example.com' },
      endpoint: { enabled: false, url: 'https://leads.example.com/api' }
    },
    defaultChannel: 'whatsapp',
    consent: { required: true, text: 'Согласен', url: '/privacy' }
  };
  return normalizeConfig(Object.assign(raw, overrides || {}));
}

test('рендерит все поля, слоты и включённые каналы', () => {
  const html = renderWidget(base());
  for (const name of ['service', 'date', 'time', 'name', 'phone', 'comment', 'company', 'consent']) {
    assert.match(html, new RegExp('name="' + name + '"'));
  }
  assert.match(html, /<option value="10:00">10:00<\/option>/);
  assert.match(html, /<option value="11:30">11:30<\/option>/);
  assert.doesNotMatch(html, /<option value="12:00">/);
  assert.match(html, /name="channel" value="telegram"/);
  assert.match(html, /name="channel" value="whatsapp" checked/);
  assert.doesNotMatch(html, /name="channel" value="mailto"/);
  assert.doesNotMatch(html, /name="channel" value="endpoint"/);
  assert.match(html, /data-bw-status/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<noscript>/);
});

test('ставит доступные атрибуты и скрытую ловушку', () => {
  const html = renderWidget(base());
  assert.match(html, /<label class="bw__label" for="bw-service">Услуга<\/label>/);
  assert.match(html, /aria-labelledby="bw-title"/);
  assert.match(html, /tabindex="-1"/);
  assert.match(html, /autocomplete="off"/);
  assert.match(html, /aria-describedby="bw-date-hint bw-error-date"/);
  assert.match(html, /type="date"/);
  assert.match(html, /inputmode="tel"/);
});

test('не рендерит согласие, если оно необязательное', () => {
  const html = renderWidget(base({ consent: { required: false, text: 'Необязательно' } }));
  assert.doesNotMatch(html, /name="consent"/);
});

test('экранирует HTML в названиях, услугах и согласии', () => {
  const dangerous = base();
  dangerous.business.name = 'Салон <script>alert("x")</script> & Co';
  dangerous.business.headline = '<img src=x onerror=alert(1)>';
  dangerous.services[0].name = '</option><script>bad()</script>';
  dangerous.consent.text = '</label><script>evil()</script>';
  dangerous.consent.url = '/privacy?x=1&y=2';
  const html = renderWidget(dangerous);

  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<script>bad/);
  assert.doesNotMatch(html, /<script>evil/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /privacy\?x=1&amp;y=2/);
  const configMatch = html.match(/<script type="application\/json" class="bw__config">([\s\S]*?)<\/script>/);
  assert.equal(JSON.parse(configMatch[1]).business.name, dangerous.business.name);
  assert.equal((html.match(/<\/script>/g) || []).length, 1);
});

test('JSON конфига защищён от закрытия script и разбирается обратно', () => {
  const dangerous = base();
  dangerous.business.name = 'X</script><script>alert(1)</script>';
  const html = renderWidget(dangerous);
  const match = html.match(/<script type="application\/json" class="bw__config">([\s\S]*?)<\/script>/);
  assert.ok(match, 'не найден JSON конфига');
  assert.ok(match[1].includes('\\u003c'));
  assert.ok(!match[1].includes('</script>'));
  const parsed = JSON.parse(match[1]);
  assert.equal(parsed.business.name, dangerous.business.name);
});

test('jsonForScript и escapeHtml экранируют спецсимволы', () => {
  assert.equal(escapeHtml('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  const encoded = jsonForScript({ value: '</script>&\u2028' });
  assert.ok(encoded.includes('\\u003c/script\\u003e'));
  assert.ok(encoded.includes('\\u0026'));
  assert.ok(encoded.includes('\\u2028'));
  assert.equal(JSON.parse(encoded).value, '</script>&\u2028');
});

test('отдаёт демо-страницу с локальными css и js', () => {
  const config = base();
  const page = renderDemoPage(config, renderWidget(config));
  assert.match(page, /^<!doctype html>/);
  assert.match(page, /<html lang="ru">/);
  assert.match(page, /<link rel="stylesheet" href="\.\/widget\.css">/);
  assert.match(page, /<script src="\.\/widget\.js" defer><\/script>/);
  assert.match(page, /data-bw/);
  assert.doesNotMatch(page, /https?:\/\//);
});

test('название бизнеса в демо экранируется', () => {
  const config = base();
  config.business.name = '<script>alert(1)</script>';
  const page = renderDemoPage(config, renderWidget(config));
  assert.doesNotMatch(page, /<title>.*<script>alert/);
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});
