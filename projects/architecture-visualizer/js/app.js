/* ===== Main App: Architecture Switching, Mode Tabs, Controls ===== */

(function() {
    'use strict';

    var ARCHITECTURES = ['mvc', 'layered', 'clean', 'hexagonal', 'cqrs', 'eventsourcing', 'eda', 'microservices', 'ddd'];

    function currentMode() {
        return ARCHV[ARCHV.state.arch][ARCHV.state.mode];
    }

    function markTabs(selector, dataKey, value) {
        document.querySelectorAll(selector).forEach(function(tab) {
            var selected = tab.dataset[dataKey] === value;
            tab.classList.toggle('active', selected);
            tab.setAttribute('aria-selected', selected);
        });
    }

    /* ===== URL Hash: #architecture/mode, the mode may be left out ===== */
    function readHash() {
        var parts = location.hash.slice(1).split('/');
        if (ARCHITECTURES.indexOf(parts[0]) === -1) return null;
        var known = ARCHV[parts[0]].modes.some(function(m) { return m.id === parts[1]; });
        return { arch: parts[0], mode: known ? parts[1] : ARCHV[parts[0]].modes[0].id };
    }

    /* ===== Switching ===== */
    function switchArch(archId, modeId) {
        ARCHV.state.arch = archId;
        ARCHV.setAccentColors(archId);
        markTabs('.arch-tab', 'arch', archId);
        renderModeTabs(archId);
        switchMode(modeId || ARCHV[archId].modes[0].id);
    }

    function renderModeTabs(archId) {
        var tabs = document.getElementById('mode-tabs');
        tabs.innerHTML = ARCHV[archId].modes.map(function(mode) {
            return '<button class="mode-tab" data-mode="' + mode.id + '" role="tab">' +
                ARCHV.text(archId + '.modes.' + mode.id + '.label', mode.label) + '</button>';
        }).join('');
        tabs.querySelectorAll('.mode-tab').forEach(function(tab) {
            tab.onclick = function() { switchMode(tab.dataset.mode); };
        });
    }

    function switchMode(modeId) {
        var archId = ARCHV.state.arch;
        var meta = ARCHV[archId].modes.find(function(m) { return m.id === modeId; });
        ARCHV.state.mode = modeId;
        ARCHV.state.requestId = 0;
        history.replaceState(null, '', '#' + archId + '/' + modeId);
        markTabs('.mode-tab', 'mode', modeId);

        ARCHV.stepMode.active = false;
        ARCHV.clearCanvas();
        ARCHV.clearLog();

        document.getElementById('pattern-desc').textContent =
            ARCHV.text(archId + '.modes.' + modeId + '.desc', meta.desc);
        ARCHV.showDetails(archId, modeId);
        ARCHV.showDependencyRules(ARCHV.rulesFor(archId, modeId));
        ARCHV.showZoneStat(archId, currentMode().steps());
        currentMode().init();
        document.getElementById('viz-area').scrollLeft = 0;
    }

    /* ===== Controls ===== */
    function onClick(id, handler) {
        document.getElementById(id).onclick = handler;
    }

    function setupControls() {
        onClick('btn-run', function() { currentMode().run(); });

        onClick('btn-pause', function() {
            if (ARCHV.state.paused) ARCHV.resume();
            else ARCHV.pause();
        });

        onClick('btn-reset', function() {
            switchMode(ARCHV.state.mode);
            ARCHV.log('REQUEST', ARCHV.text('ui.log.reset', 'State reset'));
        });

        onClick('btn-step-mode', function() {
            if (ARCHV.stepMode.active) ARCHV.exitStepMode();
            else if (ARCHV.state.paused) ARCHV.switchToStepMode();
            else ARCHV.startStepMode(currentMode().steps(), currentMode().stepOptions());
        });
        onClick('btn-step-fwd', ARCHV.stepForward);
        onClick('btn-step-back', ARCHV.stepBack);

        onClick('btn-copy-log', ARCHV.copyLog);
        onClick('btn-clear-log', ARCHV.clearLog);

        ['pattern-details', 'pattern-tradeoffs'].forEach(function(panelId) {
            onClick(panelId + '-toggle', function() {
                var expanded = this.getAttribute('aria-expanded') === 'true';
                this.setAttribute('aria-expanded', !expanded);
                document.getElementById(panelId + '-body').classList.toggle('expanded', !expanded);
            });
        });

        document.querySelectorAll('.arch-tab').forEach(function(tab) {
            tab.onclick = function() { switchArch(tab.dataset.arch); };
        });
    }

    /* ===== Speed ===== */
    function applySpeed(value) {
        var speed = parseInt(value, 10);
        var name = speed <= 300 ? ['ui.speed.slow', 'Slow']
            : speed <= 700 ? ['ui.speed.normal', 'Normal']
            : speed <= 1000 ? ['ui.speed.fast', 'Fast']
            : ['ui.speed.ultra', 'Ultra'];
        ARCHV.state.stepDelay = 1300 - speed;
        document.getElementById('speed-range').title = ARCHV.text(name[0], name[1]);
    }

    function setupSpeed() {
        var range = document.getElementById('speed-range');
        range.value = I18N.loadSpeed() || range.value;
        range.oninput = function() {
            applySpeed(range.value);
            I18N.saveSpeed(range.value);
        };
        applySpeed(range.value);
    }

    /* ===== Sticky Controls =====
     * position: sticky does not work here: the site's overflow-x: hidden makes .container the scroll container
     */
    function setupStickyControls() {
        var controls = document.getElementById('global-controls');
        var placeholder = document.getElementById('controls-placeholder');

        function update() {
            var fixed = placeholder.getBoundingClientRect().top < 0;
            if (fixed && !controls.classList.contains('is-fixed')) {
                placeholder.style.height = controls.offsetHeight + parseFloat(getComputedStyle(controls).marginBottom) + 'px';
            }
            controls.classList.toggle('is-fixed', fixed);
            placeholder.classList.toggle('is-active', fixed);
            if (fixed) {
                var column = placeholder.getBoundingClientRect();
                controls.style.left = column.left + 'px';
                controls.style.width = column.width + 'px';
            } else {
                controls.style.left = controls.style.width = '';
            }
        }

        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
    }

    /* ===== Bootstrap ===== */
    document.addEventListener('DOMContentLoaded', function() {
        I18N.onReady(function() {
            setupControls();
            setupSpeed();
            setupStickyControls();
            ARCHV.initTooltips();
            I18N.applyToDOM();
            var saved = readHash() || { arch: ARCHITECTURES[0] };
            switchArch(saved.arch, saved.mode);
            new ResizeObserver(ARCHV.redrawMarks).observe(document.getElementById('viz-stage'));
        });
    });

    window.addEventListener('hashchange', function() {
        var saved = readHash();
        if (saved && (saved.arch !== ARCHV.state.arch || saved.mode !== ARCHV.state.mode)) {
            switchArch(saved.arch, saved.mode);
        }
    });

    /* Called by I18N.switchLang() */
    window.ARCHV_refresh = function() {
        applySpeed(document.getElementById('speed-range').value);
        switchArch(ARCHV.state.arch, ARCHV.state.mode);
    };
})();
