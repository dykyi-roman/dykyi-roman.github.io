/* ===== Main App: Flow Switching, Mode Tabs, Controls ===== */

(function() {
    'use strict';

    /* Source articles shown after the mode description */
    var articles = {
        classic: { url: 'https://nvie.com/posts/a-successful-git-branching-model/', text: 'Read original article by Vincent Driessen' },
        trunk: { url: 'https://trunkbaseddevelopment.com/', text: 'Read Trunk Based Development guide' },
        github: { url: 'https://docs.github.com/en/get-started/using-github/github-flow', text: 'Read GitHub Flow documentation' },
        gitlab: { url: 'https://about.gitlab.com/topics/version-control/what-is-gitlab-flow/', text: 'Read GitLab Flow documentation' }
    };

    function byId(id) {
        return document.getElementById(id);
    }

    /* html comes from the flow files and i18n/*.json, which use <code> in some texts */
    function element(tag, className, html) {
        var el = document.createElement(tag);
        if (className) el.className = className;
        if (html !== undefined) el.innerHTML = html;
        return el;
    }

    function currentMode() {
        return GFV[GFV.state.flow][GFV.state.mode];
    }

    /* ===== URL Hash: #flow/mode ===== */
    function readHash() {
        var parts = location.hash.slice(1).split('/');
        var flow = GFV[parts[0]];
        if (!flow || !flow.modes || !flow.modes.some(function(m) { return m.id === parts[1]; })) return null;
        return { flow: parts[0], mode: parts[1] };
    }

    /* ===== Flow & Mode Switching ===== */
    function switchFlow(flowId, modeId) {
        GFV.state.flow = flowId;
        GFV.setAccentColors(flowId);

        document.querySelectorAll('.flow-tab').forEach(function(tab) {
            var active = tab.dataset.flow === flowId;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active);
        });

        renderModeTabs(flowId);
        GFV.showBranchRules(GFV[flowId].branchRules);
        switchMode(modeId || GFV[flowId].modes[0].id);
    }

    function renderModeTabs(flowId) {
        var tabs = byId('mode-tabs');
        tabs.textContent = '';
        GFV[flowId].modes.forEach(function(m) {
            var tab = element('button', 'mode-tab', GFV._t(flowId + '.modes.' + m.id + '.label', null, m.label));
            tab.dataset.mode = m.id;
            tab.setAttribute('role', 'tab');
            tab.onclick = function() { switchMode(m.id); };
            tabs.appendChild(tab);
        });
    }

    function switchMode(modeId) {
        var flowId = GFV.state.flow;
        GFV.state.mode = modeId;
        history.replaceState(null, '', '#' + flowId + '/' + modeId);

        document.querySelectorAll('.mode-tab').forEach(function(tab) {
            var active = tab.dataset.mode === modeId;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active);
        });

        showDescription(flowId, modeId);
        showDetails(flowId, modeId);
        restartMode();
    }

    /* Back to the start of the current scenario, whatever was playing */
    function restartMode() {
        GFV.stopFlow();
        GFV.exitStepMode();
        GFV.clearLog();
        currentMode().init();
    }

    /* ===== Texts Around the Graph ===== */
    function showDescription(flowId, modeId) {
        var mode = GFV[flowId].modes.find(function(m) { return m.id === modeId; });
        var desc = byId('pattern-desc');
        desc.innerHTML = GFV._t(flowId + '.modes.' + modeId + '.desc', null, mode.desc);

        var article = articles[flowId];
        if (article) {
            var link = element('a', 'pattern-desc-link', article.text);
            link.href = article.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            desc.append(' ', link);
        }
    }

    function detailsSection(titleKey, title, content) {
        var section = element('div', 'pattern-details-section');
        section.append(element('div', 'pattern-details-section-title', GFV._t(titleKey, null, title)), content);
        return section;
    }

    function showDetails(flowId, modeId) {
        var details = GFV[flowId].details[modeId];
        var prefix = flowId + '.details.' + modeId;

        var principles = element('ul', 'pattern-details-list');
        I18N.ta(prefix + '.principles', details.principles).forEach(function(text) {
            principles.appendChild(element('li', '', text));
        });

        var concepts = element('div', 'pattern-concepts-grid');
        I18N.to(prefix + '.concepts', details.concepts).forEach(function(c) {
            var concept = element('div', 'pattern-concept');
            concept.append(element('span', 'pattern-concept-term', c.term), element('span', 'pattern-concept-def', c.definition));
            concepts.appendChild(concept);
        });

        byId('pattern-details-body').replaceChildren(
            detailsSection('ui.details.principles', 'Principles', principles),
            detailsSection('ui.details.concepts', 'Key Concepts', concepts)
        );
        setExpanded('pattern-details', false);
        byId('pattern-details').style.display = 'block';

        showTradeoffs(details.tradeoffs, prefix + '.tradeoffs');
    }

    function tradeoffsColumn(kind, icon, title, items) {
        var column = element('div', 'tradeoffs-col');
        column.appendChild(element('div', 'tradeoffs-col-title ' + kind + 's', icon + ' ' + GFV._t('ui.tradeoffs.' + kind + 's', null, title)));
        items.forEach(function(text) { column.appendChild(element('div', 'tradeoffs-item ' + kind, text)); });
        return column;
    }

    function showTradeoffs(tradeoffs, prefix) {
        var grid = element('div', 'tradeoffs-grid');
        grid.append(
            tradeoffsColumn('pro', '&#x2705;', 'Pros', I18N.ta(prefix + '.pros', tradeoffs.pros)),
            tradeoffsColumn('con', '&#x274C;', 'Cons', I18N.ta(prefix + '.cons', tradeoffs.cons))
        );
        var when = element('div', 'tradeoffs-when', GFV._t(prefix + '.whenToUse', null, tradeoffs.whenToUse));
        when.prepend(element('div', 'tradeoffs-when-title', GFV._t('ui.tradeoffs.when', null, 'When to Use')));

        byId('tradeoffs-body').replaceChildren(grid, when);
        setExpanded('tradeoffs', false);
        byId('tradeoffs-panel').style.display = 'block';
    }

    /* ===== Controls ===== */
    function setExpanded(panel, expanded) {
        byId(panel + '-toggle').setAttribute('aria-expanded', expanded);
        byId(panel + '-body').classList.toggle('expanded', expanded);
    }

    function setupPanel(panel) {
        var toggle = byId(panel + '-toggle');
        toggle.onclick = function() {
            setExpanded(panel, toggle.getAttribute('aria-expanded') !== 'true');
        };
    }

    function setupSpeed() {
        var range = byId('speed-range');
        var names = [[300, 'slow', 'Slow'], [700, 'normal', 'Normal'], [1000, 'fast', 'Fast'], [Infinity, 'ultra', 'Ultra']];

        function apply() {
            var speed = parseInt(range.value, 10);
            var name = names.find(function(n) { return speed <= n[0]; });
            GFV.state.stepDelay = 1300 - speed;
            range.title = GFV._t('ui.speed.' + name[1], null, name[2]);
        }

        range.oninput = function() {
            apply();
            I18N.saveSpeed(range.value);
        };
        range.value = I18N.loadSpeed() || range.value;
        apply();
        return apply;
    }

    var refreshSpeed;

    function setupControls() {
        byId('btn-run').onclick = function() { currentMode().run(); };
        byId('btn-pause').onclick = function() {
            if (GFV.state.paused) GFV.resume(); else GFV.pause();
        };
        byId('btn-reset').onclick = function() {
            restartMode();
            GFV.log('REQUEST', GFV._t('ui.log.reset', null, 'State reset'));
        };

        byId('btn-step-mode').onclick = function() {
            if (GFV.stepMode.active) {
                restartMode();
            } else if (GFV.state.running) {
                GFV.switchToStepMode();
            } else {
                restartMode();
                GFV.startStepMode(currentMode().steps(), currentMode().stepOptions());
            }
        };
        byId('btn-step-fwd').onclick = GFV.stepForward;
        byId('btn-step-back').onclick = GFV.stepBack;

        byId('btn-copy-log').onclick = GFV.copyLog;
        byId('btn-clear-log').onclick = GFV.clearLog;

        setupPanel('pattern-details');
        setupPanel('tradeoffs');
        refreshSpeed = setupSpeed();

        document.querySelectorAll('.flow-tab').forEach(function(tab) {
            tab.onclick = function() { switchFlow(tab.dataset.flow); };
        });
    }

    /* ===== Bootstrap ===== */
    document.addEventListener('DOMContentLoaded', function() {
        I18N.onReady(function() {
            setupControls();
            I18N.applyToDOM();
            var saved = readHash() || { flow: 'classic' };
            switchFlow(saved.flow, saved.mode);
        });
    });

    window.addEventListener('hashchange', function() {
        var saved = readHash();
        if (saved && (saved.flow !== GFV.state.flow || saved.mode !== GFV.state.mode)) {
            switchFlow(saved.flow, saved.mode);
        }
    });

    /* Called by I18N after a language switch */
    window.GFV_refresh = function() {
        refreshSpeed();
        switchFlow(GFV.state.flow, GFV.state.mode);
    };

    /* ===== Sticky Global Controls ===== */
    document.addEventListener('DOMContentLoaded', function() {
        var controls = byId('global-controls');
        var placeholder = byId('controls-placeholder');
        var marginBottom = 10;

        function onScroll() {
            if (controls.classList.contains('is-fixed')) {
                if (placeholder.getBoundingClientRect().top >= 0) {
                    controls.classList.remove('is-fixed');
                    placeholder.classList.remove('is-active');
                    placeholder.style.height = '0';
                }
            } else if (controls.getBoundingClientRect().top <= 0) {
                placeholder.style.height = (controls.offsetHeight + marginBottom) + 'px';
                placeholder.classList.add('is-active');
                controls.classList.add('is-fixed');
            }
        }

        window.addEventListener('scroll', onScroll, { passive: true });
    });
})();
