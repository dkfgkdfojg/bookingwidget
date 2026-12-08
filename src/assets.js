import { readFile } from 'node:fs/promises';

const coreUrl = new URL('./core.js', import.meta.url);
const clientUrl = new URL('./client.js', import.meta.url);

function stripExports(source) {
  return source
    .replace(/^export\s+function\s+/gm, 'function ')
    .replace(/^export\s+/gm, '');
}

export async function scriptBundle() {
  const sources = await Promise.all([
    readFile(coreUrl, 'utf8'),
    readFile(clientUrl, 'utf8')
  ]);
  return [
    '/* BookingWidget — generated file. Edit src/core.js and src/client.js instead. */',
    '(function () {',
    "'use strict';",
    stripExports(sources[0]),
    sources[1],
    '})();',
    ''
  ].join('\n');
}

export function styleSheet(config) {
  const accent = config.theme.accent;
  const accentText = config.theme.accentText;
  return `.bw,
.bw * {
  box-sizing: border-box;
}

.bw {
  --bw-accent: ${accent};
  --bw-accent-text: ${accentText};
  --bw-ink: #28201b;
  --bw-muted: #6d6157;
  --bw-paper: #fffdf8;
  --bw-soft: #f4eee4;
  --bw-line: #ded2c2;
  --bw-error: #a82b22;
  --bw-success: #226b47;
  --bw-radius: 18px;
  position: relative;
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: clamp(20px, 4vw, 36px);
  color: var(--bw-ink);
  background:
    radial-gradient(120% 90% at 100% 0%, #f8f1e7 0%, transparent 55%),
    var(--bw-paper);
  border: 1px solid var(--bw-line);
  border-radius: var(--bw-radius);
  box-shadow: 0 18px 50px -30px rgba(55, 40, 28, .45);
  font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif;
  font-size: 16px;
  line-height: 1.5;
  text-align: left;
}

.bw__head {
  margin-bottom: 22px;
}

.bw__eyebrow {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .16em;
  text-transform: uppercase;
  color: var(--bw-accent);
}

.bw__title {
  margin: 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(24px, 4.4vw, 34px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -.01em;
}

.bw__lead {
  margin: 10px 0 0;
  max-width: 52ch;
  color: var(--bw-muted);
  font-size: 15px;
}

.bw__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.bw__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.bw__field--full {
  grid-column: 1 / -1;
}

.bw__label,
.bw__legend {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: .02em;
  color: var(--bw-ink);
}

.bw__optional {
  font-weight: 400;
  color: var(--bw-muted);
}

.bw__control {
  width: 100%;
  min-height: 48px;
  padding: 11px 13px;
  color: var(--bw-ink);
  background: #fff;
  border: 1px solid var(--bw-line);
  border-radius: 11px;
  font: inherit;
  font-size: 16px;
  line-height: 1.35;
}

.bw__control--area {
  min-height: 92px;
  resize: vertical;
}

.bw__control::placeholder {
  color: #9a8d80;
}

.bw__control:hover {
  border-color: #c3b3a1;
}

.bw__control:focus-visible,
.bw__channel-input:focus-visible,
.bw__check:focus-visible,
.bw__submit:focus-visible,
.bw__consent a:focus-visible {
  outline: 3px solid var(--bw-accent);
  outline: 3px solid color-mix(in srgb, var(--bw-accent) 55%, #fff);
  outline-offset: 2px;
}

.bw__control[aria-invalid="true"] {
  border-color: var(--bw-error);
  background: #fff9f7;
}

.bw__hint {
  margin: 0;
  color: var(--bw-muted);
  font-size: 12px;
}

.bw__error {
  margin: 0;
  color: var(--bw-error);
  font-size: 12.5px;
  font-weight: 600;
}

.bw__channels {
  margin: 20px 0 0;
  padding: 0;
  border: 0;
}

.bw__legend {
  padding: 0;
  margin-bottom: 9px;
}

.bw__channel-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.bw__channel {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 8px 13px;
  background: #fff;
  border: 1px solid var(--bw-line);
  border-radius: 999px;
  cursor: pointer;
  font-size: 14px;
  transition: border-color .15s ease, background-color .15s ease;
}

.bw__channel:hover {
  border-color: #b9a894;
}

.bw__channel:has(.bw__channel-input:checked) {
  border-color: var(--bw-accent);
  background: color-mix(in srgb, var(--bw-accent) 10%, #fff);
}

.bw__channel-input {
  margin: 0;
  accent-color: var(--bw-accent);
}

.bw__channel-label {
  white-space: nowrap;
}

.bw__hp {
  position: absolute !important;
  left: -10000px !important;
  top: auto !important;
  width: 1px !important;
  height: 1px !important;
  overflow: hidden !important;
}

.bw__consent {
  margin-top: 18px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 9px;
  align-items: start;
}

.bw__check {
  width: 18px;
  height: 18px;
  margin: 2px 0 0;
  accent-color: var(--bw-accent);
}

.bw__consent-label {
  font-size: 13px;
  color: var(--bw-muted);
  line-height: 1.45;
}

.bw__consent a {
  color: inherit;
  text-underline-offset: 2px;
}

.bw__consent .bw__error {
  grid-column: 2;
}

.bw__submit {
  width: 100%;
  min-height: 50px;
  margin-top: 20px;
  padding: 12px 20px;
  color: var(--bw-accent-text);
  background: var(--bw-accent);
  border: 1px solid transparent;
  border-radius: 12px;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: .01em;
  cursor: pointer;
  transition: filter .15s ease, transform .15s ease;
}

.bw__submit:hover {
  filter: brightness(1.08);
}

.bw__submit:active {
  transform: translateY(1px);
}

.bw__submit:disabled {
  cursor: wait;
  filter: grayscale(.25);
  opacity: .75;
}

.bw__status {
  min-height: 22px;
  margin: 12px 0 0;
  font-size: 14px;
}

.bw__status:empty {
  display: none;
}

.bw__status[data-state="error"] {
  padding: 10px 12px;
  color: var(--bw-error);
  background: #fdf1ef;
  border-left: 3px solid var(--bw-error);
  border-radius: 6px;
}

.bw__status[data-state="success"] {
  padding: 10px 12px;
  color: var(--bw-success);
  background: #eef7f1;
  border-left: 3px solid var(--bw-success);
  border-radius: 6px;
}

.bw__status[data-state="loading"] {
  padding: 10px 12px;
  color: var(--bw-muted);
  background: var(--bw-soft);
  border-left: 3px solid var(--bw-line);
  border-radius: 6px;
}

.bw__noscript {
  margin: 12px 0 0;
  color: var(--bw-error);
  font-size: 13px;
}

.bw [hidden] {
  display: none !important;
}

@media (max-width: 560px) {
  .bw__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .bw__channel-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .bw__channel {
    justify-content: center;
  }

  .bw__submit {
    position: sticky;
    bottom: 8px;
    box-shadow: 0 8px 24px -12px rgba(55, 40, 28, .55);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bw__channel,
  .bw__submit {
    transition: none;
  }
}
`;
}
