/*
 * Checks the scenarios without a browser:  node verify.js
 *
 * Every scenario is played step by step the way the board does it, and after each step the
 * board must make sense: no traffic to a version nobody serves, no consumers in a dead fleet,
 * no alias on an index that is not built. Texts live apart from the steps, so their number and
 * the five languages are compared too.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LANGS = ['en', 'ru', 'de', 'fr', 'es'];
const STRATEGIES = ['big-bang', 'rolling', 'blue-green', 'canary', 'feature-toggle', 'shadow'];
const MODES = ['success', 'migration-fail', 'app-fail'];
const PROPERTIES = ['downtime', 'rollback', 'cost', 'risk', 'migration'];

const context = vm.createContext({ window: {} });
['engine', 'particles', 'board'].concat(STRATEGIES).forEach(function(name) {
    const file = path.join(__dirname, 'js', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
});
const DV = context.window.DV;

const i18n = {};
LANGS.forEach(function(lang) {
    i18n[lang] = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', lang + '.json'), 'utf8'));
});

const errors = [];
let steps = 0;
function check(ok, where, message) { if (!ok) errors.push(where + ': ' + message); }
function checkText(key, where) {
    LANGS.forEach(function(lang) { check(i18n[lang][key], where, 'no text ' + key + ' in ' + lang); });
}
function checkCaption(value, where) { if (/^dv\./.test(value)) checkText(value, where); }

/* ===== Languages ===== */
LANGS.slice(1).forEach(function(lang) {
    const en = i18n.en, other = i18n[lang];
    Object.keys(other).forEach(function(key) { check(key in en, lang, 'extra key ' + key); });
    Object.keys(en).forEach(function(key) {
        check(key in other, lang, 'missing key ' + key);
        if (!(key in other)) return;
        if (Array.isArray(en[key])) {
            check(en[key].length === other[key].length, lang, key + ' has another number of items');
        } else {
            const holes = function(s) { return (s.match(/\{\w+\}/g) || []).sort().join(); };
            check(holes(en[key]) === holes(other[key]), lang, key + ' has other placeholders');
        }
    });
});

/* ===== Scenarios ===== */
function count(groups, version, health) {
    return groups.reduce(function(sum, group) {
        return sum + group.instances.filter(function(i) { return i.v === version && health.includes(i.h); }).length;
    }, 0);
}

function checkBoard(b, where) {
    const t = b.traffic, s = b.services;
    check(t.v1 + t.v2 === 100, where, 'traffic does not add up to 100%');
    ['v1', 'v2'].forEach(function(v) {
        /* between a failure and its rollback a broken version may still be getting its share */
        const serving = count(b.groups, v, b.failed ? ['healthy', 'unhealthy'] : ['healthy']);
        check(b.outage || !t[v] || serving, where, t[v] + '% of traffic goes to ' + v + ', but nothing serves it');
        check((s.queue.consumers[v] || 0) <= count(b.groups, v, ['healthy']), where, 'more ' + v + ' consumers than healthy instances');
    });
    check(b.outage || Object.keys(s.queue.consumers).length, where, 'nobody consumes from Kafka, and it is not an outage');
    b.groups.forEach(function(group) {
        checkText(group.labelKey, where);
        group.instances.forEach(function(i) {
            checkText('dv.tooltip.health-' + i.h, where);
            check(!group.version || group.version === i.v, where, i.v + ' instance in a ' + group.version + ' group');
        });
    });

    check(DV.board.DB_PHASES[s.db.phase], where, 'unknown db phase ' + s.db.phase);
    check(s.cache.state in DV.board.CACHE_FILL, where, 'unknown cache state ' + s.cache.state);
    check(['none', 'building', 'ready'].includes(s.search.v2), where, 'unknown idx_v2 state ' + s.search.v2);
    check(s.search.v2 === 'none' || s.search.reindex >= 0, where, 'idx_v2 has no reindex progress');
    check(s.search.alias === 'v1' || (s.search.v2 === 'ready' && s.search.reindex === 100), where, 'the alias points at an unfinished idx_v2');
    [s.db.schema, s.cache.keys, s.search.note || ''].forEach(function(c) { checkCaption(c, where); });
    checkText('dv.cap.cache.' + s.cache.state, where);
    Object.keys(s).forEach(function(id) {
        check(['idle', 'ok', 'warn', 'err'].includes(s[id].status), where, 'unknown status of ' + id);
    });
}

function play(strategy, modeId) {
    const name = strategy.id + '/' + modeId;
    const start = strategy.board();
    const b = { groups: start.groups, traffic: start.traffic, services: start.services, outage: false, failed: false };
    let stage = -1, exits = 0, downtime = 0;
    checkBoard(b, name + ' start');

    strategy.modes[modeId].steps().forEach(function(step, i) {
        const where = name + ' step ' + i;
        steps++;
        checkText(step.textKey, where);
        checkText('dv.log.type.' + step.log, where);

        if (step.stage) {
            const next = start.stages.indexOf(step.stage);
            check(next > stage, where, 'stage ' + step.stage + ' is not on the rail ahead');
            stage = next;
        }
        if (step.fail) b.failed = true;
        if (step.exit) {
            check(b.failed, where, step.exit + ' without a failure');
            b.failed = false;
            exits++;
        }
        if (step.outage !== undefined) b.outage = step.outage;
        check(!step.downtime || b.outage || step.outage === false, where, 'downtime outside an outage');
        downtime += step.downtime || 0;
        b.groups = step.instances || b.groups;
        b.traffic = step.traffic || b.traffic;
        Object.keys(step.services || {}).forEach(function(id) { Object.assign(b.services[id], step.services[id]); });
        checkBoard(b, where);
    });

    const failing = modeId !== 'success';
    check(!b.outage, name, 'ends in an outage');
    check(exits === (failing ? 1 : 0), name, 'takes ' + exits + ' exits');
    check(failing || stage === start.stages.length - 1, name, 'does not reach the last stage');
    check(b.services.queue.backlog === 0, name, 'leaves messages in Kafka');
    Object.keys(b.services).forEach(function(id) {
        check(['idle', 'ok'].includes(b.services[id].status) || (id === 'cache' && b.services.cache.state === 'warming'),
            name, 'leaves ' + id + ' in status ' + b.services[id].status);
    });
    return downtime;
}

const known = new Set();
const downtime = {};
STRATEGIES.forEach(function(id) {
    const strategy = DV.strategies[id];
    const key = 'dv.' + id;
    check(Object.keys(strategy.modes).join() === MODES.join(), id, 'other scenarios than ' + MODES.join());
    check(Object.keys(strategy.properties).join() === PROPERTIES.join(), id, 'other properties than ' + PROPERTIES.join());
    PROPERTIES.forEach(function(p) { checkText('dv.prop.' + p, id); checkText(key + '.prop.' + p, id); });
    ['strategy.' + id + '.name', id + '.principles', id + '.concepts', id + '.pros', id + '.cons', id + '.whenToUse']
        .forEach(function(k) { checkText('dv.' + k, id); });
    strategy.board().stages.concat('rollback', 'discard').forEach(function(stage) {
        check(DV.board.STAGE_ICONS[stage], id, 'no icon for stage ' + stage);
        checkText('dv.stage.' + stage, id);
    });
    MODES.forEach(function(mode) {
        ['name', 'desc', 'start'].forEach(function(k) { checkText(key + '.mode.' + mode + '.' + k, id); });
        strategy.modes[mode].steps().forEach(function(step) { known.add(step.textKey); });
        downtime[id + '/' + mode] = play(strategy, mode);
    });
});
Object.keys(i18n.en).forEach(function(key) {
    check(!key.startsWith('dv.s.') || known.has(key), 'en', key + ' belongs to no step');
});

/* The texts quote these two totals */
check(downtime['big-bang/success'] === 31, 'big-bang/success', 'the text says ~31s of downtime, the steps add up to ' + downtime['big-bang/success']);
check(downtime['big-bang/migration-fail'] === 90, 'big-bang/migration-fail', 'the text says ~90s of downtime, the steps add up to ' + downtime['big-bang/migration-fail']);

if (errors.length) {
    console.error(errors.join('\n'));
    console.error('\n' + errors.length + ' problem(s)');
    process.exit(1);
}
console.log('OK: ' + Object.keys(downtime).length + ' scenarios, ' + steps + ' steps, ' + LANGS.length + ' languages');
