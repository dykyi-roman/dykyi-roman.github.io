/* ===== Main App: Pattern Switching, Mode Tabs, Controls ===== */

(function() {
    'use strict';

    var categories = {
        creational: [
            ['simple-factory', 'Simple Factory'], ['static-factory', 'Static Factory'],
            ['factory-method', 'Factory Method'], ['abstract-factory', 'Abstract Factory'],
            ['builder', 'Builder'], ['prototype', 'Prototype'], ['singleton', 'Singleton'], ['pool', 'Object Pool']
        ],
        structural: [
            ['adapter', 'Adapter'], ['bridge', 'Bridge'], ['composite', 'Composite'], ['decorator', 'Decorator'],
            ['facade', 'Facade'], ['flyweight', 'Flyweight'], ['proxy', 'Proxy']
        ],
        behavioral: [
            ['observer', 'Observer'], ['strategy', 'Strategy'], ['command', 'Command'], ['state', 'State'],
            ['chain-of-responsibility', 'Chain of Responsibility'], ['iterator', 'Iterator'], ['mediator', 'Mediator'],
            ['memento', 'Memento'], ['template-method', 'Template Method'], ['visitor', 'Visitor']
        ]
    };

    function byId(id) { return document.getElementById(id); }

    function getCategory(patternId) {
        return Object.keys(categories).filter(function(category) {
            return categories[category].some(function(p) { return p[0] === patternId; });
        })[0];
    }

    function hasMode(patternId, modeId) {
        return PV.patterns[patternId].modes.some(function(m) { return m.id === modeId; });
    }

    /* ===== URL Hash ===== */

    /* '#builder/house' or '#builder'; an unknown mode falls back to the first one of the pattern. */
    function readHash() {
        var parts = location.hash.slice(1).split('/');
        if (!getCategory(parts[0])) return null;
        return { pattern: parts[0], mode: hasMode(parts[0], parts[1]) ? parts[1] : PV.patterns[parts[0]].modes[0].id };
    }

    /* ===== Tabs ===== */
    function renderCategory(patternId) {
        var category = getCategory(patternId);
        PV._each('.pv-category', function(btn) {
            var isCurrent = btn.dataset.category === category;
            btn.classList.toggle('active', isCurrent);
            btn.setAttribute('aria-selected', isCurrent);
        });
        byId('pv-nav').innerHTML = categories[category].map(function(p) {
            var isCurrent = p[0] === patternId;
            return '<button class="pv-tab' + (isCurrent ? ' active' : '') + '" data-pattern="' + p[0] + '" role="tab" aria-selected="' + isCurrent + '">' +
                PV.esc(I18N.t(p[0] + '.name', null, p[1])) + '</button>';
        }).join('');
    }

    function renderModeTabs(patternId, modeId) {
        var modes = PV.patterns[patternId].modes;
        var tabs = byId('mode-tabs');
        tabs.style.display = modes.length > 1 ? '' : 'none';
        tabs.innerHTML = modes.map(function(m) {
            var isCurrent = m.id === modeId;
            return '<button class="mode-tab' + (isCurrent ? ' active' : '') + '" data-mode="' + m.id + '" role="tab" aria-selected="' + isCurrent + '">' +
                PV.esc(I18N.t(patternId + '.modes.' + m.id + '.label', null, m.label)) + '</button>';
        }).join('');
    }

    /* ===== Panels ===== */
    function renderDetails(patternId, modeId) {
        var details = PV.patterns[patternId].details[modeId];
        var prefix = patternId + '.details.' + modeId;
        var principles = I18N.ta(prefix + '.principles', details.principles);
        var concepts = I18N.to(prefix + '.concepts', details.concepts);

        function section(titleKey, title, body) {
            return '<div class="pattern-details-section">' +
                '<div class="pattern-details-section-title">' + PV.esc(I18N.t(titleKey, null, title)) + '</div>' + body + '</div>';
        }

        byId('pattern-details-body').innerHTML =
            section('ui.details.principles', 'Principles', '<ul class="pattern-details-list">' +
                principles.map(function(p) { return '<li>' + PV.esc(p) + '</li>'; }).join('') + '</ul>') +
            section('ui.details.concepts', 'Key Concepts', '<div class="pattern-concepts-grid">' +
                concepts.map(function(c) {
                    return '<div class="pattern-concept">' +
                        '<span class="pattern-concept-term">' + PV.esc(c.term) + '</span>' +
                        '<span class="pattern-concept-def">' + PV.esc(c.definition) + '</span></div>';
                }).join('') + '</div>');
        togglePanel('pattern-details', false);
        byId('pattern-details').style.display = 'block';
        PV.showTradeoffs(details.tradeoffs, prefix);
    }

    function togglePanel(name, expanded) {
        byId(name + '-toggle').setAttribute('aria-expanded', expanded);
        byId(name + '-body').classList.toggle('expanded', expanded);
    }

    /* ===== Switching ===== */
    function show(patternId, modeId) {
        var pattern = PV.patterns[patternId];
        var mode = pattern.modes.filter(function(m) { return m.id === modeId; })[0] || pattern.modes[0];

        PV.resetScene();
        PV.clearLog();
        PV.state.pattern = patternId;
        PV.state.mode = mode.id;
        history.replaceState(null, '', '#' + patternId + '/' + mode.id);

        PV.setAccentColors(patternId);
        renderCategory(patternId);
        renderModeTabs(patternId, mode.id);
        byId('pattern-desc').textContent = I18N.t(patternId + '.modes.' + mode.id + '.desc', null, mode.desc);
        renderDetails(patternId, mode.id);
        PV.showParticipants(pattern.depRules, patternId + '.depRules');
        PV.showCodeExamples(pattern.codeExamples[mode.id]);

        pattern[mode.id].init();
        PV.updateControls();
    }

    function currentMode() {
        return PV.patterns[PV.state.pattern][PV.state.mode];
    }

    /* ===== Controls ===== */
    function updateSpeed() {
        var range = byId('speed-range');
        var v = parseInt(range.value, 10);
        var level = v <= 300 ? ['slow', 'Slow'] : v <= 700 ? ['normal', 'Normal'] : v <= 1000 ? ['fast', 'Fast'] : ['ultra', 'Ultra'];
        PV.state.stepDelay = 1300 - v;
        range.title = I18N.t('ui.speed.' + level[0], null, level[1]);
        range.setAttribute('aria-valuetext', range.title);
    }

    function setupControls() {
        byId('btn-run').onclick = function() { currentMode().run(); };
        byId('btn-pause').onclick = function() {
            if (PV.state.paused) PV.resume();
            else PV.pause();
        };
        byId('btn-reset').onclick = function() {
            PV.resetScene();
            PV.clearLog();
            PV.log('REQUEST', I18N.t('ui.log.reset', null, 'State reset'));
        };
        byId('btn-step-mode').onclick = function() {
            var mode = currentMode();
            if (PV.stepMode.active) PV.exitStepMode();
            else if (PV.state.paused) PV.switchToStepMode();
            else PV.startStepMode(mode.steps(), mode.stepOptions());
        };
        byId('btn-step-fwd').onclick = PV.stepForward;
        byId('btn-step-back').onclick = PV.stepBack;

        byId('btn-copy-log').onclick = PV.copyLog;
        byId('btn-clear-log').onclick = PV.clearLog;
        byId('code-copy-btn').onclick = PV.copyCode;

        var range = byId('speed-range');
        range.value = I18N.loadSpeed() || range.value;
        range.oninput = function() {
            updateSpeed();
            I18N.saveSpeed(range.value);
        };
        updateSpeed();

        ['pattern-details', 'tradeoffs', 'code-examples'].forEach(function(name) {
            var toggle = byId(name + '-toggle');
            toggle.onclick = function() { togglePanel(name, toggle.getAttribute('aria-expanded') !== 'true'); };
        });

        byId('pv-nav').addEventListener('click', function(e) {
            var tab = e.target.closest('.pv-tab');
            if (tab) show(tab.dataset.pattern);
        });
        byId('mode-tabs').addEventListener('click', function(e) {
            var tab = e.target.closest('.mode-tab');
            if (tab) show(PV.state.pattern, tab.dataset.mode);
        });
        PV._each('.pv-category', function(btn) {
            btn.onclick = function() { show(categories[btn.dataset.category][0][0]); };
        });
    }

    /* ===== Sticky Global Controls ===== */
    function setupStickyControls() {
        var controls = byId('global-controls');
        var placeholder = byId('controls-placeholder');
        var marginBottom = 10;

        window.addEventListener('scroll', function() {
            var isFixed = controls.classList.contains('is-fixed');
            var top = (isFixed ? placeholder : controls).getBoundingClientRect().top;
            if (isFixed ? top < 0 : top > 0) return;
            placeholder.style.height = isFixed ? '0' : (controls.offsetHeight + marginBottom) + 'px';
            placeholder.classList.toggle('is-active', !isFixed);
            controls.classList.toggle('is-fixed', !isFixed);
        }, { passive: true });
    }

    /* ===== Bootstrap ===== */
    document.addEventListener('DOMContentLoaded', function() {
        I18N.onReady(function() {
            setupControls();
            setupStickyControls();
            PV.initTooltips();
            I18N.applyToDOM();
            document.documentElement.lang = I18N.lang;
            var saved = readHash() || { pattern: 'simple-factory' };
            show(saved.pattern, saved.mode);
        });
    });

    window.addEventListener('hashchange', function() {
        var saved = readHash();
        if (saved && (saved.pattern !== PV.state.pattern || saved.mode !== PV.state.mode)) {
            show(saved.pattern, saved.mode);
        }
    });

    /* Called by I18N.switchLang() after it has translated the static part of the page. */
    window.PV_refresh = function() {
        document.documentElement.lang = I18N.lang;
        updateSpeed();
        show(PV.state.pattern, PV.state.mode);
    };
})();
