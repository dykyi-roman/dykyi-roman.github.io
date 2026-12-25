/* ===== App: broker and mode switching, global controls ===== */

(function() {
    'use strict';

    const BROKERS = ['rabbitmq', 'kafka', 'redis'];
    const BURST_SIZE = 5;
    const BURST_INTERVAL = 200;

    const el = MBV.el;
    const t = MBV.t;

    /* The reader's own choice; mode 7 turns confirms on without touching it */
    let confirmsChoice = false;

    /* Sets a label that a language switch will translate again */
    function setLabel(id, key) {
        el(id).dataset.i18n = key;
        el(id).textContent = t(key);
    }

    /* ===== Address: #broker/mode ===== */
    function readHash() {
        const [broker, mode] = location.hash.slice(1).split('/');
        return BROKERS.includes(broker) && MBV[broker].modes.includes(mode) ? { broker, mode } : null;
    }

    /* ===== Switching ===== */
    function switchTo(broker, mode = MBV[broker].modes[0]) {
        MBV.state.broker = broker;
        MBV.state.mode = mode;
        history.replaceState(null, '', `#${broker}/${mode}`);
        document.documentElement.dataset.broker = broker;   // picks the accent colours in style.css

        document.querySelectorAll('.broker-tab').forEach(tab => markTab(tab, tab.dataset.broker === broker));
        renderModeTabs();
        el('broker-name').textContent = t('mb.broker.' + broker);
        el('pattern-desc').textContent = t(`${broker}.modes.${mode}.desc`);
        renderDetails(`${broker}.details.${mode}`);
        /* A Kafka record is never taken out of its log: what grows is the distance to the readers */
        setLabel('stat-queued-label', broker === 'kafka' ? 'ui.stat.lag' : 'ui.stat.in_queue');

        const forced = broker === 'rabbitmq' && mode === 'confirms';
        el('confirm-toggle-wrap').hidden = broker !== 'rabbitmq';
        el('toggle-confirms').disabled = forced;
        el('toggle-confirms').checked = MBV.state.confirmsEnabled = forced || confirmsChoice;

        MBV.restartMode();
    }

    /* Starts the current mode from scratch, optionally with its own settings */
    MBV.restartMode = function(settings) {
        MBV.newSession();
        renderPause();
        MBV[MBV.state.broker][MBV.state.mode].init(settings);
    };

    function markTab(tab, active) {
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', active);
    }

    function renderModeTabs() {
        const { broker, mode } = MBV.state;
        el('mode-tabs').innerHTML = MBV[broker].modes.map(id =>
            `<button class="mode-tab" data-mode="${id}" role="tab">${t(`${broker}.modes.${id}.label`)}</button>`).join('');
        document.querySelectorAll('.mode-tab').forEach(tab => {
            markTab(tab, tab.dataset.mode === mode);
            tab.onclick = () => {
                switchTo(broker, tab.dataset.mode);
                document.querySelector('.mode-tab.active').focus({ preventScroll: true });
            };
        });
        /* On a phone the row of tabs is wider than the screen: keep the active one in sight */
        const tabs = el('mode-tabs');
        const active = tabs.querySelector('.active');
        tabs.scrollLeft = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    }

    function renderDetails(prefix) {
        const principles = I18N.ta(prefix + '.principles');
        const concepts = I18N.to(prefix + '.concepts');
        const section = (key, content) => `
            <div class="pattern-details-section">
                <div class="pattern-details-section-title">${t(key)}</div>
                ${content}
            </div>`;
        el('pattern-details-body').innerHTML =
            section('ui.details.principles', `<ul class="pattern-details-list">${principles.map(p => `<li>${MBV.esc(p)}</li>`).join('')}</ul>`) +
            section('ui.details.concepts', `<div class="pattern-concepts-grid">${concepts.map(c => `
                <div class="pattern-concept">
                    <span class="pattern-concept-term">${MBV.esc(c.term)}</span>
                    <span class="pattern-concept-def">${MBV.esc(c.definition)}</span>
                </div>`).join('')}</div>`);
    }

    /* ===== Broker status ===== */
    let statusTimer = null;

    function renderStatus(status = MBV.state.paused ? 'paused' : 'live') {
        clearTimeout(statusTimer);
        el('broker-status').className = 'broker-status ' + status;
        setLabel('broker-status', 'ui.status.' + status);
    }

    MBV.flashStatus = function(status) {
        renderStatus(status);
        statusTimer = setTimeout(() => renderStatus(), 1500);
    };

    function renderPause() {
        const { paused } = MBV.state;
        el('btn-pause-icon').textContent = paused ? '\u25B6' : '\u23F8';
        setLabel('btn-pause-label', paused ? 'ui.btn.resume' : 'ui.btn.pause');
        renderStatus();
    }

    /* ===== Controls ===== */
    function setupControls() {
        el('btn-burst').onclick = () => {
            const send = () => document.querySelectorAll('.card-send-btn').forEach(btn => btn.click());
            send();
            for (let i = 1; i < BURST_SIZE; i++) MBV.later(send, i * BURST_INTERVAL);
        };

        el('btn-error').onclick = () => {
            MBV.armError(!MBV.state.errorArmed);
            MBV.log('ERROR', t(MBV.state.errorArmed ? 'ui.log.error_armed' : 'ui.log.error_disarmed'));
        };

        el('btn-pause').onclick = () => {
            const paused = !MBV.state.paused;
            MBV.log(paused ? 'ERROR' : 'ACK', t(paused ? 'ui.log.paused' : 'ui.log.resumed'));
            MBV.setPaused(paused);
            renderPause();
        };

        el('btn-reset').onclick = () => {
            switchTo(MBV.state.broker, MBV.state.mode);
            MBV.log('ACK', t('ui.log.reset'));
        };

        el('btn-copy-log').onclick = MBV.copyLog;
        el('btn-clear-log').onclick = MBV.clearLog;

        el('toggle-confirms').onchange = event => {
            confirmsChoice = MBV.state.confirmsEnabled = event.target.checked;
            MBV.log('CONFIRM', t(confirmsChoice ? 'ui.log.confirms_on' : 'ui.log.confirms_off'));
        };

        el('pattern-details-toggle').onclick = event => {
            const expanded = el('pattern-details-body').classList.toggle('expanded');
            event.currentTarget.setAttribute('aria-expanded', expanded);
        };

        document.querySelectorAll('.broker-tab').forEach(tab => {
            tab.onclick = () => switchTo(tab.dataset.broker);
        });
    }

    /* The control bar stays in reach: it is fixed to the top once the page scrolls past it */
    function setupStickyControls() {
        const controls = el('global-controls');
        const placeholder = el('controls-placeholder');
        window.addEventListener('scroll', () => {
            const fixed = controls.classList.contains('is-fixed');
            const past = (fixed ? placeholder : controls).getBoundingClientRect().top < 0;
            if (past === fixed) return;
            placeholder.style.height = past ? controls.offsetHeight + 10 + 'px' : '0';
            placeholder.classList.toggle('is-active', past);
            controls.classList.toggle('is-fixed', past);
        }, { passive: true });
    }

    /* ===== Boot ===== */
    document.addEventListener('DOMContentLoaded', () => {
        setupStickyControls();
        I18N.onReady(() => {
            setupControls();
            MBV.startThroughputTracker();
            const saved = readHash() || { broker: BROKERS[0] };
            switchTo(saved.broker, saved.mode);
        });
    });

    window.addEventListener('hashchange', () => {
        const saved = readHash();
        if (saved && (saved.broker !== MBV.state.broker || saved.mode !== MBV.state.mode)) switchTo(saved.broker, saved.mode);
    });

    /* Called by I18N after a language switch */
    window.MBV_refresh = () => switchTo(MBV.state.broker, MBV.state.mode);
})();
