/* BookingWidget — generated file. Edit src/core.js and src/client.js instead. */
(function () {
'use strict';
function asText(value) {
  if (value === null || value === undefined) return '';
  return typeof value === 'string' ? value : String(value);
}

function digitsOnly(value) {
  return asText(value).replace(/\D+/g, '');
}

function normalizeWhatsappPhone(value) {
  let digits = digitsOnly(value);
  if (digits.length === 11 && digits.charAt(0) === '8') {
    digits = '7' + digits.slice(1);
  }
  return digits;
}

function isValidPhone(value) {
  const digits = digitsOnly(value);
  return digits.length >= 10 && digits.length <= 15;
}

function isIsoDate(value) {
  const raw = asText(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const date = new Date(raw + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === raw;
}

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return year + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
}

function utcDay(value) {
  const parts = value.split('-').map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function weekdayOf(value) {
  return new Date(utcDay(value)).getUTCDay();
}

function daysFrom(value, todayIso) {
  return Math.round((utcDay(value) - utcDay(todayIso)) / 86400000);
}

function minutesOf(value) {
  if (!/^\d{2}:\d{2}$/.test(asText(value))) return -1;
  const parts = asText(value).split(':').map(Number);
  if (parts[0] > 23 || parts[1] > 59) return -1;
  return parts[0] * 60 + parts[1];
}

function formatRuDate(value) {
  if (!isIsoDate(value)) return asText(value);
  const parts = value.split('-');
  return parts[2] + '.' + parts[1] + '.' + parts[0];
}

function isChannelEnabled(channel, config) {
  const channels = (config && config.channels) || {};
  return Boolean(channels[channel] && channels[channel].enabled);
}

function validateBooking(fields, config, now) {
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

function serviceLabel(service) {
  const name = asText(service && service.name).trim();
  const price = asText(service && service.price).trim();
  const duration = asText(service && service.duration).trim();
  const tail = [price, duration].filter(Boolean).join(' · ');
  return tail ? name + ' — ' + tail : name;
}

function buildSummary(fields, config) {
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

function buildTelegramUrl(fields, config) {
  const username = asText(config.channels.telegram.username).replace(/^@/, '');
  return 'https://t.me/' + username + '?text=' + encodeURIComponent(buildSummary(fields, config));
}

function buildWhatsappUrl(fields, config) {
  const number = normalizeWhatsappPhone(
    config.channels.whatsapp.number || config.channels.whatsapp.phone
  );
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(buildSummary(fields, config));
}

function buildMailtoUrl(fields, config) {
  const email = asText(config.channels.mailto.email).trim();
  const business = asText(config.business && config.business.name).trim();
  const subject = 'Заявка на запись' + (business ? ' — ' + business : '');
  return 'mailto:' + email +
    '?subject=' + encodeURIComponent(subject) +
    '&body=' + encodeURIComponent(buildSummary(fields, config));
}

function buildEndpointPayload(fields, config, now) {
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

function buildChannelTarget(channel, fields, config, now) {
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

function successMessage(channel, config) {
  const business = asText(config && config.business && config.business.name).trim();
  if (channel === 'telegram') return 'Открыли Telegram — отправьте готовое сообщение.';
  if (channel === 'whatsapp') return 'Открыли WhatsApp — отправьте готовое сообщение.';
  if (channel === 'mailto') return 'Открыли почту — отправьте письмо.';
  return 'Спасибо! Заявка отправлена.' +
    (business ? ' ' + business + '.' : '') +
    ' Мы свяжемся с вами.';
}

function isHoneypotFilled(value) {
  return asText(value).trim().length > 0;
}

function bwIsoDate(date) {
  function pad(value) {
    return value < 10 ? '0' + value : String(value);
  }
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function bwInit(root) {
  var configNode = root.querySelector('script.bw__config');
  if (!configNode) return;

  var config;
  try {
    config = JSON.parse(configNode.textContent || '{}');
  } catch (error) {
    return;
  }

  var form = root.querySelector('form');
  var statusEl = root.querySelector('[data-bw-status]');
  var submitBtn = form ? form.querySelector('[type="submit"]') : null;
  if (!form || !statusEl || !submitBtn) return;

  var errorNodes = {};
  root.querySelectorAll('[data-bw-error-for]').forEach(function (node) {
    errorNodes[node.getAttribute('data-bw-error-for')] = node;
  });

  var dateInput = root.querySelector('[name="date"]');
  if (dateInput) {
    var today = new Date();
    var last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + config.schedule.days - 1);
    dateInput.min = bwIsoDate(today);
    dateInput.max = bwIsoDate(last);
  }

  function fieldValue(name) {
    var field = form.elements.namedItem(name);
    if (!field) return '';
    if (typeof field.value === 'string') return field.value;
    return '';
  }

  function hasConsent() {
    var field = form.elements.namedItem('consent');
    return Boolean(field && field.checked);
  }

  function readFields() {
    return {
      service: fieldValue('service'),
      date: fieldValue('date'),
      time: fieldValue('time'),
      name: fieldValue('name'),
      phone: fieldValue('phone'),
      comment: fieldValue('comment'),
      company: fieldValue('company'),
      channel: fieldValue('channel'),
      consent: hasConsent()
    };
  }

  function setStatus(text, state) {
    statusEl.textContent = text;
    if (state) statusEl.setAttribute('data-state', state);
    else statusEl.removeAttribute('data-state');
  }

  function clearFieldError(name) {
    var node = errorNodes[name];
    if (node) {
      node.textContent = '';
      node.hidden = true;
    }
    var field = form.elements.namedItem(name);
    if (field && typeof field.removeAttribute === 'function') {
      field.removeAttribute('aria-invalid');
    }
    if (statusEl.getAttribute('data-state') === 'error') {
      setStatus('', '');
    }
  }

  function clearErrors() {
    Object.keys(errorNodes).forEach(function (name) {
      errorNodes[name].textContent = '';
      errorNodes[name].hidden = true;
    });
    root.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
      field.removeAttribute('aria-invalid');
    });
  }

  function showErrors(errors) {
    var first = null;
    clearErrors();
    Object.keys(errors).forEach(function (name) {
      var node = errorNodes[name];
      if (node) {
        node.textContent = errors[name];
        node.hidden = false;
      }
      var field = form.elements.namedItem(name);
      if (field && typeof field.setAttribute === 'function') {
        field.setAttribute('aria-invalid', 'true');
        if (!first) first = field;
      } else if (!first) {
        first = form.querySelector('[name="' + name + '"]');
      }
    });
    setStatus('Проверьте поля формы.', 'error');
    if (first && typeof first.focus === 'function') {
      try {
        first.focus();
      } catch (error) {
        void error;
      }
    }
  }

  function openExternal(url) {
    var opened = null;
    try {
      opened = window.open(url, '_blank');
    } catch (error) {
      opened = null;
      void error;
    }
    if (opened) {
      try {
        opened.opener = null;
      } catch (error) {
        void error;
      }
      return;
    }
    window.location.href = url;
  }

  function sendEndpoint(target) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
    var options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(target.body),
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    };
    if (controller) options.signal = controller.signal;

    submitBtn.disabled = true;
    form.setAttribute('aria-busy', 'true');
    setStatus('Отправляем заявку…', 'loading');

    fetch(target.url, options)
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response;
      })
      .then(function () {
        form.reset();
        clearErrors();
        setStatus(successMessage('endpoint', config), 'success');
      })
      .catch(function () {
        setStatus('Не удалось отправить. Попробуйте Telegram, WhatsApp или почту.', 'error');
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
        submitBtn.disabled = false;
        form.removeAttribute('aria-busy');
      });
  }

  form.addEventListener('input', function (event) {
    if (event.target && event.target.name) clearFieldError(event.target.name);
  });

  form.addEventListener('change', function (event) {
    if (event.target && event.target.name) clearFieldError(event.target.name);
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;

    var fields = readFields();
    if (isHoneypotFilled(fields.company)) {
      form.reset();
      clearErrors();
      setStatus('Спасибо! Заявка отправлена.', 'success');
      return;
    }

    var result = validateBooking(fields, config);
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    clearErrors();

    var target;
    try {
      target = buildChannelTarget(fields.channel, fields, config);
    } catch (error) {
      setStatus('Этот способ отправки недоступен. Выберите другой.', 'error');
      return;
    }

    if (target.kind === 'endpoint') {
      sendEndpoint(target);
      return;
    }

    setStatus(successMessage(fields.channel, config), 'success');
    if (fields.channel === 'mailto') {
      window.location.href = target.url;
    } else {
      openExternal(target.url);
    }
  });
}

function bwStart() {
  var roots = document.querySelectorAll('[data-bw]');
  for (var index = 0; index < roots.length; index += 1) {
    bwInit(roots[index]);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bwStart, { once: true });
} else {
  bwStart();
}

})();
