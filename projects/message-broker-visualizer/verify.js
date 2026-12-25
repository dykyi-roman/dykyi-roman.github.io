/* Checks what the browser would only show by accident: translations and matching rules.
   Run from this folder: node verify.js */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LANGS = ['en', 'ru', 'fr', 'de', 'es'];
const SCRIPTS = ['engine', 'rabbitmq', 'kafka', 'redis', 'app'];
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');

let failures = 0;
function check(what, problems) {
    if (problems.length) failures++;
    console.log(problems.length ? `FAIL ${what}\n     ${problems.join('\n     ')}` : `ok   ${what}`);
}

/* The broker files touch the DOM only when a mode starts, so they load in Node as they are */
const context = vm.createContext({ TextEncoder });
context.window = context;
SCRIPTS.filter(name => name !== 'app').forEach(name => vm.runInContext(read(`js/${name}.js`), context));
const MBV = context.MBV;

/* ===== Translations ===== */
const dict = Object.fromEntries(LANGS.map(lang => [lang, JSON.parse(read(`i18n/${lang}.json`))]));
const keys = Object.keys(dict.en);
const placeholders = text => (JSON.stringify(text).match(/\{[a-zA-Z]+\}/g) || []).sort().join(' ');

LANGS.slice(1).forEach(lang => {
    const own = Object.keys(dict[lang]);
    check(`${lang}: same keys as en`, [
        ...keys.filter(k => !own.includes(k)).map(k => 'missing ' + k),
        ...own.filter(k => !keys.includes(k)).map(k => 'extra ' + k),
    ]);
    check(`${lang}: same placeholders and list lengths as en`, keys.filter(k => k in dict[lang] && (
        placeholders(dict.en[k]) !== placeholders(dict[lang][k]) || (Array.isArray(dict.en[k]) && dict.en[k].length !== dict[lang][k].length))));
});

const code = SCRIPTS.map(name => read(`js/${name}.js`)).join('\n');
const html = read('index.html');
const modes = ['rabbitmq', 'kafka', 'redis'].flatMap(broker => MBV[broker].modes.map(mode => [broker, mode]));
const used = new Set([
    ...(code.match(/'(?:ui|rabbitmq|kafka|redis)\.[\w.-]+'/g) || []).map(s => s.slice(1, -1)).filter(k => !/[._]$/.test(k)),
    ...Array.from(html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g), m => m[1]),
    /* keys the code puts together from parts */
    ...modes.flatMap(([broker, mode]) => ['modes.label', 'modes.desc', 'details.principles', 'details.concepts']
        .map(part => part.split('.')).map(([group, field]) => `${broker}.${group}.${mode}.${field}`)),
    ...Array.from(code.matchAll(/MBV\.log\('([A-Z]+)'/g), m => 'ui.log.type.' + m[1]),
    ...['live', 'paused', 'error', 'ready', 'busy'].map(s => 'ui.status.' + s),
    ...['waiting', 'processing', 'replied', 'timeout'].map(s => 'rabbitmq.ui.rpc_' + s),
]);
check('every key the page uses is translated', [...used].filter(k => !keys.includes(k)));
check('every translation is used', keys.filter(k => !used.has(k)));
check('every mode has its object', modes.filter(([broker, mode]) => typeof MBV[broker][mode].init !== 'function').map(m => m.join('/')));

/* ===== Matching ===== */
const table = (fn, rows) => rows.filter(([a, b, want]) => fn(a, b) !== want).map(([a, b, want]) => `${a} ~ ${b} must be ${want}`);

check('RabbitMQ topic patterns', table(MBV.matchTopic, [
    ['orders.#', 'orders', true], ['orders.#', 'orders.eu.created', true], ['#', 'a.b.c', true],
    ['*.created', 'orders.created', true], ['*.created', 'orders.eu.created', false], ['orders.*', 'orders', false],
    ['#.created.#', 'created', true], ['#.created.#', 'a.b.created.c', true], ['a.#.b.#.c', 'a.x.b.y.z.c', true], ['a.#.b', 'a.c', false],
]));
check('Redis glob patterns', table(MBV.matchGlob, [
    ['chat:*', 'chat:room1', true], ['*', '', true], ['alert?', 'alerts', true], ['alert?', 'alert', false],
    ['h[ae]llo', 'hallo', true], ['h[^e]llo', 'hello', false], ['h[a-c]llo', 'hbllo', true], ['h[c-a]llo', 'hbllo', true],
    ['a\\*b', 'a*b', true], ['a\\*b', 'axb', false], ['a.c', 'abc', false], ['a*c*e', 'abcde', true], ['[', '[', true],
]));
/* Vectors from Kafka's own UtilsTest.testMurmur2 */
check('Kafka murmur2', table((text, _) => MBV.murmur2(text), [
    ['21', '', -973932308], ['foobar', '', -790332482], ['abc', '', 479470107],
    ['a-little-bit-long-string', '', -985981536], ['a-little-bit-longer-string', '', -1486304829],
    ['lkjh234lh9fiuh90y23oiuhsafujhadof229phr9h19h89h8', '', -58897971],
]));

process.exit(failures ? 1 : 0);
