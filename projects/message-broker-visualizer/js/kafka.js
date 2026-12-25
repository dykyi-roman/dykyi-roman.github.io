/* ===== Apache Kafka: partitions, consumer groups, retention, delivery guarantees ===== */

(function() {
    'use strict';

    const t = MBV.t;
    const WINDOW = 8;            // offsets a partition shows at once
    const BROKERS = 3;
    const RETRY_COLOR = 'var(--mbv-retry)';
    const LAG_WARNING = 5;

    /* ===== Topic: append-only logs. Reading never removes a record, only retention does ===== */

    class Topic {
        constructor({ partitions = 3, replication = 1, retention = Infinity } = {}) {
            this.partitions = Array.from({ length: partitions }, (_, id) => ({ id, records: [], next: 0 }));
            this.replication = replication;
            this.retention = retention;
            this.groups = [];
            MBV.onResume(() => this.groups.forEach(g => g.wake()));
        }

        get slots() { return Number.isFinite(this.retention) ? this.retention : WINDOW; }

        /* The oldest offset still in the log */
        start(p) { return p.records.length ? p.records[0].offset : p.next; }

        /* The first offset on screen */
        viewStart(p) { return Math.max(this.start(p), p.next - this.slots); }

        inPort(pid) { return `partition-${pid}-port-l`; }

        /* Where a record leaves from: its own cell, or the row when the cell has scrolled out of view */
        anchor(p, offset) {
            return MBV.el(`cell-${p.id}-${offset - this.viewStart(p)}`) || `partition-${p.id}-port-r`;
        }

        append(pid, record) {
            const p = this.partitions[pid];
            const offset = p.next++;
            p.records.push({ offset, failFor: null, ...record });
            this.truncate();
            this.renderRow(p);
            MBV.pulse(this.anchor(p, offset), 'highlight', 600);
            MBV.log('ROUTE', t('kafka.log.route', { id: record.msgId, part: pid, offset }));
            this.replicate(p, offset);
            this.updateLag();
            this.groups.forEach(g => g.wake());
            return offset;
        }

        replicate(p, offset) {
            if (this.replication === 1) return;
            const followers = Array.from(document.querySelectorAll(`#replicas-${p.id} .follower`));
            followers.forEach(node => MBV.pulse(node, 'synced', 600));
            MBV.log('ROUTE', t('kafka.log.replicated', { part: p.id, offset, brokers: followers.map(n => n.textContent).join(', ') }));
        }

        truncate() {
            if (!Number.isFinite(this.retention)) return;
            this.partitions.forEach(p => p.records.splice(0, p.records.length - this.retention));
        }

        setRetention(size) {
            const before = this.partitions.map(p => this.start(p));
            this.retention = size;
            this.truncate();
            this.render();
            const deleted = this.partitions.reduce((sum, p, i) => sum + this.start(p) - before[i], 0);
            if (deleted) MBV.log('ROUTE', t('kafka.log.retention_deleted', { count: deleted }));
        }

        updateLag() {
            MBV.setQueued(this.groups.reduce((sum, g) => sum + g.lag, 0));
            this.groups.forEach(g => {
                const node = MBV.el('lag-' + g.id);
                if (!node) return;
                node.textContent = g.lag;
                node.parentElement.classList.toggle('warning', g.lag > LAG_WARNING);
            });
        }

        render() {
            MBV.el('broker-body').innerHTML = `<div class="topic-title">Topic: events</div>` + this.partitions.map(p => `
                <div class="partition-row" id="partition-${p.id}">
                    <span class="port port-left" id="partition-${p.id}-port-l"></span>
                    <span class="partition-label">P${p.id}</span>
                    <div class="partition-cells" style="--slots:${this.slots}">
                        ${Array.from({ length: this.slots }, (_, slot) => `<div class="partition-cell" id="cell-${p.id}-${slot}"></div>`).join('')}
                        ${this.groups.map((g, i) => `<i class="offset-pointer" id="pointer-${p.id}-${g.id}" style="border-bottom-color:${g.color};margin-left:${i * 11}px" title="${g.name}: committed offset"></i>`).join('')}
                    </div>
                    <span class="partition-replicas" id="replicas-${p.id}"></span>
                    <span class="port port-right" id="partition-${p.id}-port-r"></span>
                </div>`).join('');
            this.partitions.forEach(p => this.renderRow(p));
            this.renderReplicas();
        }

        /* Cells are updated in place: a dot in flight keeps its start and its target */
        renderRow(p) {
            const from = this.viewStart(p);
            for (let slot = 0; slot < this.slots; slot++) {
                const cell = MBV.el(`cell-${p.id}-${slot}`);
                const record = p.records.find(r => r.offset === from + slot);
                cell.textContent = record ? record.offset : '';
                cell.title = record ? ['#' + record.msgId, record.note].filter(Boolean).join(' \u00B7 ') : '';
                cell.classList.toggle('filled', !!record);
                cell.classList.toggle('duplicate', !!record && !!record.duplicate);
            }
            this.groups.forEach(g => this.renderPointer(p, g));
        }

        renderPointer(p, group) {
            const slot = Math.min(Math.max(group.committed[p.id] - this.viewStart(p), 0), this.slots);
            MBV.el(`pointer-${p.id}-${group.id}`).style.left = slot / this.slots * 100 + '%';
        }

        renderReplicas() {
            this.partitions.forEach(p => {
                MBV.el('replicas-' + p.id).innerHTML = Array.from({ length: this.replication }, (_, i) =>
                    `<b class="${i ? 'follower' : 'leader'}" title="${t(i ? 'kafka.ui.follower' : 'kafka.ui.leader')}">B${(p.id + i) % BROKERS + 1}</b>`).join('');
            });
        }
    }

    /* ===== Consumer group: every partition has one reader, the position is a committed offset ===== */

    class ConsumerGroup {
        constructor(topic, { id, name, color, members }) {
            Object.assign(this, { topic, id, name, color });
            this.members = members.map(m => ({ ...m, connected: true, busy: false, turn: 0 }));
            this.committed = topic.partitions.map(() => 0);
            this.generation = 0;
            this.shift = 0;
            this.rebalancing = null;
            this.replayUntil = null;
            topic.groups.push(this);
            this.assign();
        }

        get lag() {
            return this.topic.partitions.reduce((sum, p) => sum + p.next - this.committed[p.id], 0);
        }

        assign() {
            const active = this.members.filter(m => m.connected);
            this.owners = this.topic.partitions.map((_, i) => active[(i + this.shift) % active.length]);
        }

        assignmentOf(member) {
            if (!member.connected) return '\u2014';
            const own = this.topic.partitions.filter(p => this.owners[p.id] === member).map(p => 'P' + p.id);
            return own.length ? `[${own.join(', ')}]` : t('kafka.ui.idle');
        }

        renderAssignment() {
            this.members.forEach(m => MBV.setText('assign-' + m.id, this.rebalancing ? t('kafka.ui.rebalancing') : this.assignmentOf(m)));
        }

        /* Membership changed or the user asked: the group stops, gets a new assignment and reads on from its commits */
        async rebalance({ rotate = false } = {}) {
            const run = this.rebalancing = {};
            this.generation++;
            this.renderAssignment();
            this.members.forEach(m => MBV.pulse('card-' + m.id, 'rebalancing', 1500));
            MBV.log('ROUTE', t('kafka.log.rebalance', { group: this.name }));
            await MBV.sleep(1500);
            if (this.rebalancing !== run) return;
            if (rotate) this.shift++;
            this.assign();
            this.rebalancing = null;
            this.renderAssignment();
            MBV.log('ROUTE', t('kafka.log.rebalance_done', {
                group: this.name,
                assignment: this.members.filter(m => m.connected).map(m => `${m.name} ${this.assignmentOf(m)}`).join(', ') || '\u2014',
            }));
            this.wake();
        }

        setConnected(member, connected) {
            member.connected = connected;
            this.rebalance();
        }

        wake() {
            this.members.forEach(m => this.poll(m));
        }

        /* A consumer is one thread: it takes its partitions in turn, one record at a time */
        async poll(member) {
            if (member.busy) return;
            member.busy = true;
            for (let p; (p = this.nextPartition(member));) await this.consume(member, p);
            member.busy = false;
        }

        nextPartition(member) {
            if (MBV.state.paused || this.rebalancing || !member.connected) return null;
            const own = this.topic.partitions.filter(p => this.owners[p.id] === member && this.committed[p.id] < p.next);
            return own[member.turn++ % own.length];
        }

        async consume(member, p) {
            const start = this.topic.start(p);
            if (this.committed[p.id] < start) {
                MBV.log('ERROR', t('kafka.log.out_of_range', { group: this.name, part: p.id, offset: this.committed[p.id], start }));
                return this.commit(p, start);
            }
            const generation = this.generation;
            const offset = this.committed[p.id];
            const record = p.records.find(r => r.offset === offset);
            const where = { id: record.msgId, part: p.id, offset, group: this.name, consumer: member.name };

            await MBV.animateDot(this.topic.anchor(p, offset), 'port-' + member.id, { label: `P${p.id}:${offset}`, color: this.color, duration: 350 });
            if (generation !== this.generation) return;   // rebalanced or rewound in flight: nothing is committed
            if (record.failFor === this.id) {
                record.failFor = null;
                MBV.showFailure(member.id, `FAIL P${p.id}:${offset}`);
                MBV.log('ERROR', t('kafka.log.error', where));
                return MBV.sleep(800);
            }
            MBV.countDelivered(member.id);
            MBV.log('RECV', t('kafka.log.recv', where));
            this.commit(p, offset + 1);
        }

        commit(p, offset) {
            this.committed[p.id] = offset;
            this.topic.renderPointer(p, this);
            this.topic.updateLag();
            if (this.replayUntil && this.replayUntil.every((end, i) => this.committed[i] >= end)) {
                this.replayUntil = null;
                MBV.log('SEEK', t('kafka.log.replay_complete', { group: this.name }));
            }
        }

        /* Rewinds every partition; offsets retention has deleted are out of reach */
        seek(target) {
            this.generation++;
            this.topic.partitions.forEach(p => {
                this.committed[p.id] = Math.min(Math.max(target, this.topic.start(p)), p.next);
                this.topic.renderPointer(p, this);
            });
            this.replayUntil = this.lag ? this.topic.partitions.map(p => p.next) : null;
            this.topic.updateLag();
            MBV.log('SEEK', t('kafka.log.seek', {
                group: this.name,
                positions: this.topic.partitions.map(p => `P${p.id}:${this.committed[p.id]}`).join(', '),
            }));
            this.wake();
        }
    }

    /* ===== Shared parts ===== */

    /* A producer's own partitioner state: the next partition when a record has no key */
    function roundRobin(topic) {
        let next = 0;
        return () => next++ % topic.partitions.length;
    }

    async function produce(topic, producerId, pid, note = '') {
        const failing = MBV.takeError() && MBV.pickRandom(topic.groups).id;
        const id = MBV.countSent(producerId);
        const label = note || '#' + id;
        MBV.log('SEND', t('kafka.log.send', { id, label: note, part: pid }));
        await MBV.animateDot('port-' + producerId, topic.inPort(pid), { label });
        topic.append(pid, { msgId: id, note, failFor: failing });
    }

    function twoGroups(topic) {
        const members = (prefix, count) => Array.from({ length: count }, (_, i) => ({ id: `${prefix}-c${i + 1}`, name: `${prefix}-c${i + 1}` }));
        return [
            new ConsumerGroup(topic, { id: 'ga', name: 'Group A', color: 'var(--mbv-accent)', members: members('ga', 3) }),
            new ConsumerGroup(topic, { id: 'gb', name: 'Group B', color: 'var(--mbv-group-b)', members: members('gb', 2) }),
        ];
    }

    function singleConsumer(topic, id) {
        return new ConsumerGroup(topic, { id: 'single', name: 'my-group', color: 'var(--mbv-accent)', members: [{ id, name: 'Consumer' }] });
    }

    function groupHtml(group, { control, toggle }) {
        return `
        <div class="consumer-group" style="border-color:${group.color}">
            <div class="consumer-group-header" style="color:${group.color}">
                <span>${group.name}</span>
                <span class="lag-indicator">lag: <b id="lag-${group.id}">0</b></span>
                ${control(group)}
            </div>
            ${group.members.map(m => MBV.consumerCard({
                id: m.id, name: m.name, toggle,
                body: `<div class="consumer-assignment" id="assign-${m.id}">${group.assignmentOf(m)}</div>`,
            })).join('')}
        </div>`;
    }

    function selectHtml(id, label, values, selected) {
        return `<label>${t(label)}: <select id="${id}">${values.map(v => `<option ${v === selected ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
    }

    function bindModeSwitch(root, onPick) {
        const buttons = root.querySelectorAll('.mode-switch-btn');
        buttons.forEach(btn => {
            btn.onclick = () => {
                buttons.forEach(b => b.classList.toggle('active', b === btn));
                onPick(btn.dataset.value);
            };
        });
    }

    function modeSwitch(id, options, selected) {
        return `<div class="mode-switch" id="${id}">${options.map(([value, label]) =>
            `<button class="mode-switch-btn ${value === selected ? 'active' : ''}" data-value="${value}">${label}</button>`).join('')}</div>`;
    }

    MBV.kafka = {
        modes: ['partitions', 'consumer-groups', 'retention', 'exactly-once'],

        /* ---------- Partitions ---------- */
        partitions: {
            init({ partitions = 3, replication = 1, producers } = {}) {
                /* Survives a change of the partition count, so the same key can be watched moving */
                producers = producers || [
                    { id: 'kafka-prod-a', name: 'Producer A', strategy: 'round-robin', key: 'user_id=1' },
                    { id: 'kafka-prod-b', name: 'Producer B', strategy: 'round-robin', key: 'user_id=2' },
                ];
                const topic = new Topic({ partitions, replication });
                singleConsumer(topic, 'kafka-cons');

                MBV.renderLayout({
                    producers: producers.map(p => MBV.producerCard({ id: p.id, name: p.name, body: this.producerBody(p, partitions) })).join(''),
                    broker: '',
                    consumers: MBV.consumerCard({ id: 'kafka-cons', name: 'Consumer' }),
                    extra: `<div class="kafka-settings">
                        ${selectHtml('kafka-num-parts', 'kafka.ui.partitions', [1, 2, 3, 4], partitions)}
                        ${selectHtml('kafka-repl', 'kafka.ui.replication', [1, 2, 3], replication)}
                    </div>`,
                });
                topic.render();
                producers.forEach(p => this.bindProducer(p, topic));
                MBV.bindQuickKeys();

                MBV.el('kafka-num-parts').onchange = event => {
                    const count = Number(event.target.value);
                    MBV.restartMode({ partitions: count, replication: topic.replication, producers });
                    MBV.log('ROUTE', t('kafka.log.recreated', { count }));
                };
                MBV.el('kafka-repl').onchange = event => {
                    topic.replication = Number(event.target.value);
                    topic.renderReplicas();
                };
            },

            producerBody(p, partitions) {
                return `
                ${modeSwitch('strategy-' + p.id, [['round-robin', 'Round-Robin'], ['key-based', 'Key-Based'], ['manual', 'Manual']], p.strategy)}
                <div class="routing-selector" id="key-box-${p.id}">
                    <input type="text" id="pkey-${p.id}" aria-label="partition key" placeholder="partition key" value="${MBV.esc(p.key)}">
                    ${MBV.quickKeys('pkey-' + p.id, ['user_id=1', 'user_id=2', 'region=eu'])}
                    <div class="key-hint" id="hint-${p.id}"></div>
                </div>
                <div class="routing-selector" id="manual-box-${p.id}">
                    <select id="manual-part-${p.id}" aria-label="partition">${Array.from({ length: partitions }, (_, i) => `<option value="${i}">Partition ${i}</option>`).join('')}</select>
                </div>`;
            },

            bindProducer(p, topic) {
                const next = roundRobin(topic);
                const input = MBV.el('pkey-' + p.id);
                const refresh = () => {
                    MBV.el('key-box-' + p.id).hidden = p.strategy !== 'key-based';
                    MBV.el('manual-box-' + p.id).hidden = p.strategy !== 'manual';
                    MBV.setText('hint-' + p.id, `murmur2(key) % ${topic.partitions.length} \u2192 P${MBV.partitionForKey(p.key, topic.partitions.length)}`);
                };
                bindModeSwitch(MBV.el('strategy-' + p.id), strategy => { p.strategy = strategy; refresh(); });
                input.oninput = () => { p.key = input.value; refresh(); };
                refresh();

                MBV.onSend(p.id, () => {
                    if (p.strategy === 'manual') return produce(topic, p.id, Number(MBV.el('manual-part-' + p.id).value));
                    /* A record without a key falls back to round-robin */
                    if (p.strategy === 'round-robin' || !p.key) return produce(topic, p.id, next());
                    produce(topic, p.id, MBV.partitionForKey(p.key, topic.partitions.length), p.key);
                });
            },
        },

        /* ---------- Consumer Groups ---------- */
        'consumer-groups': {
            init({ partitions = 3 } = {}) {
                const topic = new Topic({ partitions });
                const groups = twoGroups(topic);
                MBV.renderLayout({
                    producers: MBV.producerCard({ id: 'kgp-prod', name: 'Producer' }),
                    broker: '',
                    consumers: groups.map(g => groupHtml(g, {
                        toggle: true,
                        control: ({ id }) => `<button class="rebalance-btn" id="rebalance-${id}">${t('kafka.ui.rebalance')}</button>`,
                    })).join(''),
                    extra: `<div class="kafka-settings">${selectHtml('kafka-num-parts', 'kafka.ui.partitions', [1, 2, 3, 4], partitions)}</div>`,
                });
                topic.render();
                groups.forEach(g => {
                    MBV.el('rebalance-' + g.id).onclick = () => g.rebalance({ rotate: true });
                    g.members.forEach(m => MBV.onToggle(m.id, connected => g.setConnected(m, connected)));
                });
                const next = roundRobin(topic);
                MBV.onSend('kgp-prod', () => produce(topic, 'kgp-prod', next()));
                MBV.el('kafka-num-parts').onchange = event => {
                    const count = Number(event.target.value);
                    MBV.restartMode({ partitions: count });
                    MBV.log('ROUTE', t('kafka.log.recreated', { count }));
                };
            },
        },

        /* ---------- Retention & Replay ---------- */
        retention: {
            init() {
                const topic = new Topic({ retention: WINDOW });
                const groups = twoGroups(topic);
                MBV.renderLayout({
                    producers: MBV.producerCard({ id: 'ret-prod', name: 'Producer' }),
                    broker: '',
                    consumers: groups.map(g => groupHtml(g, {
                        toggle: false,
                        control: ({ id }) => `
                            <form class="replay-form" id="replay-${id}">
                                <input type="number" min="0" value="0" aria-label="${t('kafka.ui.from_offset')}" title="${t('kafka.ui.from_offset')}">
                                <button class="replay-btn">\u23EE ${t('kafka.ui.replay')}</button>
                            </form>`,
                    })).join(''),
                    extra: `<div class="kafka-settings">
                        <span>${t('kafka.ui.retention')}:</span>
                        <button class="retention-btn" id="ret-decrease" aria-label="${t('kafka.ui.retention')} \u2212">\u2212</button>
                        <b id="ret-size">${WINDOW}</b>
                        <button class="retention-btn" id="ret-increase" aria-label="${t('kafka.ui.retention')} +">+</button>
                    </div>`,
                });
                topic.render();

                const resize = delta => {
                    const size = Math.min(Math.max(topic.retention + delta, 4), 16);
                    if (size === topic.retention) return;
                    topic.setRetention(size);
                    MBV.setText('ret-size', size);
                };
                MBV.el('ret-decrease').onclick = () => resize(-1);
                MBV.el('ret-increase').onclick = () => resize(1);
                groups.forEach(g => {
                    MBV.el('replay-' + g.id).onsubmit = event => {
                        event.preventDefault();
                        g.seek(Math.max(0, Math.floor(Number(event.target.querySelector('input').value))));
                    };
                });
                const next = roundRobin(topic);
                MBV.onSend('ret-prod', () => produce(topic, 'ret-prod', next()));
            },
        },

        /* ---------- Delivery guarantees ---------- */
        'exactly-once': {
            /* One send in five meets a network fault; an armed failure makes it certain */
            FAULT_RATE: 0.2,

            init() {
                const topic = new Topic();
                singleConsumer(topic, 'eo-cons');
                const next = roundRobin(topic);
                const sequence = topic.partitions.map(() => 0);
                let guarantee = 'at-most-once';

                MBV.renderLayout({
                    producers: MBV.producerCard({
                        id: 'eo-prod', name: 'Producer',
                        body: modeSwitch('delivery-switch', [['at-most-once', 'At-Most-Once'], ['at-least-once', 'At-Least-Once'], ['exactly-once', 'Exactly-Once']], guarantee),
                        stats: [['ui.card.sent', 'sent-eo-prod'], ['ui.card.lost', 'lost-eo-prod'], ['ui.card.dups', 'dups-eo-prod']],
                    }),
                    broker: '',
                    consumers: MBV.consumerCard({ id: 'eo-cons', name: 'Consumer' }),
                });
                topic.render();
                bindModeSwitch(MBV.el('delivery-switch'), value => { guarantee = value; });
                MBV.onSend('eo-prod', () => {
                    const pid = next();
                    this.send(topic, pid, guarantee, guarantee === 'exactly-once' ? sequence[pid]++ : null);
                });
            },

            async send(topic, pid, guarantee, seq) {
                const fault = MBV.takeError() || Math.random() < this.FAULT_RATE;
                const id = MBV.countSent('eo-prod');
                const note = seq === null ? '' : `seq:${seq}`;
                const label = `#${id} ${note}`.trim();
                const port = topic.inPort(pid);
                const answer = (text, options) => MBV.animateDot(port, 'port-eo-prod', { label: text, duration: 300, ...options });
                MBV.log('SEND', t('kafka.log.send', { id, label: note, part: pid }));

                /* acks=0: a lost record goes unnoticed, nobody waits for an answer */
                if (guarantee === 'at-most-once') {
                    await MBV.animateDot('port-eo-prod', port, { label, stopAt: fault ? 0.6 : 1 });
                    if (!fault) return topic.append(pid, { msgId: id });
                    MBV.bump('lost-eo-prod');
                    MBV.showFailure('eo-prod', `LOST #${id}`);
                    return MBV.log('ERROR', t('kafka.log.lost', { id }));
                }

                await MBV.animateDot('port-eo-prod', port, { label });
                const offset = topic.append(pid, { msgId: id, note });
                if (fault) {
                    /* The record is stored but its ack is lost: the producer cannot tell this from a failed write */
                    await answer('ACK \u2717', { cssClass: 'nack-dot', stopAt: 0.5 });
                    MBV.addBadge('eo-prod', `RETRY #${id}`, 'nack');
                    MBV.log('ERROR', t('kafka.log.ack_lost', { id }));
                    await MBV.sleep(400);
                    await MBV.animateDot('port-eo-prod', port, { label: label + ' retry', color: RETRY_COLOR });
                    if (guarantee === 'exactly-once') {
                        MBV.pulse(topic.anchor(topic.partitions[pid], offset), 'highlight', 600);
                        MBV.log('ACK', t('kafka.log.dedup', { id, seq, part: pid, offset }));
                    } else {
                        const copy = topic.append(pid, { msgId: id, note: 'retry', duplicate: true });
                        MBV.bump('dups-eo-prod');
                        MBV.log('ERROR', t('kafka.log.dup', { id, part: pid, offset, copy }));
                    }
                }
                await answer('ACK \u2713', { cssClass: 'ack-dot' });
                MBV.log('ACK', t('kafka.log.acked', { id }));
            },
        },
    };
})();
