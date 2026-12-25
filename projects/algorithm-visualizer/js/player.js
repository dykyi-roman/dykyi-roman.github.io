/* ===== Player: run, pause, step mode, event log, counters =====
 * All it knows about the run is how many steps are applied. Going back applies the steps again from the first
 * frame, so there is nothing to undo by hand. */

(function() {
    'use strict';

    var player = AV.player = {
        status: 'idle',   /* idle | running | paused | step | done */
        beat: 700,        /* how long a step of pace 1 stays on the screen, ms */
        index: 0,         /* how many steps are applied */
        mode: null,
        data: null,
        steps: [],
        frame: null
    };

    var timer = null;
    var draw = null;
    var lines = [];       /* the log: { time, label, text(), step, node }, step is -1 for a line about the run itself */

    function byId(id) {
        return document.getElementById(id);
    }

    /* ===== Event Log ===== */
    function lineNode(line) {
        return AV.el('div', { 'class': 'log-entry' }, [
            AV.el('span', { 'class': 'log-time' }, line.time),
            AV.el('span', { 'class': 'log-type ' + line.label }, AV.tr('ui.log.type.' + line.label, null, line.label.replace('_', ' '))),
            AV.el('span', { 'class': 'log-text' }, line.text())
        ]);
    }

    /* text is a function: the line is written again when the language changes */
    function log(label, text, step) {
        var now = new Date();
        var line = {
            time: now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0'),
            label: label,
            text: text,
            step: step === undefined ? -1 : step
        };
        var host = byId('event-log');
        line.node = lineNode(line);
        lines.push(line);
        host.append(line.node);
        host.scrollTop = host.scrollHeight;
    }

    function clearLog() {
        lines = [];
        byId('event-log').textContent = '';
    }

    function dropLines(from) {
        lines = lines.filter(function(line) {
            if (line.step >= from) line.node.remove();
            return line.step < from;
        });
    }

    function copyLog() {
        var btn = byId('btn-copy-log');
        var text = lines.map(function(line) {
            return Array.from(line.node.children).map(function(cell) { return cell.textContent; }).join(' ');
        }).join('\n');
        /* No clipboard on a page served over plain http */
        var copied = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'));
        copied.then(function() {
            btn.textContent = AV.tr('ui.btn.copied', null, 'Copied!');
            setTimeout(function() { btn.textContent = AV.tr('ui.btn.copy', null, 'Copy'); }, 1500);
        }, function(error) {
            console.warn('The log is not copied:', error);
        });
    }

    /* ===== Picture, Counters, Buttons ===== */
    function show(step) {
        draw(player.frame, step);
        document.querySelectorAll('.stat-value').forEach(function(el, i) {
            el.textContent = player.frame.stats[player.mode.stats[i]];
        });
    }

    function mount() {
        var canvas = byId('av-canvas');
        canvas.replaceChildren();
        draw = AV.mount(player.mode.view, canvas, player.data, player.mode);
        byId('av-stats').replaceChildren.apply(byId('av-stats'), player.mode.stats.map(function(id) {
            return AV.el('div', { 'class': 'stat-item' }, [
                AV.el('span', { 'class': 'stat-label' }, AV.statLabel(id)),
                AV.el('span', { 'class': 'stat-value' })
            ]);
        }));
    }

    function caption(id, icon, key, english) {
        byId(id).replaceChildren(icon + ' ', AV.el('span', { 'data-i18n': key }, AV.tr(key, null, english)));
    }

    function setStatus(status) {
        var stepping = status === 'step';
        player.status = status;

        if (status === 'paused') caption('btn-pause', '▶', 'ui.btn.resume', 'Resume');
        else caption('btn-pause', '⏸', 'ui.btn.pause', 'Pause');
        byId('btn-pause').disabled = status !== 'running' && status !== 'paused';

        if (stepping) caption('btn-step-mode', '⏹', 'ui.btn.exit_steps', 'Exit Steps');
        else caption('btn-step-mode', '⏭', 'ui.btn.step_mode', 'Step Mode');
        byId('btn-step-mode').classList.toggle('active', stepping);
        byId('btn-step-back').hidden = byId('btn-step-fwd').hidden = !stepping;
        byId('btn-step-back').disabled = player.index === 0;
        byId('btn-step-fwd').disabled = player.index === player.steps.length;
    }

    /* ===== Steps ===== */
    function advance() {
        var mode = player.mode, data = player.data, at = player.index;
        var step = player.steps[at];
        AV.applyStep(player.frame, step, data);
        var stats = Object.assign({}, player.frame.stats);
        var line = AV.describe(mode, step, data, stats);
        if (line) log(line.label, function() { return AV.describe(mode, step, data, stats).text; }, at);
        player.index++;
        return step;
    }

    function rewind(to) {
        player.frame = AV.firstFrame(player.mode, player.data);
        player.steps.slice(0, to).forEach(function(step) { AV.applyStep(player.frame, step, player.data); });
        player.index = to;
        dropLines(to);
    }

    /* Step mode does not stop right after a silent step */
    function isStop(index) {
        return index === 0 || index === player.steps.length || !AV.stepTypes[player.steps[index - 1].type].silent;
    }

    function tick() {
        var step = advance();
        var pace = AV.stepTypes[step.type].pace;
        show(step);
        if (player.index === player.steps.length) setStatus('done');
        else timer = setTimeout(tick, player.beat * (pace === undefined ? 1 : pace));
    }

    /* The first frame of the same input, with an empty log */
    function restart(status) {
        clearTimeout(timer);
        clearLog();
        rewind(0);
        show();
        setStatus(status);
    }

    function logTitle() {
        log('REQUEST', function() { return AV.title(player.mode); });
    }

    /* ===== Commands ===== */
    player.load = function(mode, data) {
        player.mode = mode;
        player.data = data;
        player.steps = mode.steps(data);
        mount();
        restart('idle');
    };

    player.reset = function() {
        player.load(player.mode, player.mode.data(player.data));
        log('REQUEST', function() { return AV.tr('ui.log.reset', null, 'State reset'); });
    };

    player.run = function() {
        restart('running');
        logTitle();
        tick();
    };

    player.pause = function() {
        if (player.status === 'running') {
            clearTimeout(timer);
            setStatus('paused');
        } else if (player.status === 'paused') {
            setStatus('running');
            tick();
        }
    };

    /* From a run it takes over where the run is, otherwise it starts from the first frame */
    player.toggleSteps = function() {
        if (player.status === 'step') {
            restart('idle');
        } else if (player.status === 'running' || player.status === 'paused') {
            var at = player.index;
            clearTimeout(timer);
            log('REQUEST', function() { return AV.tr('ui.log.step_mode', { step: at }, 'Switched to step mode at step {step}'); });
            setStatus('step');
        } else {
            restart('step');
            logTitle();
        }
    };

    player.next = function() {
        if (player.index === player.steps.length) return;
        do { var step = advance(); } while (!isStop(player.index));
        show(step);
        setStatus('step');
    };

    player.back = function() {
        if (player.index === 0) return;
        var to = player.index - 1;
        while (!isStop(to)) to--;
        rewind(to);
        show();
        setStatus('step');
    };

    /* Everything the player has written, in the new language */
    player.refresh = function() {
        mount();
        show();
        setStatus(player.status);
        lines.forEach(function(line) {
            var node = lineNode(line);
            line.node.replaceWith(node);
            line.node = node;
        });
    };

    player.bindControls = function() {
        byId('btn-run').onclick = player.run;
        byId('btn-pause').onclick = player.pause;
        byId('btn-reset').onclick = player.reset;
        byId('btn-step-mode').onclick = player.toggleSteps;
        byId('btn-step-fwd').onclick = player.next;
        byId('btn-step-back').onclick = player.back;
        byId('btn-copy-log').onclick = copyLog;
        byId('btn-clear-log').onclick = clearLog;
    };
})();
