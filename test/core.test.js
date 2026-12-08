import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig } from '../src/config.js';
import {
  buildChannelTarget,
  buildEndpointPayload,
  buildMailtoUrl,
  buildSummary,
  buildTelegramUrl,
  buildWhatsappUrl,
  formatRuDate,
  isHoneypotFilled,
  isIsoDate,
  isValidPhone,
  normalizeWhatsappPhone,
  successMessage,
  validateBooking
} from '../src/core.js';

const NOW = new Date(2026, 11, 1, 9, 0, 0);

function config() {
  return normalizeConfig({
    business: { name: 'Салон «Тихий свет»' },
    services: [
      { id: 'cut', name: 'Стрижка', price: '2 500 ₽', duration: '60 мин' },
      { id: 'color', name: 'Окрашивание', price: 'от 6 000 ₽' }
    ],
    schedule: {
      days: 14,
      slotStart: '10:00',
      slotEnd: '19:00',
      slotStep: 30,
      closedWeekdays: [0]
    },
    channels: {
      telegram: { enabled: true, username: 'tihoisvet' },
      whatsapp: { enabled: true, phone: '+7 (999) 000-00-00' },
      mailto: { enabled: true, email: 'hello@example.com' },
      endpoint: { enabled: true, url: 'https://leads.example.com/api' }
    },
    consent: { required: true, text: 'Согласен' }
  });
}

function fields(overrides) {
  return Object.assign({
    service: 'cut',
    date: '2026-12-02',
    time: '14:30',
    name: 'Анна',
    phone: '+7 (999) 000-00-00',
    comment: '',
    company: '',
    channel: 'telegram',
    consent: true
  }, overrides || {});
}

test('валидирует корректную заявку', () => {
  const result = validateBooking(fields(), config(), NOW);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, {});
});

test('показывает ошибки обязательных полей', () => {
  const result = validateBooking({}, config(), NOW);
  assert.equal(result.ok, false);
  for (const key of ['service', 'date', 'time', 'name', 'phone', 'consent', 'channel']) {
    assert.ok(result.errors[key], 'нет ошибки для ' + key);
  }
});

test('проверяет телефон и дату', () => {
  assert.equal(isValidPhone('+7 (999) 000-00-00'), true);
  assert.equal(isValidPhone('8 999 000 00 00'), true);
  assert.equal(isValidPhone('12345'), false);

  assert.equal(isIsoDate('2026-12-02'), true);
  assert.equal(isIsoDate('2026-02-30'), false);
  assert.equal(isIsoDate('02.12.2026'), false);

  assert.match(validateBooking(fields({ date: '2026-11-30' }), config(), NOW).errors.date, /прошла/);
  assert.match(validateBooking(fields({ date: '2026-12-20' }), config(), NOW).errors.date, /14 дней/);
  assert.match(validateBooking(fields({ date: '2026-12-06' }), config(), NOW).errors.date, /не принимаем/);
  assert.match(validateBooking(fields({ time: '14:15' }), config(), NOW).errors.time, /из списка/);
});

test('не даёт выбрать прошедшее время на сегодня', () => {
  const result = validateBooking(
    fields({ date: '2026-12-01', time: '10:00' }),
    config(),
    new Date(2026, 11, 1, 15, 0, 0)
  );
  assert.match(result.errors.time, /уже прошло/);
});

test('проверяет длину имени и комментария', () => {
  assert.match(validateBooking(fields({ name: 'А' }), config(), NOW).errors.name, /2 символов/);
  assert.match(validateBooking(fields({ name: 'А'.repeat(81) }), config(), NOW).errors.name, /80/);
  assert.match(validateBooking(fields({ comment: 'x'.repeat(501) }), config(), NOW).errors.comment, /500/);
});

test('проверяет согласие и доступность канала', () => {
  assert.match(validateBooking(fields({ consent: false }), config(), NOW).errors.consent, /согласие/);
  assert.match(validateBooking(fields({ channel: 'fax' }), config(), NOW).errors.channel, /способ/);
});

test('строит текст заявки без honeypot', () => {
  const summary = buildSummary(fields({ comment: 'Без резкого запаха', company: 'spam' }), config());
  assert.match(summary, /Новая заявка на запись/);
  assert.match(summary, /Стрижка — 2 500 ₽ · 60 мин/);
  assert.match(summary, /Дата: 02\.12\.2026/);
  assert.match(summary, /Время: 14:30/);
  assert.match(summary, /Имя: Анна/);
  assert.match(summary, /Телефон: \+7 \(999\) 000-00-00/);
  assert.match(summary, /Комментарий: Без резкого запаха/);
  assert.doesNotMatch(summary, /spam/);
});

test('Telegram deep link кодирует сообщение', () => {
  const url = buildTelegramUrl(fields(), config());
  assert.ok(url.startsWith('https://t.me/tihoisvet?text='));
  const text = decodeURIComponent(url.split('?text=')[1]);
  assert.match(text, /Стрижка/);
  assert.match(text, /Анна/);
});

test('WhatsApp нормализует российский номер', () => {
  assert.equal(normalizeWhatsappPhone('8 (999) 000-00-00'), '79990000000');
  assert.equal(normalizeWhatsappPhone('+7 999 000-00-00'), '79990000000');
  const url = buildWhatsappUrl(fields(), config());
  assert.ok(url.startsWith('https://wa.me/79990000000?text='));
});

test('mailto кодирует тему и тело', () => {
  const url = buildMailtoUrl(fields(), config());
  assert.ok(url.startsWith('mailto:hello@example.com?subject='));
  assert.match(url, /%D0%97%D0%B0%D1%8F%D0%B2%D0%BA%D0%B0/);
  assert.ok(!url.includes('\n'));
  const body = decodeURIComponent(url.split('&body=')[1]);
  assert.match(body, /Окрашивание|Стрижка/);
});

test('endpoint получает JSON с заявкой', () => {
  const target = buildChannelTarget('endpoint', fields(), config(), NOW);
  assert.equal(target.kind, 'endpoint');
  assert.equal(target.url, 'https://leads.example.com/api');
  assert.equal(target.body.type, 'booking');
  assert.equal(target.body.service.id, 'cut');
  assert.equal(target.body.createdAt, NOW.toISOString());
  assert.match(target.body.message, /Новая заявка/);

  const payload = buildEndpointPayload(fields({ comment: 'тест' }), config(), NOW);
  assert.equal(payload.business, 'Салон «Тихий свет»');
  assert.equal(payload.comment, 'тест');
});

test('выбирает kind для URL-каналов и отвергает неизвестный', () => {
  for (const channel of ['telegram', 'whatsapp', 'mailto']) {
    assert.equal(buildChannelTarget(channel, fields({ channel }), config(), NOW).kind, 'url');
  }
  assert.throws(() => buildChannelTarget('carrier-pigeon', fields(), config(), NOW), /Unknown channel/);
});

test('honeypot и сообщения об успехе', () => {
  assert.equal(isHoneypotFilled(''), false);
  assert.equal(isHoneypotFilled('   '), false);
  assert.equal(isHoneypotFilled('bot'), true);
  assert.match(successMessage('endpoint', config()), /Заявка отправлена/);
  assert.match(successMessage('telegram', config()), /Telegram/);
  assert.match(successMessage('whatsapp', config()), /WhatsApp/);
  assert.match(successMessage('mailto', config()), /почту/);
});

test('форматирует дату по-русски', () => {
  assert.equal(formatRuDate('2026-12-02'), '02.12.2026');
  assert.equal(formatRuDate('мусор'), 'мусор');
});
