import { readFile } from 'node:fs/promises';
import {
  asText,
  digitsOnly,
  minutesOf,
  normalizeWhatsappPhone
} from './core.js';

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

const CHANNELS = ['telegram', 'whatsapp', 'mailto', 'endpoint'];
const CHANNEL_LABELS = {
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  mailto: 'Почта',
  endpoint: 'Форма на сайте'
};

function expectObject(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ConfigError(path + ' должен быть объектом.');
  }
  return value;
}

function text(value, path, max) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new ConfigError(path + ' должен быть строкой.');
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ConfigError(path + ' длиннее ' + max + ' символов.');
  return trimmed;
}

function requiredText(value, path, max) {
  const result = text(value, path, max);
  if (!result) throw new ConfigError(path + ' обязателен.');
  return result;
}

function integer(value, path, min, max, fallback) {
  if (value === undefined || value === null) return fallback;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ConfigError(path + ' должен быть целым числом от ' + min + ' до ' + max + '.');
  }
  return value;
}

function clock(value, path, fallback) {
  const result = text(value, path, 5) || fallback;
  if (minutesOf(result) < 0) throw new ConfigError(path + ' должен быть в формате ЧЧ:ММ.');
  return result;
}

function color(value, path, fallback) {
  const result = text(value, path, 7);
  if (!result) return fallback;
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(result)) {
    throw new ConfigError(path + ' должен быть цветом вида #rgb или #rrggbb.');
  }
  return result;
}

function safeLink(value, path) {
  const result = text(value, path, 500);
  if (!result) return '';
  if (/[\u0000-\u001f\u007f]/.test(result)) {
    throw new ConfigError(path + ' содержит недопустимые символы.');
  }
  if (result.startsWith('//')) {
    throw new ConfigError(path + ' не должен быть protocol-relative ссылкой.');
  }
  if (result.startsWith('#') || result.startsWith('/')) return result;
  if (/^https?:\/\//i.test(result)) return result;
  throw new ConfigError(path + ' должен начинаться с http(s)://, / или #.');
}

function endpointUrl(value) {
  const result = text(value, 'channels.endpoint.url', 500);
  if (!result) throw new ConfigError('channels.endpoint.url обязателен.');
  if (/[\u0000-\u001f\u007f]/.test(result)) {
    throw new ConfigError('channels.endpoint.url содержит недопустимые символы.');
  }
  let parsed;
  try {
    parsed = new URL(result);
  } catch {
    throw new ConfigError('channels.endpoint.url должен быть корректным URL.');
  }
  const local = parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && local)) {
    throw new ConfigError('channels.endpoint.url должен использовать https.');
  }
  if (parsed.username || parsed.password) {
    throw new ConfigError('channels.endpoint.url не должен содержать логин и пароль.');
  }
  return parsed.toString();
}

function scheduleFrom(raw) {
  const schedule = expectObject(raw || {}, 'schedule');
  const days = integer(schedule.days, 'schedule.days', 1, 90, 14);
  const slotStep = integer(schedule.slotStep, 'schedule.slotStep', 5, 240, 30);
  const slotStart = clock(schedule.slotStart, 'schedule.slotStart', '10:00');
  const slotEnd = clock(schedule.slotEnd, 'schedule.slotEnd', '19:00');
  if (minutesOf(slotStart) >= minutesOf(slotEnd)) {
    throw new ConfigError('schedule.slotStart должен быть раньше schedule.slotEnd.');
  }

  const closedWeekdays = [];
  if (schedule.closedWeekdays !== undefined) {
    if (!Array.isArray(schedule.closedWeekdays)) {
      throw new ConfigError('schedule.closedWeekdays должен быть массивом.');
    }
    for (const day of schedule.closedWeekdays) {
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        throw new ConfigError('schedule.closedWeekdays: день недели от 0 до 6.');
      }
      if (!closedWeekdays.includes(day)) closedWeekdays.push(day);
    }
  }

  if (slotStep > minutesOf(slotEnd) - minutesOf(slotStart)) {
    throw new ConfigError('schedule.slotStep больше окна расписания.');
  }

  const slots = [];
  for (let minute = minutesOf(slotStart); minute < minutesOf(slotEnd); minute += slotStep) {
    const hours = Math.floor(minute / 60);
    const mins = minute % 60;
    slots.push((hours < 10 ? '0' : '') + hours + ':' + (mins < 10 ? '0' : '') + mins);
  }
  if (slots.length === 0) {
    throw new ConfigError('schedule не создаёт ни одного слота.');
  }

  return { days, slotStart, slotEnd, slotStep, closedWeekdays, slots };
}

function channelsFrom(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const channels = {};

  const telegram = source.telegram && typeof source.telegram === 'object' ? source.telegram : {};
  const telegramEnabled = Boolean(telegram.enabled);
  let username = text(telegram.username, 'channels.telegram.username', 40).replace(/^@/, '');
  if (telegramEnabled) {
    if (!/^[A-Za-z0-9_]{5,32}$/.test(username)) {
      throw new ConfigError('channels.telegram.username: 5–32 латинских буквы, цифры или _.');
    }
  }
  channels.telegram = {
    enabled: telegramEnabled,
    username,
    label: text(telegram.label, 'channels.telegram.label', 40) || CHANNEL_LABELS.telegram
  };

  const whatsapp = source.whatsapp && typeof source.whatsapp === 'object' ? source.whatsapp : {};
  const whatsappEnabled = Boolean(whatsapp.enabled);
  const whatsappPhone = text(whatsapp.phone, 'channels.whatsapp.phone', 40);
  if (whatsappEnabled) {
    const digits = digitsOnly(whatsappPhone);
    if (digits.length < 10 || digits.length > 15) {
      throw new ConfigError('channels.whatsapp.phone: телефон из 10–15 цифр.');
    }
  }
  channels.whatsapp = {
    enabled: whatsappEnabled,
    phone: whatsappPhone,
    number: normalizeWhatsappPhone(whatsappPhone),
    label: text(whatsapp.label, 'channels.whatsapp.label', 40) || CHANNEL_LABELS.whatsapp
  };

  const mailto = source.mailto && typeof source.mailto === 'object' ? source.mailto : {};
  const mailtoEnabled = Boolean(mailto.enabled);
  const email = text(mailto.email, 'channels.mailto.email', 200);
  if (mailtoEnabled && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    throw new ConfigError('channels.mailto.email: укажите корректный адрес.');
  }
  channels.mailto = {
    enabled: mailtoEnabled,
    email,
    label: text(mailto.label, 'channels.mailto.label', 40) || CHANNEL_LABELS.mailto
  };

  const endpoint = source.endpoint && typeof source.endpoint === 'object' ? source.endpoint : {};
  const endpointEnabled = Boolean(endpoint.enabled);
  const url = endpointEnabled ? endpointUrl(endpoint.url) : '';
  channels.endpoint = {
    enabled: endpointEnabled,
    url,
    label: text(endpoint.label, 'channels.endpoint.label', 40) || CHANNEL_LABELS.endpoint
  };

  return channels;
}

export function normalizeConfig(raw) {
  const source = expectObject(raw, 'config');
  const id = text(source.id, 'id', 40) || 'bw';
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id)) {
    throw new ConfigError('id должен начинаться с латинской буквы и содержать a-z, 0-9 или дефис.');
  }

  const businessSource = expectObject(source.business, 'business');
  const business = {
    name: requiredText(businessSource.name, 'business.name', 120),
    headline: text(businessSource.headline, 'business.headline', 120) || 'Записаться онлайн',
    description: text(businessSource.description, 'business.description', 300),
    address: text(businessSource.address, 'business.address', 200),
    phone: text(businessSource.phone, 'business.phone', 40)
  };

  if (!Array.isArray(source.services) || source.services.length === 0) {
    throw new ConfigError('services должен быть непустым массивом.');
  }
  if (source.services.length > 50) {
    throw new ConfigError('services: не больше 50 услуг.');
  }
  const seen = new Set();
  const services = source.services.map(function (item, index) {
    const service = expectObject(item, 'services[' + index + ']');
    const name = requiredText(service.name, 'services[' + index + '].name', 120);
    const serviceId = text(service.id, 'services[' + index + '].id', 40) || 'service-' + (index + 1);
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(serviceId)) {
      throw new ConfigError('services[' + index + '].id: разрешены a-z, 0-9, _ и -.');
    }
    if (seen.has(serviceId)) {
      throw new ConfigError('services: повторяющийся id «' + serviceId + '».');
    }
    seen.add(serviceId);
    return {
      id: serviceId,
      name,
      duration: text(service.duration, 'services[' + index + '].duration', 40),
      price: text(service.price, 'services[' + index + '].price', 40)
    };
  });

  const schedule = scheduleFrom(source.schedule);
  const channels = channelsFrom(source.channels);
  const enabled = CHANNELS.filter(function (key) {
    return channels[key].enabled;
  });
  if (enabled.length === 0) {
    throw new ConfigError('Включите хотя бы один канал отправки.');
  }
  const requested = text(source.defaultChannel, 'defaultChannel', 20);
  const defaultChannel = enabled.includes(requested) ? requested : enabled[0];

  const consentSource = source.consent && typeof source.consent === 'object' ? source.consent : {};
  const consent = {
    required: consentSource.required === undefined ? true : Boolean(consentSource.required),
    text: text(consentSource.text, 'consent.text', 200) || 'Согласен на обработку персональных данных',
    url: safeLink(consentSource.url, 'consent.url')
  };

  const themeSource = source.theme && typeof source.theme === 'object' ? source.theme : {};

  return {
    id,
    business,
    services,
    schedule,
    channels,
    channelOrder: enabled,
    defaultChannel,
    consent,
    theme: {
      accent: color(themeSource.accent, 'theme.accent', '#8a3f2a'),
      accentText: color(themeSource.accentText, 'theme.accentText', '#ffffff')
    }
  };
}

export async function loadConfig(filePath) {
  let rawText;
  try {
    rawText = await readFile(filePath, 'utf8');
  } catch (error) {
    throw new ConfigError('Не удалось прочитать ' + filePath + ': ' + error.message);
  }
  let raw;
  try {
    raw = JSON.parse(rawText);
  } catch (error) {
    throw new ConfigError(filePath + ': некорректный JSON — ' + error.message);
  }
  return normalizeConfig(raw);
}
