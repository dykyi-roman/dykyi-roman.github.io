/* ===== Main App: navigation, controls, text panels ===== */

(function() {
    'use strict';

    var DEFAULT_STRATEGY = 'big-bang';
    var MIN_SPEED = 100, MAX_SPEED = 1200;

    function byId(id) { return document.getElementById(id); }
    function t(key) { return I18N.t(key); }
    function each(selector, fn) { document.querySelectorAll(selector).forEach(fn); }

    /* ===== Hash navigation: #strategy/mode, or #strategy for its first scenario ===== */
    function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

    function firstMode(strategyId) { return Object.keys(DV.strategies[strategyId].modes)[0]; }

    function readHash() {
        var parts = location.hash.replace('#', '').split('/');
        if (!has(DV.strategies, parts[0])) return null;
        var known = has(DV.strategies[parts[0]].modes, parts[1]);
        return { strategy: parts[0], mode: known ? parts[1] : firstMode(parts[0]) };
    }

    /* ===== Strategy & scenario switching ===== */
    function switchTo(strategyId, modeId) {
        var changed = strategyId !== DV.state.strategy;
        DV.state.strategy = strategyId;
        DV.state.mode = modeId;
        history.replaceState(null, '', '#' + strategyId + '/' + modeId);
        if (changed) each('.dv-collapse-toggle', function(toggle) { expand(toggle, false); });
        renderTexts();
        DV.resetMode();
    }

    /* Everything but the board that depends on the strategy, the scenario or the language */
    function renderTexts() {
        var strategy = DV.strategies[DV.state.strategy];
        var key = 'dv.' + strategy.id;

        document.querySelector('.dv-page').dataset.strategy = strategy.id;
        each('.dv-strategy-tab', function(tab) { selectTab(tab, tab.dataset.strategy === strategy.id); });

        byId('mode-tabs').innerHTML = Object.keys(strategy.modes).map(function(id) {
            return '<button class="mode-tab" data-mode="' + id + '" role="tab">' + t(key + '.mode.' + id + '.name') + '</button>';
        }).join('');
        each('.mode-tab', function(tab) {
            selectTab(tab, tab.dataset.mode === DV.state.mode);
            tab.onclick = function() { switchTo(strategy.id, tab.dataset.mode); };
        });

        byId('pattern-desc').textContent = t(key + '.mode.' + DV.state.mode + '.desc');
        byId('dep-rules-body').innerHTML = propertiesHtml(strategy);
        byId('pattern-details-body').innerHTML = detailsHtml(key);
        byId('tradeoffs-body').innerHTML = tradeoffsHtml(key);
    }

    function selectTab(tab, on) {
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', on);
    }

    /* ===== Text panels ===== */
    var PROP_ICONS = { good: '&#x2705;', bad: '&#x26A0;', info: '&#x2139;' };

    function propertiesHtml(strategy) {
        return Object.keys(strategy.properties).map(function(name) {
            var type = strategy.properties[name];
            return '<div class="dv-prop dv-prop--' + type + '">' +
                '<span class="dv-prop-icon">' + PROP_ICONS[type] + '</span>' +
                '<span class="dv-prop-name">' + t('dv.prop.' + name) + '</span>' +
                '<span class="dv-prop-value">' + t('dv.' + strategy.id + '.prop.' + name) + '</span></div>';
        }).join('');
    }

    function detailsHtml(key) {
        return '<div class="pattern-details-section">' +
            '<div class="pattern-details-section-title">' + t('ui.details.principles') + '</div>' +
            '<ul class="pattern-details-list">' + I18N.ta(key + '.principles').map(function(text) {
                return '<li>' + text + '</li>';
            }).join('') + '</ul></div>' +
            '<div class="pattern-details-section">' +
            '<div class="pattern-details-section-title">' + t('ui.details.concepts') + '</div>' +
            '<div class="pattern-concepts-grid">' + I18N.to(key + '.concepts').map(function(c) {
                return '<div class="pattern-concept"><span class="pattern-concept-term">' + c.term + '</span>' +
                    '<span class="pattern-concept-def">' + c.definition + '</span></div>';
            }).join('') + '</div></div>';
    }

    function tradeoffsHtml(key) {
        var column = function(kind, icon, itemCls) {
            return '<div class="tradeoffs-col"><div class="tradeoffs-col-title ' + kind + '">' + icon + ' ' +
                t('ui.tradeoffs.' + kind) + '</div>' + I18N.ta(key + '.' + kind).map(function(text) {
                    return '<div class="tradeoffs-item ' + itemCls + '">' + text + '</div>';
                }).join('') + '</div>';
        };
        return '<div class="tradeoffs-grid">' + column('pros', '&#x2705;', 'pro') + column('cons', '&#x274C;', 'con') + '</div>' +
            '<div class="tradeoffs-when"><div class="tradeoffs-when-title">' + t('ui.tradeoffs.when') + '</div>' +
            t(key + '.whenToUse') + '</div>';
    }

    function expand(toggle, on) {
        toggle.setAttribute('aria-expanded', on);
        byId(toggle.getAttribute('aria-controls')).classList.toggle('expanded', on);
    }

    /* ===== Controls ===== */
    function setLabel(btn, icon, key) {
        btn.innerHTML = icon + ' <span data-i18n="' + key + '">' + t(key) + '</span>';
    }

    /* The buttons are drawn from the state alone, whatever has changed it */
    function syncControls() {
        var s = DV.state, sm = DV.stepMode;
        byId('btn-run').disabled = s.running;
        byId('btn-pause').disabled = !s.running;
        if (s.paused) setLabel(byId('btn-pause'), '&#x25B6;', 'ui.btn.resume');
        else setLabel(byId('btn-pause'), '&#x23F8;', 'ui.btn.pause');

        var step = byId('btn-step-mode'), back = byId('btn-step-back'), fwd = byId('btn-step-fwd');
        step.disabled = s.running;
        step.classList.toggle('active', sm.active);
        if (sm.active) setLabel(step, '&#x23F9;', 'ui.btn.exit_steps');
        else setLabel(step, '&#x23ED;', 'ui.btn.step_mode');
        back.style.display = fwd.style.display = sm.active ? '' : 'none';
        back.disabled = sm.index === 0;
        fwd.disabled = sm.index === sm.steps.length;
    }

    function syncSpeed() {
        var v = parseInt(byId('speed-range').value, 10);
        DV.state.stepDelay = MIN_SPEED + MAX_SPEED - v;
        var name = v <= 300 ? 'slow' : v <= 700 ? 'normal' : v <= 1000 ? 'fast' : 'ultra';
        byId('speed-value').textContent = t('ui.speed.' + name);
    }

    function setupControls() {
        byId('btn-run').onclick = DV.run;
        byId('btn-pause').onclick = function() { DV.state.paused ? DV.resume() : DV.pause(); };
        byId('btn-reset').onclick = function() {
            DV.resetMode();
            DV.log('INFO', t('ui.log.reset'));
        };
        byId('btn-step-mode').onclick = function() { DV.stepMode.active ? DV.resetMode() : DV.startStepMode(); };
        byId('btn-step-fwd').onclick = function() { DV.stepTo(DV.stepMode.index + 1); };
        byId('btn-step-back').onclick = function() { DV.stepTo(DV.stepMode.index - 1); };
        byId('btn-copy-log').onclick = DV.copyLog;
        byId('btn-clear-log').onclick = DV.clearLog;

        var speed = byId('speed-range');
        speed.value = I18N.loadSpeed() || speed.value;
        speed.oninput = function() { syncSpeed(); I18N.saveSpeed(speed.value); };
        syncSpeed();

        each('.dv-collapse-toggle', function(toggle) {
            toggle.onclick = function() { expand(toggle, toggle.getAttribute('aria-expanded') !== 'true'); };
        });
        each('.dv-strategy-tab', function(tab) {
            tab.onclick = function() { switchTo(tab.dataset.strategy, firstMode(tab.dataset.strategy)); };
        });
        DV.onStateChange = syncControls;
    }

    /* ===== Sticky controls on scroll ===== */
    function setupStickyControls() {
        var controls = byId('global-controls');
        var placeholder = byId('controls-placeholder');

        window.addEventListener('scroll', function() {
            var fixed = controls.classList.contains('is-fixed');
            if (fixed && placeholder.getBoundingClientRect().top >= 0) {
                controls.classList.remove('is-fixed');
                placeholder.style.height = '';
            } else if (!fixed && controls.getBoundingClientRect().top < 0) {
                placeholder.style.height = controls.offsetHeight + parseFloat(getComputedStyle(controls).marginBottom) + 'px';
                controls.classList.add('is-fixed');
            }
        }, { passive: true });
    }

    /* ===== Bootstrap ===== */
    document.addEventListener('DOMContentLoaded', function() {
        setupStickyControls();
        I18N.onReady(function() {
            setupControls();
            var saved = readHash() || { strategy: DEFAULT_STRATEGY, mode: firstMode(DEFAULT_STRATEGY) };
            switchTo(saved.strategy, saved.mode);
        });
    });

    window.addEventListener('hashchange', function() {
        var saved = readHash();
        if (saved && (saved.strategy !== DV.state.strategy || saved.mode !== DV.state.mode)) {
            switchTo(saved.strategy, saved.mode);
        }
    });

    /* ===== i18n refresh: a run starts over, step mode keeps its place ===== */
    window.DV_refresh = function() {
        var index = DV.stepMode.active ? DV.stepMode.index : -1;
        syncSpeed();
        renderTexts();
        DV.resetMode();
        if (index >= 0) {
            DV.startStepMode();
            DV.stepTo(index);
        }
    };
})();
