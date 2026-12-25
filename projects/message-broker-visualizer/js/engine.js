/* ===== Engine: session, pause, stats, event log, cards, animation, matching ===== */

(function() {
    'use strict';

    const MBV = window.MBV = window.MBV || {};

    const LOG_LIMIT = 300;
    const MAX_QUEUE_DOTS = 15;
    const MAX_PIPES = 6;
    const CHART_SECONDS = 24;

    MBV.state = {
        broker: 'rabbitmq',
        mode: null,
        paused: false,
        errorArmed: false,
        confirmsEnabled: false,
        msgId: 0,
        sent: 0,
        delivered: 0,
        queued: 0,
    };

    MBV.t = function(key, params) {
        return I18N.t(key, params, key);
    };

    /* Every helper below takes an element or its id */
    MBV.el = function(target) {
        return typeof target === 'string' ? document.getElementById(target) : target;
    };

    MBV.esc = function(text) {
        return String(text).replace(/[&<>"']/g, ch => '&#' + ch.charCodeAt(0) + ';');
    };

    /* ===== Session =====
       A mode switch or a reset opens a new session. A promise made by the helpers below never
       resolves once its session is over, so a flow caught mid-flight stops where it stands
       instead of writing into the mode that replaced it. */
    let session = 0;
    let waiting = [];
    let resumeHooks = [];

    function scoped(start) {
        const own = session;
        return new Promise(resolve => start(() => { if (own === session) resolve(); }));
    }

    MBV.newSession = function() {
        session++;
        waiting = [];
        resumeHooks = [];
        activeDots = 0;
        MBV.el('animation-layer').innerHTML = '';
        MBV.armError(false);
        Object.assign(MBV.state, { paused: false, msgId: 0, sent: 0, delivered: 0, queued: 0 });
        throughput = { current: 0, history: new Array(CHART_SECONDS).fill(0) };
        renderStats();
        MBV.clearLog();
    };

    MBV.sleep = function(ms) {
        return scoped(done => setTimeout(done, ms));
    };

    MBV.later = function(fn, ms) {
        MBV.sleep(ms).then(fn);
    };

    /* ===== Pause: consumers stop, producers keep publishing ===== */
    MBV.onResume = function(fn) {
        resumeHooks.push(fn);
    };

    MBV.whenRunning = async function() {
        while (MBV.state.paused) await scoped(done => waiting.push(done));
    };

    MBV.setPaused = function(paused) {
        MBV.state.paused = paused;
        if (paused) return;
        resumeHooks.forEach(fn => fn());
        waiting.splice(0).forEach((done, i) => setTimeout(done, i * 150));
    };

    /* ===== Simulated failure: armed by the button, spent by the next message ===== */
    MBV.armError = function(armed) {
        MBV.state.errorArmed = armed;
        const btn = MBV.el('btn-error');
        btn.classList.toggle('armed', armed);
        btn.setAttribute('aria-pressed', armed);
    };

    MBV.takeError = function() {
        const armed = MBV.state.errorArmed;
        if (armed) MBV.armError(false);
        return armed;
    };

    /* ===== Stats ===== */
    let throughput = { current: 0, history: new Array(CHART_SECONDS).fill(0) };

    function renderStats() {
        MBV.setText('stat-sent', MBV.state.sent);
        MBV.setText('stat-delivered', MBV.state.delivered);
        MBV.setText('stat-queued', MBV.state.queued);
    }

    /* Registers one published message and returns its id */
    MBV.countSent = function(producerId) {
        MBV.state.sent++;
        throughput.current++;
        MBV.bump('sent-' + producerId);
        renderStats();
        return ++MBV.state.msgId;
    };

    MBV.countDelivered = function(consumerId) {
        MBV.state.delivered++;
        MBV.bump('count-' + consumerId);
        renderStats();
    };

    MBV.setQueued = function(count) {
        MBV.state.queued = count;
        renderStats();
    };

    MBV.addQueued = function(delta) {
        MBV.setQueued(MBV.state.queued + delta);
    };

    MBV.startThroughputTracker = function() {
        setInterval(() => {
            MBV.setText('stat-throughput', throughput.current);
            throughput.history.push(throughput.current);
            throughput.history.shift();
            throughput.current = 0;
            drawThroughputChart();
        }, 1000);
    };

    function drawThroughputChart() {
        const canvas = MBV.el('throughput-canvas');
        const ratio = window.devicePixelRatio || 1;
        const w = canvas.width = Math.round(canvas.clientWidth * ratio);
        const h = canvas.height = Math.round(canvas.clientHeight * ratio);
        const ctx = canvas.getContext('2d');
        const max = Math.max(...throughput.history, 1);
        const barW = w / throughput.history.length;
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--mbv-accent').trim();
        throughput.history.forEach((value, i) => {
            const barH = (value / max) * (h - 4 * ratio);
            ctx.fillRect(i * barW + ratio, h - barH - 2 * ratio, barW - 2 * ratio, barH);
        });
    }

    /* ===== Event Log ===== */
    MBV.log = function(type, text) {
        const logEl = MBV.el('event-log');
        const now = new Date();
        const time = now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0');
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        [['log-time', time], ['log-type ' + type, I18N.t('ui.log.type.' + type, null, type)], ['log-text', text]].forEach(([cls, value]) => {
            const span = document.createElement('span');
            span.className = cls;
            span.textContent = value;
            entry.appendChild(span);
        });
        logEl.appendChild(entry);
        while (logEl.children.length > LOG_LIMIT) logEl.firstChild.remove();
        logEl.scrollTop = logEl.scrollHeight;
    };

    MBV.clearLog = function() {
        MBV.el('event-log').innerHTML = '';
    };

    MBV.copyLog = function() {
        const lines = Array.from(document.querySelectorAll('#event-log .log-entry'),
            entry => Array.from(entry.children, span => span.textContent).join(' '));
        navigator.clipboard.writeText(lines.join('\n')).then(() => {
            MBV.setText('btn-copy-log', MBV.t('ui.btn.copied'));
            setTimeout(() => MBV.setText('btn-copy-log', MBV.t('ui.btn.copy')), 1500);
        }).catch(error => console.warn('Clipboard is not available', error));
    };

    /* ===== DOM helpers ===== */
    MBV.setText = function(target, value) {
        const node = MBV.el(target);
        if (node) node.textContent = value;
    };

    MBV.bump = function(target) {
        const node = MBV.el(target);
        if (node) node.textContent = Number(node.textContent) + 1;
    };

    /* Puts a class on for a moment */
    MBV.pulse = function(target, cls, ms) {
        const node = MBV.el(target);
        if (!node) return;
        node.classList.add(cls);
        setTimeout(() => node.classList.remove(cls), ms);
    };

    MBV.flashCard = function(id, type) {
        MBV.pulse('card-' + id, 'card-flash-' + type, 600);
        if (type === 'red') MBV.pulse('card-' + id, 'shake', 600);
    };

    MBV.addBadge = function(id, text, type) {
        const badges = MBV.el('badges-' + id);
        if (!badges) return;
        const badge = document.createElement('span');
        badge.className = 'badge badge-' + type;
        badge.textContent = text;
        badges.appendChild(badge);
        setTimeout(() => badge.remove(), 3000);
    };

    /* A card reports a failure: red flash, shake and a badge */
    MBV.showFailure = function(id, text) {
        MBV.flashCard(id, 'red');
        MBV.addBadge(id, text, 'nack');
    };

    /* ===== Layout ===== */
    MBV.renderLayout = function({ producers, broker, consumers, extra = '' }) {
        MBV.el('producers-col').innerHTML = producers;
        MBV.el('broker-body').innerHTML = broker;
        MBV.el('consumers-col').innerHTML = consumers;
        MBV.el('extra-panels').innerHTML = extra;
    };

    /* stats: [[label key, id of the counter], ...] */
    function card({ id, name, icon, port, header = '', body = '', stats, footer = '' }) {
        return `
        <div class="card" id="card-${id}">
            <span class="port port-${port}" id="port-${id}"></span>
            <div class="card-header">
                <span class="card-icon">${icon}</span>
                <span class="card-name">${name}</span>
                ${header}
            </div>
            ${body}
            <div class="card-stats">${stats.map(([label, counter]) => `<span class="card-stat">${MBV.t(label)}: <b id="${counter}">0</b></span>`).join('')}</div>
            ${footer}
            <div class="card-badges" id="badges-${id}"></div>
        </div>`;
    }

    MBV.producerCard = function({ id, name, icon = '\uD83D\uDCE4', body = '', button = MBV.t('ui.btn.send'), stats = [['ui.card.sent', 'sent-' + id]] }) {
        return card({
            id, name, icon, stats, port: 'right',
            body: `${body}<button class="card-send-btn" id="send-${id}">${button}</button>`,
        });
    };

    MBV.consumerCard = function({ id, name, icon = '\uD83D\uDCE5', body = '', toggle = false, footer = '', stats = [['ui.card.received', 'count-' + id]] }) {
        return card({
            id, name, icon, body, footer, stats, port: 'left',
            header: toggle ? `<button class="toggle-connect-btn" id="toggle-${id}">${MBV.t('ui.btn.disconnect')}</button>` : '',
        });
    };

    MBV.progressBar = function(id) {
        return `<div class="card-progress"><div class="card-progress-fill" id="progress-${id}"></div></div>`;
    };

    MBV.onSend = function(id, handler) {
        MBV.el('send-' + id).onclick = handler;
    };

    MBV.onToggle = function(id, handler) {
        const btn = MBV.el('toggle-' + id);
        btn.onclick = () => {
            const connected = !btn.classList.toggle('disconnected');
            MBV.el('card-' + id).classList.toggle('disconnected', !connected);
            btn.textContent = MBV.t(connected ? 'ui.btn.disconnect' : 'ui.btn.connect');
            handler(connected);
        };
    };

    /* Buttons that put a prepared value into the input they are drawn for */
    MBV.quickKeys = function(inputId, values) {
        return `<div class="quick-keys">${values.map(v => `<button class="quick-key-btn" data-input="${inputId}" data-key="${MBV.esc(v)}">${MBV.esc(v)}</button>`).join('')}</div>`;
    };

    MBV.bindQuickKeys = function() {
        document.querySelectorAll('.quick-key-btn').forEach(btn => {
            btn.onclick = () => {
                const input = MBV.el(btn.dataset.input);
                input.value = btn.dataset.key;
                input.dispatchEvent(new Event('input'));
            };
        });
    };

    /* ===== Animation ===== */
    let activeDots = 0;

    /* Calls onFrame(0..1) for `duration` ms. A hidden tab gets no frames, so a timer ends the run there. */
    function tween(duration, onFrame, isAlive = () => true) {
        return scoped(done => {
            let start = null;
            let finished = false;
            const finish = () => {
                if (finished) return;
                finished = true;
                clearTimeout(timer);
                done();
            };
            const timer = setTimeout(finish, duration + 500);
            requestAnimationFrame(function step(now) {
                if (finished) return;
                if (start === null) start = now;
                const t = Math.min((now - start) / duration, 1);
                if (!isAlive()) return finish();
                onFrame(t);
                if (t < 1) requestAnimationFrame(step);
                else finish();
            });
        });
    }

    /* Centre of a node inside the visualisation. Ports are hidden on narrow screens: their card stands in. */
    function centerOf(node) {
        let rect = node.getBoundingClientRect();
        if (!rect.width) rect = node.parentElement.getBoundingClientRect();
        const area = MBV.el('viz-area').getBoundingClientRect();
        return { x: rect.left + rect.width / 2 - area.left, y: rect.top + rect.height / 2 - area.top };
    }

    function pipeLayer() {
        const layer = MBV.el('animation-layer');
        let svg = layer.querySelector('.pipe-svg');
        if (!svg) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'pipe-svg');
            layer.prepend(svg);
        }
        return svg;
    }

    function drawPipe(d, color, duration) {
        const paths = ['pipe-bg', 'pipe-flow'].map(cls => {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            path.setAttribute('class', cls);
            pipeLayer().appendChild(path);
            return path;
        });
        const flow = paths[1];
        const length = flow.getTotalLength();
        if (color) flow.style.stroke = color;
        flow.style.strokeDasharray = length;
        flow.style.strokeDashoffset = length;
        flow.style.transition = `stroke-dashoffset ${duration}ms ease-in-out`;
        requestAnimationFrame(() => { flow.style.strokeDashoffset = '0'; });
        return () => paths.forEach(path => {
            path.style.transition = '';
            path.classList.add('pipe-fade');
            setTimeout(() => path.remove(), 600);
        });
    }

    function makeDot(cls, label) {
        const dot = document.createElement('div');
        dot.className = cls;
        if (label) {
            const text = document.createElement('span');
            text.className = 'dot-label';
            text.textContent = label;
            dot.appendChild(text);
        }
        return dot;
    }

    /* Flies a dot between two nodes. `stopAt` below 1 loses it on the way. */
    MBV.animateDot = async function(from, to, { label = '', color = null, cssClass = '', duration = 400, stopAt = 1 } = {}) {
        const source = MBV.el(from);
        const target = MBV.el(to);
        if (!source || !target || !source.isConnected || !target.isConnected) return;

        const a = centerOf(source);
        const b = centerOf(target);
        const c1 = { x: a.x + (b.x - a.x) * 0.3, y: a.y - 30 };
        const c2 = { x: a.x + (b.x - a.x) * 0.7, y: b.y - 30 };

        const own = session;
        const removePipe = activeDots < MAX_PIPES
            ? drawPipe(`M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`, color, duration)
            : () => {};

        const dot = makeDot('flying-dot ' + cssClass, label);
        if (color) dot.style.background = color;
        const place = progress => {
            const t = progress * stopAt;
            const u = 1 - t;
            const at = axis => u * u * u * a[axis] + 3 * u * u * t * c1[axis] + 3 * u * t * t * c2[axis] + t * t * t * b[axis];
            dot.style.left = (at('x') - 5) + 'px';
            dot.style.top = (at('y') - 5) + 'px';
        };
        place(0);
        MBV.el('animation-layer').appendChild(dot);

        activeDots++;
        await tween(duration * stopAt, place);
        if (own === session) activeDots--;
        dot.remove();
        removePipe();
    };

    /* Runs a dot through a node: a message passing a queue or a channel */
    MBV.animateInside = async function(target, { label = '', duration = 400, reverse = false } = {}) {
        const node = MBV.el(target);
        const dot = makeDot('queue-traversal-dot', label);
        node.appendChild(dot);
        const padding = 14;
        const width = node.offsetWidth - padding * 2;
        await tween(duration, t => {
            const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            dot.style.left = padding + width * (reverse ? 1 - eased : eased) + 'px';
        });
        dot.remove();
    };

    /* Fills the progress bar of a card; stops early when `isAlive` says so */
    MBV.animateProgress = async function(id, ms, isAlive) {
        const bar = MBV.el('progress-' + id);
        await tween(ms, t => { bar.style.width = t * 100 + '%'; }, isAlive);
        if (isAlive()) bar.style.width = '0%';
    };

    /* Shows `count` waiting messages as dots */
    MBV.setQueueDots = function(target, count) {
        const box = MBV.el(target);
        const shown = Array.from(box.querySelectorAll('.queue-dot:not(.removing)'));
        const wanted = Math.min(count, MAX_QUEUE_DOTS);
        shown.slice(0, Math.max(0, shown.length - wanted)).forEach(dot => {
            dot.classList.add('removing');
            dot.classList.remove('visible');
            setTimeout(() => dot.remove(), 250);
        });
        for (let i = shown.length; i < wanted; i++) {
            const dot = document.createElement('div');
            dot.className = 'queue-dot';
            box.appendChild(dot);
            requestAnimationFrame(() => requestAnimationFrame(() => dot.classList.add('visible')));
        }
    };

    /* ===== Matching ===== */

    /* RabbitMQ topic binding: * is exactly one word, # is zero or more */
    MBV.matchTopic = function(pattern, routingKey) {
        const words = pattern.split('.');
        const key = routingKey.split('.');
        const match = (w, k) => {
            if (w === words.length) return k === key.length;
            if (words[w] === '#') {
                for (let i = k; i <= key.length; i++) if (match(w + 1, i)) return true;
                return false;
            }
            return k < key.length && (words[w] === '*' || words[w] === key[k]) && match(w + 1, k + 1);
        };
        return match(0, 0);
    };

    /* Redis glob: * any run, ? one character, [abc] [a-z] [^a] a class, \x a literal */
    MBV.matchGlob = function(pattern, text) {
        const literal = ch => ch.replace(/[\\^$.*+?()[\]{}|\/-]/g, '\\$&');
        let source = '';
        for (let i = 0; i < pattern.length; i++) {
            const ch = pattern[i];
            const close = ch === '[' ? pattern.indexOf(']', i + 1) : -1;
            if (ch === '*') source += '[\\s\\S]*';
            else if (ch === '?') source += '[\\s\\S]';
            else if (ch === '\\' && i + 1 < pattern.length) source += literal(pattern[++i]);
            else if (close > i + 1) {
                const negated = pattern[i + 1] === '^';
                const body = pattern.slice(i + 1 + (negated ? 1 : 0), close)
                    .replace(/[\\^[]/g, '\\$&')
                    .replace(/(\w)-(\w)/g, (range, a, b) => (a > b ? `${b}-${a}` : range));
                source += `[${negated ? '^' : ''}${body}]`;
                i = close;
            } else source += literal(ch);
        }
        return new RegExp(`^${source}$`).test(text);
    };

    /* murmur2, the hash of Kafka's default partitioner: a key lands where a real producer would put it */
    MBV.murmur2 = function(text) {
        const data = new TextEncoder().encode(text);
        const m = 0x5bd1e995;
        const tail = data.length & ~3;
        let h = 0x9747b28c ^ data.length;
        for (let i = 0; i < tail; i += 4) {
            let k = data[i] | data[i + 1] << 8 | data[i + 2] << 16 | data[i + 3] << 24;
            k = Math.imul(k, m);
            k = Math.imul(k ^ k >>> 24, m);
            h = Math.imul(h, m) ^ k;
        }
        if (tail < data.length) {
            for (let i = data.length - 1; i >= tail; i--) h ^= data[i] << 8 * (i - tail);
            h = Math.imul(h, m);
        }
        h = Math.imul(h ^ h >>> 13, m);
        return h ^ h >>> 15;
    };

    MBV.partitionForKey = function(key, partitions) {
        return (MBV.murmur2(key) & 0x7fffffff) % partitions;
    };

    MBV.pickRandom = function(items) {
        return items[Math.floor(Math.random() * items.length)];
    };
})();
