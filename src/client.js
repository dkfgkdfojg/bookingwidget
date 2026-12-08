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
