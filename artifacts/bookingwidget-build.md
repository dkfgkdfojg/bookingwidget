# BookingWidget — отчёт builder (#68)

Дата: 2026-12-01.
Проект: `/home/mesopfile/Projects/income/bookingwidget`.
Роль: `lab-builder`. Commit/push, публикация, сеть и npm-зависимости не
выполнялись.

## Что сделано

Встраиваемый виджет записи для статического сайта. Node.js 26, только
стандартная библиотека, ноль npm-зависимостей, ноль backend.

- Генератор `config.json → widget.html + widget.css + widget.js` и демо
  `index.html`.
- Поля: услуга, дата, время, имя, телефон, комментарий.
- Валидация: обязательные поля, телефон 10–15 цифр, горизонт дат, закрытые дни
  недели, слоты из расписания, прошедшее время, длина имени и комментария,
  согласие, доступность канала.
- Honeypot `company`: заполненная ловушка показывает успех и ничего не
  отправляет.
- Каналы:
  - Telegram deep link `https://t.me/<username>?text=…`;
  - WhatsApp `https://wa.me/<номер>?text=…`, нормализация `8… → 7…`;
  - `mailto:` с темой и телом;
  - endpoint: `fetch POST` JSON, таймаут 15 секунд, CORS/HTTPS на стороне
    получателя.
- Состояния `loading / success / error`, `role="status"`, `aria-live`,
  `aria-invalid`, `aria-describedby`, фокус на первом неверном поле.
- Доступность: подписи у всех полей, `fieldset/legend` для каналов, скрытая
  ловушка с `tabindex="-1"`, `:focus-visible`, `prefers-reduced-motion`.
- Адаптив: одна колонка на узком экране, две на широком; проверено 360 и
  1280 px.
- Экранирование конфига в HTML. JSON для клиента сериализуется с заменой
  `<`, `>`, `&`, U+2028/2029, поэтому `</script>` не закрывает блок.
- В рантайме нет `innerHTML`, `document.write`, `eval`, `new Function`.
- Валидатор конфига отвергает пустые услуги/каналы, дубли id, плохие
  username/телефон/email, `http://` endpoint вне localhost, логин/пароль в URL,
  `javascript:` в ссылке согласия, неверные слоты и цвета.
- README, SECURITY, MIT, CI, лендинг `docs/index.html`, демо и отчёт.

Во время браузерной проверки нашёлся и исправлен баг: после исправления формы
и успешной отправки у полей оставались старые `aria-invalid`/ошибки. Теперь
успешная валидация очищает ошибки перед отправкой.

## Файлы

```
bookingwidget/
├── src/
│   ├── build.js          CLI, запись четырёх файлов
│   ├── config.js         чтение, валидация, нормализация config.json
│   ├── render.js         HTML виджета и демо, экранирование
│   ├── assets.js         CSS и сборка клиентского бандла
│   ├── core.js           чистая логика: валидация, сообщения, каналы
│   └── client.js         DOM-обработчики, состояния, honeypot
├── test/
│   ├── config.test.js    11 тестов конфига
│   ├── core.test.js      14 тестов валидации и каналов
│   ├── render.test.js    8 тестов разметки и экранирования
│   ├── build.test.js     4 теста сборки и бандла
│   └── static.test.js    8 статических проверок
├── examples/config.json  второй пример
├── demo/                 сгенерированные widget.html/css/js и index.html
├── docs/index.html       лендинг
├── artifacts/bookingwidget-build.md
├── .github/workflows/ci.yml
├── config.json
├── package.json
├── README.md
├── SECURITY.md
├── LICENSE
└── .gitignore
```

Ключевые точки:

- конфиг и проверки: `src/config.js`;
- каналы и сообщения: `src/core.js`;
- разметка и экранирование: `src/render.js`;
- состояния формы: `src/client.js`;
- генерация CSS/JS: `src/assets.js`;
- сборка: `src/build.js`.

## Как запустить

```sh
cd /home/mesopfile/Projects/income/bookingwidget
npm test
npm run check
npm run build
```

Открыть `demo/index.html`. `npm install` не нужен.

Свой конфиг:

```sh
node src/build.js config.json demo
```

## Проверка

Фактически выполнено 2026-12-01.

### Тесты

```
$ node --version
v26.13.1

$ npm test
ℹ tests 45
ℹ suites 0
ℹ pass 45
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Покрыто:

- **конфиг** — значения по умолчанию, слоты, каналы, дубли id, username,
  телефон, email, endpoint, consent URL, расписание, цвета, `loadConfig`;
- **каналы** — Telegram, WhatsApp (`8→7`), mailto, endpoint payload, неизвестный
  канал, honeypot, сообщения успеха;
- **валидация** — пустая форма, телефон, ISO-дата, горизонт, закрытый день,
  недопустимое время, прошедшее время, длина полей, согласие, канал;
- **экранирование** — HTML, атрибуты, JSON в `<script>`, U+2028, обратный
  `JSON.parse`, вредоносные `</script>`, `<img onerror>`, `<svg onload>`;
- **сборка** — четыре файла, CSS-переменные, отсутствие импортов, синтаксис
  бандла через `vm.Script`, повторная сборка;
- **статика** — изолированный CSS, нет CDN/внешних шрифтов, нет
  `innerHTML`/`eval`, только домены `t.me`/`wa.me`, нет inline-обработчиков,
  лендинг, README/SECURITY/LICENSE/CI, отсутствие зависимостей.

### Синтаксис

```
$ npm run check
node --check src/build.js && … && node --check src/client.js
```

Код завершения `0`, ошибок нет.

### Сборка

```
$ npm run build
BookingWidget: услуг 4, каналов 4 → /home/mesopfile/Projects/income/bookingwidget/demo
```

`demo/widget.html` 8 626 Б, `demo/widget.css` 5 853 Б, `demo/widget.js`
15 206 Б, `demo/index.html` 11 484 Б.

### Браузер

Chromium 158.0.8127.88, headless, CDP, `file://…/demo/index.html`, встроенный
датчик дат и форма. Ошибок консоли/логгера: **0**.

| Проверка | Результат |
| --- | --- |
| Инициализация | 1 виджет, поля service/date/time/name/phone/comment/company/channel/consent |
| Подписи | все контролы с `label`, неразмеченных 0 |
| Дата | `min=2026-12-01`, `max=2026-12-21` (горизонт 21 день) |
| Каналы | telegram, whatsapp, mailto, endpoint |
| Статус | `role="status"`, `aria-live="polite"` |
| Пустая отправка | `state=error`, подсвечены service/date/time/name/phone/consent, «Выберите дату.» |
| Telegram | `state=success`, `https://t.me/tihoisvet?text=…`, `aria-invalid=0` |
| Endpoint | POST на `https://leads.example.com/api/booking`, JSON `type=booking`, услуга, дата, имя, телефон, `message`, `createdAt`; `state=success` |
| Honeypot | `window.open` не вызван, `state=success`, «Спасибо! Заявка отправлена.» |
| Мобильный 360 px | `scrollWidth=360`, виджет 324 px, одна колонка |
| Десктоп 1280 px | `scrollWidth=1280`, виджет 570 px, две колонки |

Для endpoint в браузере подменялся `fetch` (реальная сеть запрещена). Для
Telegram подменялся `window.open` и проверялся сформированный URL.

## Ограничения

- Backend отсутствует. Endpoint — внешний сервис; ему нужны HTTPS, CORS и
  собственная валидация/антиспам.
- Нет реальной занятости, часовых поясов, оплаты, SMS и подтверждения брони.
  Слоты одинаковые для каждого рабочего дня.
- Клиентская валидация и honeypot обходятся. Это удобство и фильтр, не граница
  безопасности.
- Telegram/WhatsApp открывают приложение с готовым текстом; отправку
  подтверждает человек.
- Нет тёмной темы, аналитики, cookies и localStorage.
- `color-mix` и `:has` используются для прогрессивного улучшения; в старых
  браузерах часть оформления деградирует, логика остаётся.
- Демо содержит вымышленные контакты и endpoint `example.com`; реальные
  сообщения не отправлялись.

## Непроверенное

- GitHub Actions CI не запускался: нет push и сети.
- Реальный endpoint/Leadbot, CORS, HTTPS и ответы внешнего сервиса не
  проверялись; проверен только сформированный запрос с подменённым `fetch`.
- Реальные Telegram, WhatsApp и почтовый клиент не открывались; проверены URL и
  подменённый `window.open`.
- Firefox, Safari, мобильные устройства и физические экраны не проверялись.
  Адаптив проверен эмуляцией Chromium 360/1280 px.
- Скринридеры NVDA/VoiceOver не запускались. Проверены подписи, `aria-live`,
  `aria-invalid`, `aria-describedby` и фокус логикой DOM.
- Визуальная оценка скриншотов человеком не выполнялась; среда не показывает
  изображения.
- Юридическая оценка согласия и 152-ФЗ не проводилась.
- Нагрузка, спам-атаки и поведение при тысячах заявок не тестировались.
