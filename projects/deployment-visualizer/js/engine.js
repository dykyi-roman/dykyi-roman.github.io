/* ===== Deployment Visualizer Engine: strategies, state, log, flow runner, step mode ===== */

const DV = window.DV || {};
window.DV = DV;

DV.state = {
    strategy: null,
    mode: null,
    running: false,
    paused: false,
    stepDelay: 600,
    stats: null,
    _runId: 0,
    _wake: null,
    _pausedAt: 0,
    _pausedMs: 0
};

/* ===== Strategy Registry ===== */
DV.strategies = {};

/*
 * def.properties — { downtime: 'good' | 'bad' | 'info', ... }, texts in dv.{id}.prop.*
 * def.board()    — the initial board: { stages, groups, traffic, services, flag? }
 * def.scenarios  — { modeId: function() -> steps }
 *
 * A step is a patch of the board plus a log line. The line is not in the step: it is
 * dv.s.{id}.{mode}.{index}, so the order of the steps and of the texts must agree
 * (node verify.js checks it).
 */
DV.defineStrategy = function(id, def) {
    var modes = {};
    Object.keys(def.scenarios).forEach(function(modeId) {
        modes[modeId] = {
            id: modeId,
            startKey: 'dv.' + id + '.mode.' + modeId + '.start',
            init: function() { DV.board.render(def.board()); },
            steps: function() {
                return def.scenarios[modeId]().map(function(step, i) {
                    return Object.assign({ textKey: 'dv.s.' + id + '.' + modeId + '.' + i }, step);
                });
            }
        };
    });
    DV.strategies[id] = { id: id, properties: def.properties, board: def.board, modes: modes };
};

DV.currentMode = function() {
    return DV.strategies[DV.state.strategy].modes[DV.state.mode];
};

/* ===== Scenario Helpers ===== */
DV.fleet = function(version, health, n) {
    var list = [];
    for (var i = 0; i < n; i++) list.push({ v: version, h: health });
    return list;
};

/* The backing services before any deploy; every strategy starts from here. */
DV.baseServices = function(schema) {
    return {
        db: { schema: schema || 'orders v1', phase: 'idle', status: 'idle' },
        cache: { keys: 'v1', state: 'warm', status: 'idle' },
        queue: { consumers: { v1: 4 }, backlog: 0, status: 'idle' },
        search: { alias: 'v1', v2: 'none', status: 'idle' }
    };
};

/* ===== Event Log ===== */
DV.log = function(type, text) {
    var logEl = document.getElementById('event-log');
    if (!logEl) return;
    var now = new Date();
    var cells = {
        'log-time': now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0'),
        'log-type': I18N.t('dv.log.type.' + type, null, type),
        'log-text': text
    };
    var entry = document.createElement('div');
    entry.className = 'log-entry';
    Object.keys(cells).forEach(function(cls) {
        var span = document.createElement('span');
        span.className = cls === 'log-type' ? cls + ' dv-lt-' + type : cls;
        span.textContent = cells[cls];
        entry.appendChild(span);
    });
    logEl.appendChild(entry);
    logEl.scrollTop = logEl.scrollHeight;
};

DV.clearLog = function() {
    var logEl = document.getElementById('event-log');
    if (logEl) logEl.innerHTML = '';
};

DV.copyLog = function() {
    var lines = Array.from(document.querySelectorAll('#event-log .log-entry')).map(function(entry) {
        return Array.from(entry.children).map(function(cell) { return cell.textContent; }).join(' ');
    });
    navigator.clipboard.writeText(lines.join('\n')).then(function() {
        var btn = document.getElementById('btn-copy-log');
        btn.textContent = I18N.t('ui.btn.copied', null, 'Copied!');
        setTimeout(function() { btn.textContent = I18N.t('ui.btn.copy', null, 'Copy'); }, 1500);
    });
};

/* ===== Stats ===== */
DV.updateStats = function() {
    var s = DV.state.stats;
    var set = function(id, v) { document.getElementById(id).textContent = v; };
    set('stat-downtime', s.downtime + 's');
    set('stat-errors', s.errors >= 1000 ? (s.errors / 1000).toFixed(1) + 'k' : s.errors);
    set('stat-traffic', s.v2Traffic + '%');
    set('stat-rollbacks', s.rollbacks);
};

DV.resetStats = function() {
    DV.state.stats = { downtime: 0, errors: 0, v2Traffic: 0, rollbacks: 0 };
    DV.updateStats();
};

/* ===== Steps ===== */

/* quiet — state only, no I/O pulses: used when step mode replays the steps before the current one */
DV._applyStep = function(step, quiet) {
    var board = DV.board;
    var stats = DV.state.stats;
    var services = step.services || {};

    if (step.stage) board.setStage(step.stage);
    if (step.fail) board.failStage();
    if (step.exit) {
        board.exitStage(step.exit);
        if (step.exit === 'rollback') stats.rollbacks++;
    }
    if (step.instances) board.setInstances(step.instances);
    if (step.traffic) {
        board.setTraffic(step.traffic);
        stats.v2Traffic = step.traffic.v2;
    }
    if (step.flag !== undefined) board.setFlag(step.flag);
    if (step.outage !== undefined) board.setOutage(step.outage);
    Object.keys(services).forEach(function(id) { board.setService(id, services[id]); });
    board.setIo(services, quiet);

    stats.downtime += step.downtime || 0;
    stats.errors += step.errors || 0;
    DV.updateStats();
};

DV._logStep = function(step, n) {
    DV.log(step.log, I18N.t('ui.log.step', { n: n }, 'Step ' + n) + ': ' + I18N.t(step.textKey));
};

/* The end of a scenario is one picture, whichever way it was reached: the last stage is left behind,
   and the I/O of the last step is over too. A run and step mode both end here. */
DV._finish = function() {
    DV.board.setIo({});
    DV.board.finish();
};

/* ===== Flow Runner ===== */

/* Overridden by app.js: called whenever running / paused / step mode changes. */
DV.onStateChange = function() {};

/* Resolves to false once the run it belongs to has been stopped or replaced. */
DV._sleep = async function(ms, runId) {
    await new Promise(function(resolve) { setTimeout(resolve, ms); });
    while (DV.state.paused && DV.state._runId === runId) {
        await new Promise(function(resolve) { DV.state._wake = resolve; });
    }
    return DV.state._runId === runId;
};

DV._wake = function() {
    var wake = DV.state._wake;
    DV.state._wake = null;
    if (wake) wake();
};

DV.pause = function() {
    if (!DV.state.running || DV.state.paused) return;
    DV.state.paused = true;
    DV.state._pausedAt = performance.now();
    DV.onStateChange();
};

DV.resume = function() {
    if (!DV.state.paused) return;
    DV.state.paused = false;
    DV.state._pausedMs += performance.now() - DV.state._pausedAt;
    DV._wake();
    DV.onStateChange();
};

/* Bring the current scenario back to its first frame: stops a run, leaves step mode. */
DV.resetMode = function() {
    DV.state._runId++;
    DV.state.running = false;
    DV.state.paused = false;
    DV._wake();
    DV.stepMode.active = false;
    DV._rewind();
    DV.onStateChange();
};

DV._rewind = function() {
    DV.resetStats();
    DV.clearLog();
    DV.currentMode().init();
};

DV.run = async function() {
    if (DV.state.running) return;
    DV.resetMode();

    var mode = DV.currentMode();
    var steps = mode.steps();
    var runId = DV.state._runId;
    var startTime = performance.now();
    DV.state.running = true;
    DV.state._pausedMs = 0;
    DV.onStateChange();
    DV.log('PIPELINE', I18N.t(mode.startKey));

    for (var i = 0; i < steps.length; i++) {
        DV._applyStep(steps[i]);
        DV._logStep(steps[i], i + 1);
        if (!await DV._sleep(DV.state.stepDelay, runId)) return;
    }

    DV._finish();
    DV.log('DONE', I18N.t('dv.log.finished', {
        steps: steps.length,
        time: Math.round(performance.now() - startTime - DV.state._pausedMs)
    }));
    DV.state.running = false;
    DV.onStateChange();
};

/* ===== Step Mode ===== */
DV.stepMode = { active: false, steps: [], index: 0 };

DV.startStepMode = function() {
    if (DV.state.running) return;
    DV.stepMode.active = true;
    DV.stepMode.steps = DV.currentMode().steps();
    DV.stepTo(0);
};

/* The board only ever moves forward, so any position is reached by replaying from the start. */
DV.stepTo = function(index) {
    var sm = DV.stepMode;
    if (!sm.active || index < 0 || index > sm.steps.length) return;

    var from = sm.index;
    if (index !== from + 1) {
        DV._rewind();
        DV.log('PIPELINE', I18N.t(DV.currentMode().startKey));
        DV.log('INFO', I18N.t('dv.log.step_mode'));
        from = 0;
    }
    for (var i = from; i < index; i++) {
        DV._applyStep(sm.steps[i], i < index - 1);
        DV._logStep(sm.steps[i], i + 1);
    }
    sm.index = index;
    if (index === sm.steps.length) {
        DV._finish();
        DV.log('DONE', I18N.t('dv.log.finished_steps', { steps: index }));
    }
    DV.onStateChange();
};
