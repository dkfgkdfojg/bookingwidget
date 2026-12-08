#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigError, loadConfig } from './config.js';
import { renderDemoPage, renderWidget } from './render.js';
import { scriptBundle, styleSheet } from './assets.js';

export async function build(configPath, outDir) {
  const config = await loadConfig(configPath);
  const fragment = renderWidget(config);
  const css = styleSheet(config);
  const js = await scriptBundle();
  const demo = renderDemoPage(config, fragment);

  await mkdir(outDir, { recursive: true });
  await Promise.all([
    writeFile(resolve(outDir, 'widget.html'), fragment, 'utf8'),
    writeFile(resolve(outDir, 'widget.css'), css, 'utf8'),
    writeFile(resolve(outDir, 'widget.js'), js, 'utf8'),
    writeFile(resolve(outDir, 'index.html'), demo, 'utf8')
  ]);

  return {
    outDir: resolve(outDir),
    files: ['widget.html', 'widget.css', 'widget.js', 'index.html'],
    services: config.services.length,
    channels: config.channelOrder
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 2) {
    console.error('Использование: node src/build.js [config.json] [out-dir]');
    process.exitCode = 1;
    return;
  }
  const configPath = args[0] || 'config.json';
  const outDir = args[1] || 'demo';

  try {
    const result = await build(configPath, outDir);
    console.log(
      'BookingWidget: услуг ' + result.services + ', каналов ' + result.channels.length +
      ' → ' + result.outDir
    );
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error('Ошибка конфигурации: ' + error.message);
    } else {
      console.error(error && error.stack ? error.stack : String(error));
    }
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
