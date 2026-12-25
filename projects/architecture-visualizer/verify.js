/* Checks the scenarios and the translations. Run:  node verify.js
 *
 * The real app is started on a stand-in for the page and walked through every architecture and mode, so what is
 * checked is what a visitor gets: every element a step points at is on the diagram, every text asked for has its
 * translation, and nothing in the translation files is left without a use.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var LANGS = ['en', 'ru', 'de', 'fr', 'es'];
/* Step texts are translated into Russian only; the other languages show the English ones */
var STEP_LANGS = ['en', 'ru'];
var SHARED = path.join(__dirname, '../../resources/i18n');

function read(file) {
    return fs.readFileSync(path.join(__dirname, file), 'utf8');
}

/* ===== A page just real enough for the app ===== */
function stubElement() {
    return {
        innerHTML: '', textContent: '', title: '', value: '700', className: '', offsetHeight: 0, scrollTop: 0,
        hidden: false, disabled: false, style: { setProperty: function() {} }, dataset: {}, children: [],
        classList: { add: function() {}, remove: function() {}, toggle: function() {}, contains: function() { return false; } },
        setAttribute: function() {}, getAttribute: function() { return null; }, addEventListener: function() {},
        appendChild: function() {}, replaceChildren: function() {}, remove: function() {}, closest: function() { return null; },
        querySelector: function() { return null; }, querySelectorAll: function() { return []; },
        getBoundingClientRect: function() { return { left: 0, top: 0, width: 0, height: 0 }; }
    };
}

/* Walks the app through every mode: { texts: { key: English }, conflicts: [], modes: [{ name, html, steps, ... }] } */
function collect() {
    var elements = {};
    var listeners = {};
    var texts = {};
    var conflicts = [];

    function ask(key, fallback) {
        if (fallback === undefined || fallback === null) return key;
        var known = texts[key];
        if (known !== undefined && JSON.stringify(known) !== JSON.stringify(fallback)) conflicts.push(key);
        texts[key] = fallback;
        return fallback;
    }

    var sandbox = {
        console: console, setTimeout: setTimeout, performance: performance, Set: Set,
        location: { hash: '' }, history: { replaceState: function() {} },
        ResizeObserver: function() { this.observe = function() {}; },
        getComputedStyle: function() { return { marginBottom: '0' }; },
        document: {
            documentElement: stubElement(),
            getElementById: function(id) { return elements[id] || (elements[id] = stubElement()); },
            createElement: stubElement, createElementNS: stubElement,
            querySelector: function() { return null; }, querySelectorAll: function() { return []; },
            addEventListener: function(type, handler) { listeners[type] = handler; }
        },
        I18N: {
            t: function(key, params, fallback) { return ask(key, fallback); },
            ta: ask, to: ask, onReady: function(callback) { callback(); }, applyToDOM: function() {},
            loadSpeed: function() { return null; }, saveSpeed: function() {}
        }
    };
    sandbox.window = sandbox;
    sandbox.addEventListener = function(type, handler) { listeners[type] = handler; };
    vm.createContext(sandbox);

    var page = read('index.html');
    var scripts = Array.from(page.matchAll(/<script src="(js\/[^"]+)"/g), function(m) { return m[1]; });
    scripts.forEach(function(file) { vm.runInContext(read(file), sandbox, { filename: file }); });
    listeners.DOMContentLoaded();

    var ARCHV = sandbox.ARCHV;
    var modes = [];
    Array.from(page.matchAll(/data-arch="([^"]+)"/g), function(m) { return m[1]; }).forEach(function(arch) {
        ARCHV[arch].modes.forEach(function(meta) {
            sandbox.location.hash = '#' + arch + '/' + meta.id;
            listeners.hashchange();
            var mode = ARCHV[arch][meta.id];
            var steps = mode.steps();
            steps.forEach(function(step) { ARCHV.translateLogText(step.description); });
            modes.push({
                name: arch + '/' + meta.id, html: elements['archv-canvas'].innerHTML, steps: steps,
                shown: ARCHV.state.arch + '/' + ARCHV.state.mode, requestLabel: mode.stepOptions().requestLabel,
                details: (ARCHV[arch].details || {})[meta.id], rules: ARCHV.rulesFor(arch, meta.id)
            });
        });
    });

    /* Texts that show up only while a flow runs, and those the page itself carries */
    ['js/engine.js', 'js/app.js'].forEach(function(file) {
        Array.from(read(file).matchAll(/'((?:ui|arch)\.[\w.]+)', '([^']+)'/g), function(m) { return m; }).forEach(function(m) {
            if (texts[m[1]] === undefined) texts[m[1]] = m[2];
        });
    });
    Array.from(page.matchAll(/data-i18n(?:-title)?="([^"]+)"/g), function(m) { return m[1]; }).forEach(function(key) {
        if (texts[key] === undefined) texts[key] = null;
    });
    modes.forEach(function(mode) {
        mode.steps.forEach(function(step) {
            var key = 'ui.log.type.' + step.logType;
            if (texts[key] === undefined) texts[key] = null;
        });
    });
    return { texts: texts, conflicts: conflicts, modes: modes };
}

/* ===== Checks ===== */
var problems = 0;

function report(title, found) {
    console.log((found.length ? '  ✗ ' : '  ✓ ') + title + (found.length ? ': ' + found.length : ''));
    found.slice(0, 20).forEach(function(line) { console.log('      ' + line); });
    if (found.length > 20) console.log('      … and ' + (found.length - 20) + ' more');
    problems += found.length;
}

function checkMode(mode, css) {
    var found = [];
    var ids = Array.from(mode.html.matchAll(/ id="([^"]+)"/g), function(m) { return m[1]; });

    if (mode.shown !== mode.name) found.push('the tab opens ' + mode.shown);
    ids.filter(function(id, i) { return ids.indexOf(id) !== i; }).forEach(function(id) { found.push('id twice: ' + id); });
    if (!mode.steps.length) found.push('no steps');
    if (!mode.requestLabel) found.push('no request label');
    if (!mode.rules.some(function(rule) { return rule.allowed; }) || !mode.rules.some(function(rule) { return !rule.allowed; })) {
        found.push('the rules need both an allowed and a forbidden dependency');
    }

    var details = mode.details;
    if (!details || !details.principles.length || !details.concepts.length || !details.tradeoffs.pros.length ||
        !details.tradeoffs.cons.length || !details.tradeoffs.whenToUse) found.push('details are incomplete');

    mode.steps.forEach(function(step, i) {
        var where = 'step ' + (i + 1) + ' (' + step.label + '): ';
        [step.elementId, step.layerId, step.arrowFromId, step.arrowToId, step.arrowAlignId]
            .concat(step.alsoIds || [], Object.keys(step.texts || {}))
            .forEach(function(id) { if (id && ids.indexOf(id) === -1) found.push(where + 'no element ' + id); });
        if (!step.label || !step.description || !step.logType) found.push(where + 'label, description or logType is missing');
        if (step.parallel && !i) found.push(where + 'nothing to run in parallel with');
        if (step.logType && css.indexOf('.log-type.' + step.logType) === -1) found.push(where + 'no colour for ' + step.logType);
        if (step.arrowKind && css.indexOf('.flow-kind-' + step.arrowKind) === -1) found.push(where + 'no arrow ' + step.arrowKind);
    });
    return found.map(function(line) { return mode.name + ' — ' + line; });
}

/* A translation has the shape of the original: the same list length, the same fields, the same {placeholders} */
function shape(value) {
    if (Array.isArray(value)) return '[' + value.map(shape).join() + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().join() + '}';
    return typeof value + (String(value).match(/\{\w+\}/g) || []).sort().join('');
}

function checkLanguage(lang, texts) {
    var own = JSON.parse(read('i18n/' + lang + '.json'));
    var ui = JSON.parse(fs.readFileSync(path.join(SHARED, 'ui.' + lang + '.json'), 'utf8'));
    var missing = [];
    var differing = [];

    Object.keys(texts).forEach(function(key) {
        if (key.indexOf('arch.logtext.') === 0 && STEP_LANGS.indexOf(lang) === -1) return;
        var value = key in own ? own[key] : ui[key];
        if (value === undefined) missing.push(key + (texts[key] ? '  ' + JSON.stringify(texts[key]).slice(0, 90) : ''));
        else if (texts[key] === null || !(key in own)) return;
        else if (lang === 'en' && JSON.stringify(value) !== JSON.stringify(texts[key])) differing.push(key);
        else if (shape(value) !== shape(texts[key])) differing.push(key);
    });
    report(lang + ': texts without a translation', missing);
    report(lang + (lang === 'en' ? ': texts that differ from the code' : ': translations shaped unlike the original'), differing);
    report(lang + ': translations nothing asks for', Object.keys(own).filter(function(key) { return !(key in texts); }));
}

function main() {
    var css = read('css/style.css');
    var found = collect();
    console.log('Scenarios: ' + found.modes.length + ' modes, ' +
        found.modes.reduce(function(sum, mode) { return sum + mode.steps.length; }, 0) + ' steps');
    report('steps, elements, rules and details', [].concat.apply([], found.modes.map(function(mode) { return checkMode(mode, css); })));
    console.log('Translations: ' + Object.keys(found.texts).length + ' texts');
    report('one key, one English text', found.conflicts);
    LANGS.forEach(function(lang) { checkLanguage(lang, found.texts); });
    console.log(problems ? '\n' + problems + ' problems' : '\nAll good');
    process.exitCode = problems ? 1 : 0;
}

if (require.main === module) main();
else module.exports = { collect: collect };
