/* ===== App: navigation, text panels, bootstrap ===== */

(function() {
    'use strict';

    var categories = {
        sorting: ['bubble-sort', 'selection-sort', 'insertion-sort', 'merge-sort', 'quick-sort', 'heap-sort', 'counting-sort', 'radix-sort'],
        searching: ['linear-search', 'binary-search', 'jump-search', 'interpolation-search'],
        graph: ['bfs', 'dfs', 'dijkstra', 'a-star', 'bellman-ford', 'kruskal', 'prim'],
        tree: ['bst-operations', 'avl-tree', 'red-black-tree', 'trie'],
        dp: ['fibonacci', 'knapsack', 'lcs', 'lis', 'coin-change'],
        string: ['kmp', 'rabin-karp', 'boyer-moore', 'levenshtein'],
        hashing: ['hash-table']
    };

    /* Shown in the navigation, not written yet */
    var planned = {
        'bellman-ford': 'Bellman-Ford', 'kruskal': 'Kruskal', 'prim': 'Prim',
        'avl-tree': 'AVL Tree', 'red-black-tree': 'Red-Black Tree', 'trie': 'Trie',
        'knapsack': 'Knapsack', 'lcs': 'LCS', 'lis': 'LIS', 'coin-change': 'Coin Change'
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function categoryOf(algorithm) {
        return Object.keys(categories).find(function(id) { return categories[id].indexOf(algorithm) !== -1; });
    }

    /* ===== Navigation ===== */
    function select(tab, on) {
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', on);
    }

    function renderAlgorithms(category) {
        byId('av-nav').replaceChildren.apply(byId('av-nav'), categories[category].map(function(id) {
            var ready = Boolean(AV[id]);
            return AV.el('button', {
                'class': 'av-tab' + (ready ? '' : ' disabled'), role: 'tab', 'data-algorithm': id,
                disabled: ready ? null : '', title: ready ? null : AV.tr('ui.tooltip.coming_soon', null, 'Coming soon')
            }, AV.tr(id + '.name', null, ready ? AV[id].name : planned[id]));
        }));
    }

    function renderModes(mode) {
        var modes = AV[mode.algorithm].modes;
        byId('mode-tabs').hidden = modes.length === 1;
        byId('mode-tabs').replaceChildren.apply(byId('mode-tabs'), modes.map(function(item) {
            var tab = AV.el('button', { 'class': 'mode-tab', role: 'tab' }, AV.modeText(AV.getMode(mode.algorithm, item.id), 'label'));
            select(tab, item.id === mode.id);
            tab.onclick = function() { open(mode.algorithm, item.id); };
            return tab;
        }));
    }

    function renderNavigation(mode) {
        var category = categoryOf(mode.algorithm);
        document.querySelectorAll('.av-category').forEach(function(tab) {
            select(tab, tab.dataset.category === category);
        });
        renderAlgorithms(category);
        document.querySelectorAll('.av-tab').forEach(function(tab) {
            select(tab, tab.dataset.algorithm === mode.algorithm);
        });
        renderModes(mode);
        /* style.css has accent colours for every algorithm */
        document.documentElement.dataset.algorithm = mode.algorithm;
    }

    /* ===== Text Panels ===== */
    function section(title, body) {
        return AV.el('div', { 'class': 'av-details-section' }, [
            AV.el('div', { 'class': 'av-details-section-title' }, title),
            body
        ]);
    }

    function renderDetails(details, key) {
        byId('av-details-body').replaceChildren(
            section(AV.tr('ui.details.principles', null, 'Principles'),
                AV.el('ul', { 'class': 'av-details-list' }, I18N.ta(key + '.principles', details.principles).map(function(text) {
                    return AV.el('li', null, text);
                }))
            ),
            section(AV.tr('ui.details.concepts', null, 'Key Concepts'),
                AV.el('div', { 'class': 'av-concepts-grid' }, I18N.to(key + '.concepts', details.concepts).map(function(concept) {
                    return AV.el('div', { 'class': 'av-concept' }, [
                        AV.el('span', { 'class': 'av-concept-term' }, concept.term),
                        AV.el('span', { 'class': 'av-concept-def' }, concept.definition)
                    ]);
                }))
            )
        );
    }

    function renderTradeoffs(tradeoffs, key) {
        function column(side, title, items) {
            return AV.el('div', { 'class': 'tradeoffs-col' }, [
                AV.el('div', { 'class': 'tradeoffs-col-title ' + side + 's' }, title)
            ].concat(items.map(function(text) {
                return AV.el('div', { 'class': 'tradeoffs-item ' + side }, text);
            })));
        }
        byId('tradeoffs-body').replaceChildren(
            AV.el('div', { 'class': 'tradeoffs-grid' }, [
                column('pro', '✅ ' + AV.tr('ui.tradeoffs.pros', null, 'Pros'), I18N.ta(key + '.pros', tradeoffs.pros)),
                column('con', '❌ ' + AV.tr('ui.tradeoffs.cons', null, 'Cons'), I18N.ta(key + '.cons', tradeoffs.cons))
            ]),
            AV.el('div', { 'class': 'tradeoffs-when' }, [
                AV.el('div', { 'class': 'tradeoffs-when-title' }, AV.tr('ui.tradeoffs.when', null, 'When to Use')),
                AV.tr(key + '.whenToUse', null, tradeoffs.whenToUse)
            ])
        );
    }

    /* The verdict (type) is not a text: it stays in the algorithm file, the translation has only name and role */
    function renderComplexity(rules, key) {
        var looks = { good: ['allowed', '✅'], bad: ['forbidden', '❌'], info: ['info', '🔹'] };
        byId('dep-rules-body').replaceChildren.apply(byId('dep-rules-body'), I18N.to(key, rules).map(function(rule, i) {
            var look = looks[rules[i].type];
            return AV.el('div', { 'class': 'dep-rule ' + look[0] }, [
                AV.el('span', { 'class': 'dep-rule-icon' }, look[1]),
                AV.el('span', null, [AV.el('strong', null, rule.name), ' — ' + rule.role])
            ]);
        }));
    }

    function renderLegend(items) {
        byId('av-legend').replaceChildren.apply(byId('av-legend'), items.map(function(item) {
            return AV.el('div', { 'class': 'av-legend-item' }, [
                AV.el('span', { 'class': 'av-legend-swatch av-legend-' + item.swatch }),
                AV.tr('av.legend.' + item.key, null, item.text)
            ]);
        }));
    }

    function renderTexts(mode) {
        var algorithm = AV[mode.algorithm];
        var key = mode.algorithm + '.details.' + mode.id;
        document.documentElement.lang = I18N.lang;
        byId('av-desc').textContent = AV.modeText(mode, 'desc');
        renderDetails(algorithm.details[mode.id], key);
        renderTradeoffs(algorithm.details[mode.id].tradeoffs, key + '.tradeoffs');
        renderComplexity(algorithm.depRules, mode.algorithm + '.depRules');
        renderLegend(mode.legend);
    }

    /* ===== Opening a Mode ===== */
    function open(algorithm, modeId) {
        var mode = AV.getMode(algorithm, modeId || AV[algorithm].modes[0].id);
        history.replaceState(null, '', '#' + mode.algorithm + '/' + mode.id);
        renderNavigation(mode);
        renderTexts(mode);
        document.querySelectorAll('.av-page [aria-expanded="true"]').forEach(toggle);
        AV.player.load(mode, mode.data());
    }

    /* #bfs/standard or #bfs; anything else opens the first algorithm */
    function openFromHash() {
        var parts = location.hash.slice(1).split('/');
        var known = categoryOf(parts[0]) && AV[parts[0]];
        if (!known) open('bubble-sort');
        else open(parts[0], AV.getMode(parts[0], parts[1]) ? parts[1] : null);
    }

    /* ===== Controls ===== */
    function toggle(button) {
        var expanded = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', !expanded);
        byId(button.getAttribute('aria-controls')).classList.toggle('expanded', !expanded);
    }

    function applySpeed() {
        var range = byId('speed-range');
        var speed = Number(range.value);
        var name = speed <= 300 ? ['ui.speed.slow', 'Slow'] :
            speed <= 700 ? ['ui.speed.normal', 'Normal'] :
            speed <= 1000 ? ['ui.speed.fast', 'Fast'] : ['ui.speed.ultra', 'Ultra'];
        AV.player.beat = 1300 - speed;
        range.title = AV.tr(name[0], null, name[1]);
    }

    function bindControls() {
        AV.player.bindControls();

        byId('speed-range').value = I18N.loadSpeed() || byId('speed-range').value;
        byId('speed-range').oninput = function() {
            applySpeed();
            I18N.saveSpeed(this.value);
        };
        applySpeed();

        ['av-details-toggle', 'tradeoffs-toggle'].forEach(function(id) {
            byId(id).onclick = function() { toggle(this); };
        });
        document.querySelectorAll('.av-category').forEach(function(tab) {
            tab.onclick = function() { open(categories[tab.dataset.category][0]); };
        });
        byId('av-nav').onclick = function(event) {
            var tab = event.target.closest('.av-tab');
            if (tab && !tab.disabled) open(tab.dataset.algorithm);
        };
        window.addEventListener('hashchange', openFromHash);
    }

    /* The controls stay in sight while the page scrolls */
    function stickControls() {
        var controls = byId('global-controls');
        var placeholder = byId('controls-placeholder');
        var gap = 10;

        window.addEventListener('scroll', function() {
            var fixed = controls.classList.contains('is-fixed');
            var past = (fixed ? placeholder : controls).getBoundingClientRect().top;
            if (fixed === (past < 0)) return;
            placeholder.style.height = fixed ? '0' : (controls.offsetHeight + gap) + 'px';
            placeholder.classList.toggle('is-active', !fixed);
            controls.classList.toggle('is-fixed', !fixed);
        }, { passive: true });
    }

    document.addEventListener('DOMContentLoaded', function() {
        stickControls();
        I18N.onReady(function() {
            bindControls();
            I18N.applyToDOM();
            openFromHash();
        });
    });

    /* I18N.switchLang() calls it after the new texts are loaded */
    window.AV_refresh = function() {
        renderNavigation(AV.player.mode);
        renderTexts(AV.player.mode);
        applySpeed();
        AV.player.refresh();
    };
})();
