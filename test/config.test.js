import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, loadConfig, normalizeConfig } from '../src/config.js';

function base() {
  return {
    business: { name: 'Салон' },
    services: [{ id: 'cut', name: 'Стрижка' }],
    channels: { telegram: { enabled: true, username: 'salon_test' } },
    schedule: { slotStart: '10:00', slotEnd: '12:00', slotStep: 30 }
  };
}

test('нормализует минимальный конфиг и значения по умолчанию', () => {
  const config = normalizeConfig(base());
  assert.equal(config.id, 'bw');
  assert.equal(config.business.headline, 'Записаться онлайн');
  assert.equal(config.schedule.days, 14);
  assert.deepEqual(config.schedule.slots, ['10:00', '10:30', '11:00', '11:30']);
  assert.equal(config.defaultChannel, 'telegram');
  assert.deepEqual(config.channelOrder, ['telegram']);
  assert.equal(config.consent.required, true);
  assert.equal(config.theme.accent, '#8a3f2a');
});

test('создаёт id услуг, если их нет, и сохраняет цену и длительность', () => {
  const raw = base();
  raw.services = [{ name: 'Первая' }, { name: 'Вторая', price: '100 ₽', duration: '1 ч' }];
  const config = normalizeConfig(raw);
  assert.equal(config.services[0].id, 'service-1');
  assert.equal(config.services[1].id, 'service-2');
  assert.equal(config.services[1].price, '100 ₽');
});

test('включает несколько каналов в стабильном порядке', () => {
  const raw = base();
  raw.channels.whatsapp = { enabled: true, phone: '8 999 000-00-00' };
  raw.channels.mailto = { enabled: true, email: 'box@example.com' };
  raw.channels.endpoint = { enabled: true, url: 'https://leads.example.com/api' };
  raw.defaultChannel = 'mailto';
  const config = normalizeConfig(raw);
  assert.deepEqual(config.channelOrder, ['telegram', 'whatsapp', 'mailto', 'endpoint']);
  assert.equal(config.defaultChannel, 'mailto');
  assert.equal(config.channels.whatsapp.number, '79990000000');
});

test('выбирает первый включённый канал, если defaultChannel выключен', () => {
  const raw = base();
  raw.channels.telegram.enabled = false;
  raw.channels.mailto = { enabled: true, email: 'box@example.com' };
  raw.defaultChannel = 'telegram';
  const config = normalizeConfig(raw);
  assert.equal(config.defaultChannel, 'mailto');
});

test('отклоняет конфиг без услуг и без каналов', () => {
  const noServices = base();
  noServices.services = [];
  assert.throws(() => normalizeConfig(noServices), ConfigError);

  const noChannels = base();
  noChannels.channels = { telegram: { enabled: false } };
  assert.throws(() => normalizeConfig(noChannels), /хотя бы один канал/);
});

test('отклоняет дубли и неверные id услуг', () => {
  const duplicate = base();
  duplicate.services = [{ name: 'A', id: 'same' }, { name: 'B', id: 'same' }];
  assert.throws(() => normalizeConfig(duplicate), /повторяющийся/);

  const badId = base();
  badId.services = [{ name: 'A', id: 'плохой id' }];
  assert.throws(() => normalizeConfig(badId), /services\[0\]\.id/);
});

test('проверяет username Telegram, телефон, email и endpoint', () => {
  const telegram = base();
  telegram.channels.telegram.username = 'bad name';
  assert.throws(() => normalizeConfig(telegram), /telegram\.username/);

  const whatsapp = base();
  whatsapp.channels.whatsapp = { enabled: true, phone: '123' };
  assert.throws(() => normalizeConfig(whatsapp), /whatsapp\.phone/);

  const mailto = base();
  mailto.channels.mailto = { enabled: true, email: 'not an email' };
  assert.throws(() => normalizeConfig(mailto), /mailto\.email/);

  const insecure = base();
  insecure.channels.endpoint = { enabled: true, url: 'http://example.com/lead' };
  assert.throws(() => normalizeConfig(insecure), /https/);

  const local = base();
  local.channels.endpoint = { enabled: true, url: 'http://127.0.0.1:8787/lead' };
  assert.equal(normalizeConfig(local).channels.endpoint.url, 'http://127.0.0.1:8787/lead');

  const credentials = base();
  credentials.channels.endpoint = { enabled: true, url: 'https://user:pass@example.com/lead' };
  assert.throws(() => normalizeConfig(credentials), /логин и пароль/);
});

test('отклоняет javascript: и protocol-relative ссылку согласия', () => {
  const raw = base();
  raw.consent = { url: 'javascript:alert(1)' };
  assert.throws(() => normalizeConfig(raw), /consent\.url/);

  const relative = base();
  relative.consent = { url: '//evil.example/privacy' };
  assert.throws(() => normalizeConfig(relative), /protocol-relative/);
});

test('проверяет расписание и дни недели', () => {
  const backwards = base();
  backwards.schedule.slotEnd = '09:00';
  assert.throws(() => normalizeConfig(backwards), /раньше/);

  const empty = base();
  empty.schedule.slotStep = 200;
  assert.throws(() => normalizeConfig(empty), /slotStep/);

  const weekday = base();
  weekday.schedule.closedWeekdays = [0, 7];
  assert.throws(() => normalizeConfig(weekday), /день недели/);

  const dedup = base();
  dedup.schedule.closedWeekdays = [0, 0, 6];
  assert.deepEqual(normalizeConfig(dedup).schedule.closedWeekdays, [0, 6]);
});

test('проверяет цвет темы', () => {
  const raw = base();
  raw.theme = { accent: 'red' };
  assert.throws(() => normalizeConfig(raw), /theme\.accent/);
});

test('loadConfig читает файл и сообщает об ошибках JSON', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bw-config-'));
  const good = join(dir, 'good.json');
  const bad = join(dir, 'bad.json');
  await writeFile(good, JSON.stringify(base()));
  await writeFile(bad, '{oops');

  const config = await loadConfig(good);
  assert.equal(config.business.name, 'Салон');
  await assert.rejects(() => loadConfig(bad), /некорректный JSON/);
  await assert.rejects(() => loadConfig(join(dir, 'missing.json')), /Не удалось прочитать/);
});
