import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.js';

const EXAMPLES = fileURLToPath(new URL('../examples/config.json', import.meta.url));

async function generated() {
  const out = await mkdtemp(join(tmpdir(), 'bw-static-'));
  await build(EXAMPLES, out);
  return {
    html: await readFile(join(out, 'widget.html'), 'utf8'),
    css: await readFile(join(out, 'widget.css'), 'utf8'),
    js: await readFile(join(out, 'widget.js'), 'utf8'),
    page: await readFile(join(out, 'index.html'), 'utf8')
  };
}

test('CSS изолирован и не тянет внешние ресурсы', async () => {
  const { css } = await generated();
  assert.match(css, /^\.bw,/);
  assert.match(css, /\.bw \{/);
  assert.doesNotMatch(css, /@import/);
  assert.doesNotMatch(css, /url\(\s*https?:/i);
  assert.doesNotMatch(css, /fonts\.googleapis/i);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.bw__hp/);
  assert.match(css, /\[hidden\]/);
});

test('демо и виджет используют только локальные css и js', async () => {
  const { html, page } = await generated();
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+href=/i);
  assert.doesNotMatch(page, /<script[^>]+src="https?:/i);
  assert.doesNotMatch(page, /<link[^>]+href="https?:/i);
  assert.doesNotMatch(page, /@import/i);
  assert.match(page, /src="\.\/widget\.js"/);
  assert.match(page, /href="\.\/widget\.css"/);
});

test('клиент не использует опасные DOM-практики', async () => {
  const { js } = await generated();
  assert.doesNotMatch(js, /innerHTML/);
  assert.doesNotMatch(js, /outerHTML/);
  assert.doesNotMatch(js, /insertAdjacentHTML/);
  assert.doesNotMatch(js, /document\.write/);
  assert.doesNotMatch(js, /eval\(/);
  assert.doesNotMatch(js, /new Function/);
  assert.doesNotMatch(js, /http:\/\//);
});

test('каналы используют только ожидаемые домены', async () => {
  const { js } = await generated();
  const urls = [...js.matchAll(/https:\/\/[A-Za-z0-9._-]+/g)].map((match) => match[0]);
  const allowed = new Set(['https://t.me', 'https://wa.me']);
  for (const url of urls) {
    assert.ok(allowed.has(url), 'неожиданный домен: ' + url);
  }
});

test('в HTML нет inline-обработчиков событий', async () => {
  const { html, page } = await generated();
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(page, /\son[a-z]+\s*=/i);
});

test('сборка экранирует вредоносный текст в статике', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bw-static-'));
  const configPath = join(dir, 'config.json');
  const out = join(dir, 'out');
  const config = {
    business: {
      name: 'X</script><script>alert(1)</script>',
      headline: '<img src=x onerror=alert(2)>'
    },
    services: [{ id: 'evil', name: '</option><script>alert(3)</script>' }],
    schedule: { slotStart: '10:00', slotEnd: '11:00', slotStep: 30 },
    channels: { telegram: { enabled: true, username: 'safe_name' } },
    consent: { required: true, text: '<svg onload=alert(4)>', url: '/privacy' }
  };
  await writeFile(configPath, JSON.stringify(config));
  await build(configPath, out);

  const html = await readFile(join(out, 'widget.html'), 'utf8');
  const page = await readFile(join(out, 'index.html'), 'utf8');
  for (const text of [html, page]) {
    assert.doesNotMatch(text, /<script>alert/);
    assert.doesNotMatch(text, /<img src=x/);
    assert.doesNotMatch(text, /<svg onload/);
  }
  assert.equal((html.match(/<\/script>/g) || []).length, 1);
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
});

test('лендинг статический, русский и адаптивный', async () => {
  const page = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');
  assert.match(page, /<html lang="ru">/);
  assert.match(page, /name="viewport"/);
  assert.match(page, /<main id="main">/);
  assert.match(page, /class="skip"/);
  assert.doesNotMatch(page, /<script/i);
  assert.doesNotMatch(page, /https?:\/\//i);
  assert.match(page, /@media \(min-width: 900px\)/);
});

test('в репозитории есть документация, лицензия и CI', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const security = await readFile(new URL('../SECURITY.md', import.meta.url), 'utf8');
  const license = await readFile(new URL('../LICENSE', import.meta.url), 'utf8');
  const ci = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

  assert.match(readme, /npm test/);
  assert.match(readme, /widget\.html/);
  assert.match(security, /Honeypot/);
  assert.match(license, /MIT License/);
  assert.match(ci, /npm test/);
  assert.match(ci, /node-version/);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
