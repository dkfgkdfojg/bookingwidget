export function asText(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

export function digitsOnly(value) {
  return asText(value).replace(/\D+/g, '');
}

export function normalizeWhatsappPhone(value) {
  let digits = digitsOnly(value);
  if (digits.length === 11 && digits.charAt(0) === '8') {
    digits = '7' + digits.slice(1);
  }
  return digits;
}

export function isValidPhone(value) {
  const digits = digitsOnly(value);
  return digits.length >= 10 && digits.length <= 15;
}

export function isIsoDate(value) {
  const raw = asText(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const date = new Date(raw + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === raw;
}

export function toIsoDate(date) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return year + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
}

function utcDay(value) {
  const parts = value.split('-').map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

export function weekdayOf(value) {
  return new Date(utcDay(value)).getUTCDay();
}

export function daysFrom(value, todayIso) {
  return Math.round((utcDay(value) - utcDay(todayIso)) / 86400000);
}

export function minutesOf(value) {
  if (!/^\d{2}:\d{2}$/.test(asText(value))) return -1;
  const parts = asText(value).split(':').map(Number);
  if (parts[0] > 23 || parts[1] > 59) return -1;
  return parts[0] * 60 + parts[1];
}

export function formatRuDate(value) {
  if (!isIsoDate(value)) return asText(value);
  const parts = value.split('-');
  return parts[2] + '.' + parts[1] + '.' + parts[0];
}

export function isChannelEnabled(channel, config) {
  const channels = (config && config.channels) || {};
  return Boolean(channels[channel] && channels[channel].enabled);
}

export function validateBooking(fields, config, now) {
  const input = fields || {};
  const cfg = config || {};
  const errors = {};
  const current = now || new Date();
  const today = toIsoDate(current);
  const nowMinutes = current.getHours() * 60 + current.getMinutes();

  const services = cfg.services || [];
  const service = services.find(function (item) {
    return item.id === asText(input.service);
  });
  if (!service) errors.service = 'Выберите услугу.';

  const name = asText(input.name).trim();
  if (name.length < 2) errors.name = 'Укажите имя, не короче 2 символов.';
  else if (name.length > 80) errors.name = 'Имя не длиннее 80 символов.';

  if (!isValidPhone(input.phone)) {
    errors.phone = 'Укажите телефон из 10–15 цифр.';
  }

  const comment = asText(input.comment).trim();
  if (comment.length > 500) errors.comment = 'Комментарий не длиннее 500 символов.';

  const date = asText(input.date).trim();
  const schedule = cfg.schedule || {};
  const horizon = Number.isInteger(schedule.days) ? schedule.days : 14;
  if (!isIsoDate(date)) {
    errors.date = 'Выберите дату.';
  } else {
    const shift = daysFrom(date, today);
    if (shift < 0) {
      errors.date = 'Дата уже прошла.';
    } else if (shift >= horizon) {
      errors.date = 'Выберите дату в пределах ' + horizon + ' дней.';
    } else if ((schedule.closedWeekdays || []).indexOf(weekdayOf(date)) !== -1) {
      errors.date = 'В этот день мы не принимаем.';
    }
  }

  const time = asText(input.time).trim();
  const slots = schedule.slots || [];
  if (!time) {
    errors.time = 'Выберите время.';
  } else if (slots.indexOf(time) === -1) {
    errors.time = 'Выберите время из списка.';
  } else if (!errors.date && date === today && minutesOf(time) <= nowMinutes) {
    errors.time = 'Это время уже прошло.';
  }

  if (cfg.consent && cfg.consent.required && !input.consent) {
    errors.consent = 'Подтвердите согласие на обработку данных.';
  }

  if (!isChannelEnabled(input.channel, cfg)) {
    errors.channel = 'Выберите способ отправки.';
  }

  return { ok: Object.keys(errors).length === 0, errors: errors };
}

export function serviceLabel(service) {
  const name = asText(service && service.name).trim();
  const price = asText(service && service.price).trim();
  const duration = asText(service && service.duration).trim();
  const tail = [price, duration].filter(Boolean).join(' · ');
  return tail ? name + ' — ' + tail : name;
}

export function buildSummary(fields, config) {
  const cfg = config || {};
  const input = fields || {};
  const service = (cfg.services || []).find(function (item) {
    return item.id === asText(input.service);
  });

  const lines = [
    'Новая заявка на запись',
    '',
    'Услуга: ' + (service ? serviceLabel(service) : asText(input.service)),
    'Дата: ' + formatRuDate(input.date),
    'Время: ' + asText(input.time),
    'Имя: ' + asText(input.name).trim(),
    'Телефон: ' + asText(input.phone).trim()
  ];

  const comment = asText(input.comment).trim();
  if (comment) lines.push('Комментарий: ' + comment);
  const business = asText(cfg.business && cfg.business.name).trim();
  if (business) {
    lines.push('', 'Источник: ' + business);
  }
  return lines.join('\n');
}

export function buildTelegramUrl(fields, config) {
  const username = asText(config.channels.telegram.username).replace(/^@/, '');
  return 'https://t.me/' + username + '?text=' + encodeURIComponent(buildSummary(fields, config));
}

export function buildWhatsappUrl(fields, config) {
  const number = normalizeWhatsappPhone(
    config.channels.whatsapp.number || config.channels.whatsapp.phone
  );
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(buildSummary(fields, config));
}

export function buildMailtoUrl(fields, config) {
  const email = asText(config.channels.mailto.email).trim();
  const business = asText(config.business && config.business.name).trim();
  const subject = 'Заявка на запись' + (business ? ' — ' + business : '');
  return 'mailto:' + email +
    '?subject=' + encodeURIComponent(subject) +
    '&body=' + encodeURIComponent(buildSummary(fields, config));
}

export function buildEndpointPayload(fields, config, now) {
  const cfg = config || {};
  const input = fields || {};
  const service = (cfg.services || []).find(function (item) {
    return item.id === asText(input.service);
  });
  return {
    type: 'booking',
    business: asText(cfg.business && cfg.business.name).trim(),
    service: service ? { id: service.id, name: service.name } : { id: asText(input.service), name: asText(input.service) },
    date: asText(input.date),
    time: asText(input.time),
    name: asText(input.name).trim(),
    phone: asText(input.phone).trim(),
    comment: asText(input.comment).trim(),
    message: buildSummary(input, cfg),
    createdAt: (now || new Date()).toISOString()
  };
}

export function buildChannelTarget(channel, fields, config, now) {
  if (channel === 'telegram') {
    return { kind: 'url', url: buildTelegramUrl(fields, config) };
  }
  if (channel === 'whatsapp') {
    return { kind: 'url', url: buildWhatsappUrl(fields, config) };
  }
  if (channel === 'mailto') {
    return { kind: 'url', url: buildMailtoUrl(fields, config) };
  }
  if (channel === 'endpoint') {
    return {
      kind: 'endpoint',
      url: config.channels.endpoint.url,
      body: buildEndpointPayload(fields, config, now)
    };
  }
  throw new Error('Unknown channel: ' + asText(channel));
}

export function successMessage(channel, config) {
  const business = asText(config && config.business && config.business.name).trim();
  if (channel === 'telegram') return 'Открыли Telegram — отправьте готовое сообщение.';
  if (channel === 'whatsapp') return 'Открыли WhatsApp — отправьте готовое сообщение.';
  if (channel === 'mailto') return 'Открыли почту — отправьте письмо.';
  return 'Спасибо! Заявка отправлена.' +
    (business ? ' ' + business + '.' : '') +
    ' Мы свяжемся с вами.';
}

export function isHoneypotFilled(value) {
  return asText(value).trim().length > 0;
}
