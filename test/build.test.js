import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { build } from '../src/build.js';
import { ConfigError } from '../src/config.js';

const EXAMPLES = fileURLToPath(new URL('../examples/config.json', import.meta.url));

test('собирает четыре файла из примера конфига', async () => {
  const out = await mkdtemp(join(tmpdir(), 'bw-build-'));
  const result = await build(EXAMPLES, out);

  assert.equal(result.services, 2);
  assert.deepEqual(result.channels, ['telegram', 'mailto']);
  assert.deepEqual(result.files.sort(), ['index.html', 'widget.css', 'widget.html', 'widget.js']);

  const html = await readFile(join(out, 'widget.html'), 'utf8');
  const css = await readFile(join(out, 'widget.css'), 'utf8');
  const js = await readFile(join(out, 'widget.js'), 'utf8');
  const page = await readFile(join(out, 'index.html'), 'utf8');

  assert.match(html, /data-bw/);
  assert.match(html, /name="service"/);
  assert.match(html, /class="bw__config"/);
  assert.match(css, /\.bw \{/);
  assert.match(css, /--bw-accent: #1f5c4a/);
  assert.match(js, /BookingWidget — generated file/);
  assert.match(js, /function validateBooking/);
  assert.match(js, /function buildChannelTarget/);
  assert.match(page, /href="\.\/widget\.css"/);
  assert.match(page, /src="\.\/widget\.js"/);
});

test('клиентский бандл синтаксически корректен и без импортов', async () => {
  const out = await mkdtemp(join(tmpdir(), 'bw-build-'));
  await build(EXAMPLES, out);
  const js = await readFile(join(out, 'widget.js'), 'utf8');

  assert.doesNotThrow(() => new vm.Script(js));
  assert.doesNotMatch(js, /^\s*import\s/m);
  assert.doesNotMatch(js, /^\s*export\s/m);
  assert.doesNotMatch(js, /require\(/);
  assert.doesNotMatch(js, /innerHTML/);
  assert.doesNotMatch(js, /document\.write/);
  assert.doesNotMatch(js, /eval\(/);
});

test('сборка перезаписывает файлы и не зависит от текущей папки', async () => {
  const out = await mkdtemp(join(tmpdir(), 'bw-build-'));
  const first = await build(EXAMPLES, out);
  const second = await build(EXAMPLES, out);
  assert.equal(first.outDir, second.outDir);
  const css = await readFile(join(out, 'widget.css'), 'utf8');
  assert.ok(css.length > 1000);
});

test('ошибка конфига не оставляет частичную сборку молчаливой', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'bw-build-'));
  const bad = join(dir, 'bad.json');
  await writeFile(bad, JSON.stringify({ business: { name: 'X' }, services: [], channels: {} }));
  await assert.rejects(() => build(bad, join(dir, 'out')), ConfigError);
});
