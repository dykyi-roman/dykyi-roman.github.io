/* ===== Redis: Pub/Sub, pattern subscriptions, Streams, Event Sourcing ===== */

(function() {
    'use strict';

    const t = MBV.t;
    const CHANNELS = ['notifications', 'chat:room1', 'alerts', 'events:created'];
    const VISIBLE_ENTRIES = 10;

    /* ===== Pub/Sub: a channel stores nothing, a message goes to whoever listens right now ===== */

    class PubSub {
        /* subs: [{ id, name, mode: 'subscribe' | 'psubscribe', pattern }] */
        constructor(subs) {
            this.subs = subs.map(s => ({ ...s, connected: true }));
            this.channels = [];
        }

        channelsHtml() {
            return CHANNELS.map(name => this.channelHtml(name)).join('');
        }

        channelHtml(name) {
            const n = this.channels.push(name) - 1;
            return `
            <div class="channel-row" id="channel-${n}">
                <span class="port port-left" id="channel-${n}-port-l"></span>
                <span class="channel-name">${MBV.esc(name)}</span>
                <span class="channel-subs-count" id="channel-${n}-subs"></span>
                <span class="port port-right" id="channel-${n}-port-r"></span>
            </div>`;
        }

        /* A channel exists as soon as someone publishes to it */
        rowOf(name) {
            if (!this.channels.includes(name)) {
                MBV.el('broker-body').insertAdjacentHTML('beforeend', this.channelHtml(name));
                this.renderCounts();
            }
            return 'channel-' + this.channels.indexOf(name);
        }

        listenersOf(channel) {
            return this.subs.filter(s => s.connected && (s.mode === 'psubscribe' ? MBV.matchGlob(s.pattern, channel) : s.pattern === channel));
        }

        renderCounts() {
            this.channels.forEach((name, n) => MBV.setText(`channel-${n}-subs`, t('redis.ui.subs', { count: this.listenersOf(name).length })));
        }

        bind() {
            this.subs.forEach(s => MBV.onToggle(s.id, connected => {
                s.connected = connected;
                this.renderCounts();
            }));
            this.renderCounts();
        }

        async publish(producerId, channel) {
            const fail = MBV.takeError();
            const id = MBV.countSent(producerId);
            MBV.log('SEND', t('redis.log.publish', { id, channel }));
            const row = this.rowOf(channel);
            await MBV.animateDot('port-' + producerId, row + '-port-l', { label: channel, duration: 300 });
            await MBV.animateInside(row, { label: '#' + id, duration: 300 });

            const listeners = this.listenersOf(channel);
            this.subs.filter(s => s.connected && !listeners.includes(s)).forEach(s => MBV.pulse('card-' + s.id, 'dimmed', 600));
            listeners.filter(s => s.mode === 'psubscribe').forEach(s => {
                MBV.pulse('pattern-tag-' + s.id, 'matched', 1000);
                MBV.log('PMATCH', t('redis.log.pmatch', { channel, pattern: s.pattern, worker: s.name }));
            });
            if (!listeners.length) return MBV.log('ERROR', t('redis.log.no_subs', { id, channel }));
            MBV.log('ROUTE', t('redis.log.publish_reply', { id, count: listeners.length }));

            const failing = fail && MBV.pickRandom(listeners);
            MBV.addQueued(listeners.length);
            await MBV.whenRunning();
            MBV.addQueued(-listeners.length);
            listeners.forEach(s => this.deliver(s, id, channel, row, s === failing));
        }

        async deliver(sub, id, channel, row, fail) {
            if (sub.connected) await MBV.animateDot(row + '-port-r', 'port-' + sub.id, { label: '#' + id, duration: 350 });
            if (!sub.connected) return MBV.log('ERROR', t('redis.log.missed', { id, worker: sub.name }));
            if (fail) {
                MBV.showFailure(sub.id, `CRASH #${id}`);
                return MBV.log('ERROR', t('redis.log.crash', { id, worker: sub.name }));
            }
            MBV.countDelivered(sub.id);
            MBV.log('RECV', t('redis.log.recv', { id, worker: sub.name, channel }));
        }
    }

    /* ===== Stream: an append-only log with generated ids ===== */

    class Stream {
        constructor() {
            this.entries = [];
            this.lastMs = 0;
            this.sequence = 0;
        }

        /* <ms>-<seq>: the sequence grows only when two entries share a millisecond */
        add(entry) {
            const ms = Math.max(Date.now(), this.lastMs);
            this.sequence = ms === this.lastMs ? this.sequence + 1 : 0;
            this.lastMs = ms;
            const added = { ...entry, id: `${ms}-${this.sequence}` };
            this.entries.push(added);
            return added;
        }

        anchor(entry) {
            return MBV.el('entry-' + entry.id) || 'stream-log';
        }

        html() {
            return '<div class="topic-title">Stream: events</div><div class="stream-log" id="stream-log"></div>';
        }

        /* isPending(entry) marks what is still waiting for an XACK */
        render(isPending = () => false) {
            const log = MBV.el('stream-log');
            const known = new Set(this.entries.slice(-VISIBLE_ENTRIES).map(e => 'entry-' + e.id));
            Array.from(log.children).forEach(node => { if (!known.has(node.id)) node.remove(); });
            this.entries.slice(-VISIBLE_ENTRIES).forEach(entry => {
                let node = MBV.el('entry-' + entry.id);
                if (!node) {
                    log.insertAdjacentHTML('beforeend', `
                        <div class="stream-entry" id="entry-${entry.id}">
                            <div class="stream-entry-id">${entry.id}</div>
                            <div class="stream-entry-data">${entry.data}</div>
                        </div>`);
                    node = log.lastElementChild;
                }
                node.classList.toggle('pending', isPending(entry));
            });
        }
    }

    /* ===== Stream consumer group: a shared position plus a PEL for every consumer ===== */

    class StreamGroup {
        constructor(stream, { id, name, color, members, onChange }) {
            Object.assign(this, { stream, id, name, color, onChange });
            this.members = members.map(m => ({ id: m, reading: null, pending: [] }));
            this.next = 0;
            this.turn = 0;
            MBV.onResume(() => this.wake());
        }

        get unread() { return this.stream.entries.length - this.next; }

        isPending(entry) { return this.members.some(m => m.pending.includes(entry)); }

        /* What XACK can confirm: delivered and no longer being processed */
        ackable(member) { return member.pending.filter(e => e !== member.reading); }

        wake() {
            while (!MBV.state.paused && this.unread) {
                const inTurn = this.members.map((_, i) => this.members[(this.turn + i) % this.members.length]);
                const member = inTurn.find(m => !m.reading);
                if (!member) return;
                this.turn = this.members.indexOf(member) + 1;
                this.read(member, this.stream.entries[this.next++]);
            }
        }

        async read(member, entry) {
            /* Redis files the entry in the PEL as it hands it over, taking it from a previous owner if there was one */
            member.reading = entry;
            this.members.forEach(m => { m.pending = m.pending.filter(e => e !== entry); });
            member.pending.push(entry);
            this.onChange();

            const where = { group: this.name, consumer: member.id, entryId: entry.id };
            const fly = () => MBV.animateDot(this.stream.anchor(entry), 'port-' + member.id, { label: entry.id, color: this.color });
            await fly();
            if (entry.failFor === this.id) {
                entry.failFor = null;
                MBV.showFailure(member.id, 'FAIL');
                MBV.log('ERROR', t('redis.log.xread_fail', where));
                await MBV.sleep(1200);
                MBV.log('SEEK', t('redis.log.xread_pel', where));
                await fly();
            }
            MBV.countDelivered(member.id);
            MBV.log('RECV', t('redis.log.xread_recv', where));
            member.reading = null;
            this.onChange();
            this.wake();
        }

        ack(member) {
            const [entry] = this.ackable(member);
            member.pending = member.pending.filter(e => e !== entry);
            MBV.log('ACK', t('redis.log.xack', { group: this.name, consumer: member.id, entryId: entry.id }));
            this.onChange();
        }

        reset() {
            this.next = 0;
            MBV.log('SEEK', t('redis.log.setid', { group: this.name }));
            this.onChange();
            this.wake();
        }
    }

    /* ===== Orders: the same function builds the write model and the projection ===== */

    const ORDER_EVENTS = {
        /* event: the statuses an order may be in for the event to be allowed */
        'order.created': null,
        'order.paid': ['created'],
        'order.shipped': ['paid'],
        'order.cancelled': ['created', 'paid'],
    };

    function applyEvent(orders, { type, orderId, amount }) {
        if (type === 'order.created') orders.set(orderId, { amount, status: 'created' });
        else if (orders.has(orderId)) orders.get(orderId).status = type.split('.')[1];
    }

    MBV.redis = {
        modes: ['pubsub', 'pattern', 'streams', 'eventsourcing'],

        /* ---------- Pub/Sub ---------- */
        pubsub: {
            init() {
                const bus = new PubSub(CHANNELS.map((channel, i) => ({ id: 'rsub' + (i + 1), name: 'Sub ' + (i + 1), mode: 'subscribe', pattern: channel })));
                const producers = [1, 2, 3].map(n => ({
                    id: 'rpub' + n,
                    name: 'Publisher ' + n,
                    button: 'PUBLISH',
                    body: `<div class="routing-selector"><select id="chan-rpub${n}" aria-label="channel">
                        ${CHANNELS.map((c, i) => `<option ${i === n - 1 ? 'selected' : ''}>${c}</option>`).join('')}
                    </select></div>`,
                }));
                MBV.renderLayout({
                    producers: producers.map(MBV.producerCard).join(''),
                    broker: bus.channelsHtml(),
                    consumers: bus.subs.map(s => MBV.consumerCard({
                        id: s.id, name: s.name, toggle: true,
                        body: `<div class="card-meta">SUBSCRIBE <span class="key-label">${s.pattern}</span></div>`,
                    })).join(''),
                });
                bus.bind();
                producers.forEach(({ id }) => MBV.onSend(id, () => bus.publish(id, MBV.el('chan-' + id).value)));
            },
        },

        /* ---------- Pattern Pub/Sub ---------- */
        pattern: {
            quickPatterns: ['chat:*', 'events:*', 'alert?', '[ac]*', '*'],

            init() {
                const bus = new PubSub([
                    { id: 'psub1', name: 'Sub 1', mode: 'subscribe', pattern: 'notifications' },
                    { id: 'psub2', name: 'Sub 2', mode: 'psubscribe', pattern: 'chat:*' },
                    { id: 'psub3', name: 'Sub 3', mode: 'psubscribe', pattern: 'events:*' },
                    { id: 'psub4', name: 'Sub 4', mode: 'psubscribe', pattern: '*' },
                ]);
                const producers = ['notifications', 'chat:room1'].map((channel, i) => ({
                    id: 'rppub' + (i + 1),
                    name: 'Publisher ' + (i + 1),
                    button: 'PUBLISH',
                    body: `<div class="routing-selector">
                        <input type="text" id="chan-rppub${i + 1}" aria-label="channel" placeholder="channel" value="${channel}">
                        ${MBV.quickKeys('chan-rppub' + (i + 1), CHANNELS)}
                    </div>`,
                }));
                MBV.renderLayout({
                    producers: producers.map(MBV.producerCard).join(''),
                    broker: bus.channelsHtml(),
                    consumers: bus.subs.map(s => MBV.consumerCard({
                        id: s.id, name: s.name, toggle: true,
                        body: `
                        <div class="mode-switch" id="sub-mode-${s.id}">
                            ${['subscribe', 'psubscribe'].map(m => `<button class="mode-switch-btn ${m === s.mode ? 'active' : ''}" data-value="${m}">${m.toUpperCase()}</button>`).join('')}
                        </div>
                        <div class="card-subs"><span class="sub-tag" id="pattern-tag-${s.id}">${s.pattern}</span></div>
                        <div class="routing-selector">
                            <input type="text" id="pattern-${s.id}" aria-label="pattern" value="${s.pattern}">
                            ${MBV.quickKeys('pattern-' + s.id, this.quickPatterns)}
                        </div>`,
                    })).join(''),
                });
                bus.bind();
                MBV.bindQuickKeys();
                bus.subs.forEach(s => {
                    const buttons = MBV.el('sub-mode-' + s.id).querySelectorAll('button');
                    buttons.forEach(btn => {
                        btn.onclick = () => {
                            s.mode = btn.dataset.value;
                            buttons.forEach(b => b.classList.toggle('active', b === btn));
                            bus.renderCounts();
                        };
                    });
                    MBV.el('pattern-' + s.id).oninput = event => {
                        s.pattern = event.target.value;
                        MBV.setText('pattern-tag-' + s.id, s.pattern);
                        bus.renderCounts();
                    };
                });
                producers.forEach(({ id }) => MBV.onSend(id, () => {
                    const channel = MBV.el('chan-' + id).value.trim();
                    if (channel) bus.publish(id, channel);
                }));
            },
        },

        /* ---------- Streams ---------- */
        streams: {
            init() {
                const stream = new Stream();
                const refresh = () => {
                    stream.render(entry => groups.some(g => g.isPending(entry)));
                    MBV.setQueued(groups.reduce((sum, g) => sum + g.unread, 0));
                    groups.forEach(g => g.members.forEach(m => {
                        MBV.setText('pending-' + m.id, m.pending.length);
                        MBV.el('xack-' + m.id).disabled = !g.ackable(m).length;
                    }));
                };
                const groups = [
                    new StreamGroup(stream, { id: 'sg-a', name: 'Group A', color: 'var(--mbv-accent)', members: ['sga-c1', 'sga-c2'], onChange: refresh }),
                    new StreamGroup(stream, { id: 'sg-b', name: 'Group B', color: 'var(--mbv-group-b)', members: ['sgb-c1'], onChange: refresh }),
                ];
                MBV.renderLayout({
                    producers: MBV.producerCard({ id: 'stream-prod', name: 'Producer', button: 'XADD' }),
                    broker: stream.html(),
                    consumers: groups.map(g => `
                        <div class="consumer-group" style="border-color:${g.color}">
                            <div class="consumer-group-header" style="color:${g.color}">
                                <span>${g.name}</span>
                                <button class="replay-btn" id="setid-${g.id}" title="${t('redis.ui.setid')}">XGROUP SETID 0</button>
                            </div>
                            ${g.members.map(m => MBV.consumerCard({
                                id: m.id, name: m.id,
                                stats: [['ui.card.received', 'count-' + m.id], ['ui.card.pending', 'pending-' + m.id]],
                                footer: `<button class="xack-btn" id="xack-${m.id}" disabled>XACK</button>`,
                            })).join('')}
                        </div>`).join(''),
                });
                groups.forEach(g => {
                    MBV.el('setid-' + g.id).onclick = () => g.reset();
                    g.members.forEach(m => { MBV.el('xack-' + m.id).onclick = () => g.ack(m); });
                });
                MBV.onSend('stream-prod', async () => {
                    const failFor = MBV.takeError() && MBV.pickRandom(groups).id;
                    const id = MBV.countSent('stream-prod');
                    MBV.log('SEND', t('redis.log.xadd', { id }));
                    await MBV.animateDot('port-stream-prod', 'stream-log', { label: '#' + id, duration: 350 });
                    const entry = stream.add({ data: 'msg #' + id, failFor });
                    MBV.log('ROUTE', t('redis.log.xadd_reply', { id, entryId: entry.id }));
                    refresh();
                    groups.forEach(g => g.wake());
                });
            },
        },

        /* ---------- Event Sourcing ---------- */
        eventsourcing: {
            init() {
                Object.assign(this, {
                    stream: new Stream(),
                    writeModel: new Map(),     // what the producer decides on: every event it has accepted
                    projection: new Map(),     // what the reader has built from the stream
                    lastEvent: '\u2014',
                    lastOrder: 0,
                    cursor: 0,                 // events the processor has already read
                    rebuildAsked: false,
                    working: false,
                });
                const stateLine = (label, id) => `<div class="state-entry"><span>${label}</span><span id="${id}"></span></div>`;
                MBV.renderLayout({
                    producers: MBV.producerCard({
                        id: 'es-prod', name: 'Event Producer', button: t('ui.btn.emit'),
                        body: `<div class="routing-selector"><select id="event-type-select" aria-label="event type">
                            ${Object.keys(ORDER_EVENTS).map(type => `<option>${type}</option>`).join('')}
                        </select></div>`,
                        stats: [['ui.card.events', 'sent-es-prod']],
                    }),
                    broker: this.stream.html(),
                    consumers: MBV.consumerCard({ id: 'es-cons', name: 'Event Processor', icon: '\u2699\uFE0F', stats: [['ui.card.processed', 'count-es-cons']] }) + `
                        <div class="state-view" id="state-view">
                            <h4>${t('redis.ui.current_state')}</h4>
                            <div class="state-entries">
                                ${stateLine('orders', 'sv-orders')}${stateLine('total_amount', 'sv-total')}${stateLine('last_event', 'sv-last')}${stateLine('active_orders', 'sv-active')}
                            </div>
                        </div>`,
                    extra: `<button class="rebuild-btn" id="btn-rebuild">${t('redis.ui.rebuild')}</button>`,
                });
                this.renderState();
                MBV.onResume(() => this.work());
                MBV.onSend('es-prod', () => this.emit(MBV.el('event-type-select').value));
                MBV.el('btn-rebuild').onclick = () => {
                    this.rebuildAsked = true;
                    this.work();
                };
            },

            /* A command turns into an event only if the order may go through it: the log never holds an impossible history */
            decide(type) {
                if (type === 'order.created') return { type, orderId: 'ORD-' + ++this.lastOrder, amount: Math.floor(50 + Math.random() * 200) };
                const found = Array.from(this.writeModel).find(([, order]) => ORDER_EVENTS[type].includes(order.status));
                return found && { type, orderId: found[0] };
            },

            async emit(type) {
                const event = this.decide(type);
                if (!event) return MBV.log('ERROR', t('redis.log.es_reject', { type, statuses: ORDER_EVENTS[type].join(' / ') }));
                const fail = MBV.takeError();
                applyEvent(this.writeModel, event);
                MBV.countSent('es-prod');
                const text = `${type} ${event.orderId}`;
                MBV.log('SEND', t('redis.log.es_emit', { event: text }));
                await MBV.animateDot('port-es-prod', 'stream-log', { label: text, duration: 350 });
                this.stream.add({ ...event, fail, data: text + (event.amount ? ` $${event.amount}` : '') });
                this.stream.render();
                this.renderQueued();
                this.work();
            },

            /* One reader: live events and a rebuild take turns, never both at once */
            async work() {
                if (this.working) return;
                this.working = true;
                for (;;) {
                    if (this.rebuildAsked) await this.rebuild();
                    else if (!MBV.state.paused && this.cursor < this.stream.entries.length) await this.process(this.stream.entries[this.cursor]);
                    else break;
                }
                this.working = false;
            },

            async process(event) {
                await MBV.animateDot(this.stream.anchor(event), 'port-es-cons', { label: event.type, duration: 350 });
                this.cursor++;
                this.renderQueued();
                if (event.fail) {
                    MBV.showFailure('es-cons', `FAIL ${event.type}`);
                    return MBV.log('ERROR', t('redis.log.es_fail', { event: `${event.type} ${event.orderId}` }));
                }
                MBV.countDelivered('es-cons');
                this.project(event);
                MBV.log('RECV', t('redis.log.es_apply', { event: `${event.type} ${event.orderId}` }));
            },

            async rebuild() {
                this.rebuildAsked = false;
                MBV.el('btn-rebuild').disabled = true;
                this.projection = new Map();
                this.lastEvent = '\u2014';
                this.renderState();
                MBV.log('SEEK', t('redis.log.es_rebuild'));
                const history = this.stream.entries.slice(0, this.cursor);
                for (const event of history) {
                    await MBV.sleep(400);
                    this.project(event);
                    MBV.pulse('entry-' + event.id, 'replayed', 600);
                }
                MBV.log('SEEK', t('redis.log.es_rebuild_done', { count: history.length }));
                MBV.el('btn-rebuild').disabled = false;
            },

            project(event) {
                applyEvent(this.projection, event);
                this.lastEvent = event.type;
                this.renderState();
            },

            renderQueued() {
                MBV.setQueued(this.stream.entries.length - this.cursor);
            },

            renderState() {
                const orders = Array.from(this.projection, ([id, order]) => ({ id, ...order }));
                const valid = orders.filter(o => o.status !== 'cancelled');
                const active = valid.filter(o => o.status !== 'shipped').map(o => `${o.id} ${o.status}`);
                MBV.setText('sv-orders', valid.length);
                MBV.setText('sv-total', '$' + valid.reduce((sum, o) => sum + o.amount, 0));
                MBV.setText('sv-last', this.lastEvent);
                MBV.setText('sv-active', `[${active.length > 3 ? '\u2026, ' : ''}${active.slice(-3).join(', ')}]`);
            },
        },
    };
})();
