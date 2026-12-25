/*
 * Checks the patterns without a browser:  node verify.js
 *
 * Every diagram is built by the real engine and its flow is walked step by step: each id a step or a
 * relation names must be in the markup, and no step may touch an object that does not exist yet.
 * Texts live in i18n/*.json and are repeated in the code as English fallbacks, so the two are compared,
 * and the five languages must hold the same keys in the same shape.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LANGS = ['en', 'ru', 'fr', 'de', 'es'];
const CODE_LANGS = ['php', 'go', 'python', 'rust'];
const RELATIONS = ['inherit', 'implement', 'compose', 'aggregate', 'depend', 'link'];
const STEP_FIELDS = ['elementId', 'label', 'description', 'descriptionKey', 'logType', 'spawnId', 'showId', 'hideId', 'values', 'arrowFromId', 'noArrowFromPrev'];

const errors = [];
function check(ok, where, message) { if (!ok) errors.push(where + ': ' + message); }
function read(file) { return fs.readFileSync(path.join(__dirname, file), 'utf8'); }
function list(value) { return value === undefined ? [] : [].concat(value); }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

/* ===== Texts ===== */
const texts = {};
LANGS.forEach(function(lang) {
    const own = JSON.parse(read('i18n/' + lang + '.json'));
    const ui = JSON.parse(read('../../resources/i18n/ui.' + lang + '.json'));
    texts[lang] = { own: own, all: Object.assign({}, ui, own) };
});

/* The same nesting, the same number of entries and no empty string anywhere */
function shape(value) {
    if (typeof value === 'string') return value.trim() ? (value.match(/\{\w+\}/g) || []).sort().join() : 'EMPTY';
    if (Array.isArray(value)) return value.map(shape);
    return Object.keys(value).sort().map(function(key) { return [key, shape(value[key])]; });
}
LANGS.forEach(function(lang) {
    const en = texts.en.all;
    const other = texts[lang].all;
    Object.keys(en).forEach(function(key) {
        check(key in other, lang, 'no key ' + key);
        if (key in other) check(same(shape(en[key]), shape(other[key])) && !JSON.stringify(shape(other[key])).includes('EMPTY'), lang, 'another shape or an empty text in ' + key);
    });
    Object.keys(other).forEach(function(key) { check(key in en, lang, 'extra key ' + key); });
});

const used = {};
function text(key, fallback, where) {
    used[key] = true;
    check(key in texts.en.all, where, 'no text ' + key);
    if (key in texts.en.all) check(same(texts.en.all[key], fallback), where, 'the fallback differs from en.json in ' + key);
}

/* ===== Code ===== */
let where = '';
const context = vm.createContext({
    document: {},
    I18N: { t: function(key, params, fallback) { text(key, fallback, where); return fallback; } }
});
context.window = context;
const scripts = read('index.html').match(/src="js\/[\w-]+\.js"/g).map(function(s) { return s.slice(8, -4); });
scripts.filter(function(name) { return name !== 'app'; }).forEach(function(name) {
    vm.runInContext(read('js/' + name + '.js'), context, { filename: name + '.js' });
});
const PV = context.PV;
check(PV.state && PV.state._runToken === 0, 'engine', 'a pattern has overwritten PV.state');

const patterns = scripts.filter(function(name) { return name !== 'app' && name !== 'engine'; });
const tabs = {};
read('js/app.js').replace(/\['([\w-]+)', '([\w ]+)'\]/g, function(match, id, name) { if (PV.patterns[id]) tabs[id] = name; });

/* ===== Diagrams ===== */
let modeCount = 0;
let stepCount = 0;

function checkMode(id, modeId) {
    const def = PV.patterns[id][modeId].def;
    where = id + '/' + modeId;
    const html = def.view(PV._viewHelpers(id));
    PV._renderLegend(html, def);

    const ids = (html.match(/ id="[^"]+"/g) || []).map(function(s) { return s.slice(5, -1); });
    check(new Set(ids).size === ids.length, where, 'an id is repeated: ' + ids.filter(function(x, i) { return ids.indexOf(x) !== i; }));
    const live = (html.match(/class="pv-live" id="[^"]+"/g) || []).map(function(s) { return s.slice(20, -1); });
    const visible = {};
    const seen = {};
    (html.match(/<div class="pv-object[^>]*>/g) || []).forEach(function(tag) {
        const objectId = tag.match(/ id="([^"]+)"/)[1];
        visible[objectId] = tag.includes('data-visible');
        seen[objectId] = visible[objectId];
    });
    function known(elementId, at) { check(ids.includes(elementId), at, 'no element ' + elementId); }
    function exists(elementId, at) { known(elementId, at); check(visible[elementId] !== false, at, elementId + ' does not exist yet'); }

    def.relations.forEach(function(relation) {
        known(relation[0], where);
        known(relation[1], where);
        check(RELATIONS.includes(relation[2]), where, 'unknown relation ' + relation[2]);
    });

    text(id + '.stepLabel.' + modeId, def.request, where);
    PV.patterns[id][modeId].steps().forEach(function(step, i) {
        const at = where + ' step ' + (i + 1);
        stepCount++;
        Object.keys(step).forEach(function(field) { check(STEP_FIELDS.includes(field), at, 'unknown field ' + field); });
        text(step.descriptionKey, step.description, at);
        LANGS.forEach(function(lang) { check('ui.log.type.' + step.logType in texts[lang].all, at, 'no name for ' + step.logType + ' in ' + lang); });
        if (step.arrowFromId) exists(step.arrowFromId, at);
        list(step.spawnId).concat(list(step.showId)).forEach(function(objectId) {
            known(objectId, at);
            check(objectId in visible, at, objectId + ' is not an object');
            check(visible[objectId] === false, at, objectId + ' exists already');
            visible[objectId] = true;
            seen[objectId] = true;
        });
        check(!/^(CREATE|CLONE)$/.test(step.logType) || step.spawnId, at, 'creates nothing');
        exists(step.elementId, at);
        list(step.hideId).forEach(function(objectId) { exists(objectId, at); visible[objectId] = false; });
        Object.keys(step.values || {}).forEach(function(valueId) {
            check(live.includes(valueId), at, 'no live value ' + valueId);
            check(typeof step.values[valueId] === 'string', at, valueId + ' must be a string');
        });
    });
    Object.keys(seen).forEach(function(objectId) { check(seen[objectId], where, objectId + ' never appears'); });
}

patterns.forEach(function(id) {
    const pattern = PV.patterns[id];
    where = id;
    check(tabs[id], id, 'has no tab in app.js');
    check(PV.themes[id], id, 'has no colours in PV.themes');
    text(id + '.name', tabs[id], id);
    text(id + '.depRules', pattern.depRules, id);
    pattern.modes.forEach(function(mode) {
        const details = pattern.details[mode.id];
        const prefix = id + '.details.' + mode.id;
        const code = pattern.codeExamples[mode.id] || {};
        modeCount++;
        text(id + '.modes.' + mode.id + '.label', mode.label, id);
        text(id + '.modes.' + mode.id + '.desc', mode.desc, id);
        text(prefix + '.principles', details.principles, id);
        text(prefix + '.concepts', details.concepts, id);
        ['pros', 'cons', 'whenToUse'].forEach(function(part) { text(prefix + '.tradeoffs.' + part, details.tradeoffs[part], id); });
        check(same(Object.keys(code).sort(), CODE_LANGS.slice().sort()), id + '/' + mode.id, 'code in ' + Object.keys(code) + ' instead of ' + CODE_LANGS);
        checkMode(id, mode.id);
    });
});

/* A text of a pattern that nothing shows is a leftover */
Object.keys(texts.en.own).forEach(function(key) {
    if (patterns.some(function(id) { return key.startsWith(id + '.'); })) check(used[key], 'en', 'unused key ' + key);
});

if (errors.length) {
    console.error(errors.join('\n') + '\n\n' + errors.length + ' problem(s)');
    process.exit(1);
}
console.log('OK: ' + patterns.length + ' patterns, ' + modeCount + ' modes, ' + stepCount + ' steps, ' + LANGS.length + ' languages');
