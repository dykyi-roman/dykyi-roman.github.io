/* ===== RabbitMQ: tutorials 1-7 ===== */

(function() {
    'use strict';

    const t = MBV.t;

    /* ===== Broker model =====
       Producers publish to an exchange, only queues hold messages, consumers read from queues.
       Consumers work with prefetch_count = 1: the next message comes after the previous ack. */

    class Queue {
        /* `reversed` turns the queue around: it is filled from the right and read from the left (RPC replies) */
        constructor(id, name, { binding = '', reversed = false } = {}) {
            this.id = id;
            this.name = name;
            this.binding = binding;
            this.reversed = reversed;
            this.ready = [];
            this.consumers = [];
            this.turn = 0;
            MBV.onResume(() => this.dispatch());
        }

        get node() { return 'queue-' + this.id; }
        get inPort() { return `q-${this.id}-port-${this.reversed ? 'r' : 'l'}`; }
        get outPort() { return `q-${this.id}-port-${this.reversed ? 'l' : 'r'}`; }

        html() {
            return `
            <div class="queue-node" id="${this.node}">
                <span class="port port-left" id="q-${this.id}-port-l"></span>
                <span class="queue-name">${this.name}</span>
                ${this.binding ? `<span class="queue-binding" id="q-${this.id}-binding">${this.binding}</span>` : ''}
                <span class="queue-dots" id="q-${this.id}-dots"></span>
                <span class="queue-count" id="q-${this.id}-count">0</span>
                <span class="port port-right" id="q-${this.id}-port-r"></span>
            </div>`;
        }

        render() {
            MBV.setText(`q-${this.id}-count`, this.ready.length);
            MBV.setQueueDots(`q-${this.id}-dots`, this.ready.length);
            const next = this.nextConsumer();
            this.consumers.forEach(c => {
                const marker = MBV.el('rr-' + c.id);
                if (marker) marker.classList.toggle('active', c === next);
            });
        }

        async store(msg) {
            await MBV.animateInside(this.node, { label: msg.label, reverse: this.reversed });
            this.ready.push(msg);
            MBV.addQueued(1);
            this.render();
            MBV.log('QUEUE', t('rabbitmq.log.enqueue', { id: msg.id, queue: this.name, count: this.ready.length }));
            MBV.later(() => this.dispatch(), 250);
        }

        requeue(msg) {
            this.ready.unshift({ ...msg, redelivered: true });
            MBV.addQueued(1);
            this.dispatch();
        }

        /* Round-robin over the free consumers; with none free, whoever is connected is next in line */
        nextConsumer() {
            const inTurn = this.consumers.map((_, i) => this.consumers[(this.turn + i) % this.consumers.length]);
            return inTurn.find(c => c.isFree) || inTurn.find(c => c.connected);
        }

        dispatch() {
            while (!MBV.state.paused && this.ready.length) {
                const consumer = this.nextConsumer();
                if (!consumer || !consumer.isFree) break;
                this.turn = this.consumers.indexOf(consumer) + 1;
                MBV.addQueued(-1);
                consumer.receive(this.ready.shift());
            }
            this.render();
        }
    }

    class Consumer {
        /* handle(msg, isAlive) is the work done before the ack; onAck replaces the default counting */
        constructor(queue, { id, name, requeueOnFail = false, handle = null, onFail = null, onAck = null }) {
            Object.assign(this, { queue, id, name, requeueOnFail, handle, onFail, onAck });
            this.connected = true;
            this.delivery = null;
            queue.consumers.push(this);
        }

        get isFree() { return this.connected && !this.delivery; }

        setStatus(status) {
            const node = MBV.el('status-' + this.id);
            if (!node) return;
            node.className = 'card-status ' + status;
            node.textContent = t('ui.status.' + status);
        }

        async receive(msg) {
            const delivery = this.delivery = { msg };
            const isAlive = () => this.delivery === delivery;

            this.setStatus('busy');
            await MBV.animateDot(this.queue.outPort, 'port-' + this.id, { label: msg.label });
            if (!isAlive()) return;
            MBV.log('RECV', t(msg.redelivered ? 'rabbitmq.log.redelivered' : 'rabbitmq.log.recv', { id: msg.id, worker: this.name }));

            if (msg.fail) {
                await this.reject(msg);
                if (!isAlive()) return;
            } else {
                if (this.handle) await this.handle(msg, isAlive);
                if (!isAlive()) return;
                if (this.onAck) this.onAck(msg);
                else MBV.countDelivered(this.id);
            }
            this.release();
            if (msg.fail && this.requeueOnFail) this.queue.requeue({ ...msg, fail: false });
            else this.queue.dispatch();
        }

        async reject(msg) {
            MBV.showFailure(this.id, `NACK \u2717 #${msg.id}`);
            this.setStatus('error');
            MBV.log('ERROR', t(this.requeueOnFail ? 'rabbitmq.log.nack_requeue' : 'rabbitmq.log.nack_discard', { id: msg.id, worker: this.name }));
            if (this.onFail) this.onFail(msg);
            await MBV.sleep(600);
        }

        release() {
            this.delivery = null;
            this.setStatus('ready');
        }

        setConnected(connected) {
            this.connected = connected;
            if (connected) {
                if (this.queue.ready.length) MBV.log('DRAIN', t('rabbitmq.log.drain', { worker: this.name, count: this.queue.ready.length }));
                this.queue.dispatch();
                return;
            }
            if (!this.delivery) return this.queue.render();
            const { msg } = this.delivery;
            this.release();
            const bar = MBV.el('progress-' + this.id);
            if (bar) bar.style.width = '0%';
            MBV.log('QUEUE', t('rabbitmq.log.conn_lost', { id: msg.id, worker: this.name }));
            this.queue.requeue(msg);
        }
    }

    /* ===== Publishing ===== */

    async function publishToQueue(producerId, queue, message = {}) {
        const fail = MBV.takeError();
        const id = MBV.countSent(producerId);
        const msg = { id, label: '#' + id, fail, ...message };
        MBV.log('SEND', message.corrId
            ? t('rabbitmq.log.rpc_req', { id, corrId: message.corrId })
            : t('rabbitmq.log.send', { id, target: queue.name }));
        await MBV.animateDot('port-' + producerId, queue.inPort, { label: msg.label });
        await queue.store(msg);
        confirm(producerId, queue.inPort, id);
    }

    /* `route(key)` returns the queues bound for this key */
    async function publishToExchange(producerId, exchange, key, route) {
        const fail = MBV.takeError();
        const id = MBV.countSent(producerId);
        const label = key || '#' + id;
        MBV.log('SEND', key
            ? t('rabbitmq.log.send_key', { id, key, target: exchange })
            : t('rabbitmq.log.send', { id, target: exchange }));
        await MBV.animateDot('port-' + producerId, 'exchange-port-l', { label });

        const queues = route(key);
        if (queues.length) {
            MBV.log('ROUTE', t('rabbitmq.log.route', { id, queues: queues.map(q => q.name).join(', ') }));
            const failing = fail && MBV.pickRandom(queues);
            await Promise.all(queues.map(async queue => {
                await MBV.animateDot('exchange-port-r', queue.inPort, { label, duration: 300 });
                await queue.store({ id, label: '#' + id, fail: queue === failing });
            }));
        } else {
            MBV.log('ERROR', t('rabbitmq.log.unroutable', { id, key }));
        }
        /* An unroutable message is confirmed too: the broker has done all it could with it */
        confirm(producerId, 'exchange-port-l', id);
    }

    /* The broker answers the publisher once every queue has the message; consumers play no part in it */
    async function confirm(producerId, fromPort, id, ok = true) {
        if (!MBV.state.confirmsEnabled) return;
        const verdict = ok ? 'ACK \u2713' : 'NACK \u2717';
        await MBV.animateDot(fromPort, 'port-' + producerId, { label: verdict, cssClass: ok ? 'ack-dot' : 'nack-dot' });
        MBV.bump(`${ok ? 'ack' : 'nack'}-${producerId}`);
        if (ok) {
            MBV.flashCard(producerId, 'green');
            MBV.addBadge(producerId, `${verdict} #${id}`, 'ack');
        } else {
            MBV.showFailure(producerId, `${verdict} #${id}`);
        }
        MBV.log('CONFIRM', t(ok ? 'rabbitmq.log.confirm_ack' : 'rabbitmq.log.confirm_nack', { id }));
    }

    /* ===== Shared layout ===== */

    function exchangeHtml(type, name) {
        return `
        <div class="exchange-node">
            <span class="port port-left" id="exchange-port-l"></span>
            <div class="exchange-type">${type}</div>
            <div class="exchange-name">${name}</div>
            <span class="port port-right" id="exchange-port-r"></span>
        </div>`;
    }

    /* One queue and one consumer per service, all bound to one exchange */
    function renderExchange({ type, name, producers, services, consumerBody = () => '' }) {
        services.forEach(s => {
            s.queue = new Queue(s.id, s.queueName, { binding: s.binding });
            s.consumer = new Consumer(s.queue, { id: s.id, name: s.name });
        });
        MBV.renderLayout({
            producers: producers.map(MBV.producerCard).join(''),
            broker: exchangeHtml(type, name) + services.map(s => s.queue.html()).join(''),
            consumers: services.map(s => MBV.consumerCard({ id: s.id, name: s.name, icon: s.icon, toggle: true, body: consumerBody(s) })).join(''),
        });
        services.forEach(s => MBV.onToggle(s.id, connected => s.consumer.setConnected(connected)));
    }

    function dimOthers(services, matched) {
        services.filter(s => !matched.includes(s)).forEach(s => MBV.pulse('card-' + s.id, 'dimmed', 600));
    }

    MBV.rabbitmq = {
        modes: ['hello', 'work', 'pubsub', 'routing', 'topics', 'rpc', 'confirms'],

        /* ---------- Tutorial 1: Hello World ---------- */
        hello: {
            init() {
                const queue = new Queue('hello', 'hello');
                new Consumer(queue, { id: 'receiver', name: 'Receiver' });
                MBV.renderLayout({
                    producers: MBV.producerCard({ id: 'sender', name: 'Sender' }),
                    broker: queue.html(),
                    consumers: MBV.consumerCard({ id: 'receiver', name: 'Receiver' }),
                });
                MBV.onSend('sender', () => publishToQueue('sender', queue));
            },
        },

        /* ---------- Tutorial 2: Work Queues ---------- */
        work: {
            init() {
                const queue = new Queue('task', 'task_queue');
                const workers = [1, 2, 3].map(n => new Consumer(queue, {
                    id: 'w' + n,
                    name: 'Worker ' + n,
                    requeueOnFail: true,
                    async handle(msg, isAlive) {
                        await MBV.animateProgress(this.id, 1200 + Math.random() * 800, isAlive);
                    },
                    onAck(msg) {
                        MBV.countDelivered(this.id);
                        MBV.log('ACK', t('rabbitmq.log.ack', { id: msg.id, worker: this.name }));
                    },
                }));
                MBV.renderLayout({
                    producers: MBV.producerCard({ id: 'taskprod', name: 'Task Producer', icon: '\uD83D\uDCCB' }),
                    broker: queue.html(),
                    consumers: workers.map(w => MBV.consumerCard({
                        id: w.id,
                        name: w.name,
                        icon: '\u2699\uFE0F',
                        toggle: true,
                        body: `<span class="rr-indicator" id="rr-${w.id}">\u25B6</span><span class="card-status ready" id="status-${w.id}">${t('ui.status.ready')}</span>`,
                        stats: [['ui.card.processed', 'count-' + w.id]],
                        footer: MBV.progressBar(w.id),
                    })).join(''),
                });
                workers.forEach(w => MBV.onToggle(w.id, connected => w.setConnected(connected)));
                MBV.onSend('taskprod', () => publishToQueue('taskprod', queue));
                queue.render();
            },
        },

        /* ---------- Tutorial 3: Publish/Subscribe (fanout) ---------- */
        pubsub: {
            init() {
                const services = [
                    { id: 'log-svc', name: 'Log Service', icon: '\uD83D\uDCDD', queueName: 'log_queue' },
                    { id: 'cache-svc', name: 'Cache Service', icon: '\uD83D\uDCBE', queueName: 'cache_queue' },
                    { id: 'notify-svc', name: 'Notification Service', icon: '\uD83D\uDD14', queueName: 'notify_queue' },
                    { id: 'analytics-svc', name: 'Analytics Service', icon: '\uD83D\uDCC8', queueName: 'analytics_queue' },
                ];
                const producers = [{ id: 'pub1', name: 'Publisher 1' }, { id: 'pub2', name: 'Publisher 2' }];
                renderExchange({ type: 'fanout', name: 'logs', producers, services });
                producers.forEach(({ id }) => MBV.onSend(id, () =>
                    publishToExchange(id, 'logs', '', () => services.map(s => s.queue))));
            },
        },

        /* ---------- Tutorial 4: Routing (direct) ---------- */
        routing: {
            init() {
                const services = [
                    { id: 'err-handler', name: 'Error Handler', icon: '\u274C', binding: 'error', queueName: 'error_queue' },
                    { id: 'warn-monitor', name: 'Warning Monitor', icon: '\u26A0\uFE0F', binding: 'warning', queueName: 'warning_queue' },
                    { id: 'info-logger', name: 'Info Logger', icon: '\u2139\uFE0F', binding: 'info', queueName: 'info_queue' },
                ];
                const keySelect = (id, selected) => `
                    <div class="routing-selector">
                        <select id="rkey-${id}" aria-label="routing key">
                            ${[...services.map(s => s.binding), 'debug'].map(k => `<option ${k === selected ? 'selected' : ''}>${k}</option>`).join('')}
                        </select>
                    </div>`;
                const producers = [
                    { id: 'app-logger', name: 'App Logger', body: keySelect('app-logger', 'error') },
                    { id: 'db-logger', name: 'DB Logger', body: keySelect('db-logger', 'warning') },
                ];
                renderExchange({
                    type: 'direct', name: 'logs_direct', producers, services,
                    consumerBody: s => `<div class="card-meta">binding key: <span class="key-label">${s.binding}</span></div>`,
                });
                const route = key => {
                    const matched = services.filter(s => s.binding === key);
                    matched.forEach(s => MBV.pulse(`q-${s.id}-binding`, 'matched', 800));
                    dimOthers(services, matched);
                    return matched.map(s => s.queue);
                };
                producers.forEach(({ id }) => MBV.onSend(id, () =>
                    publishToExchange(id, 'logs_direct', MBV.el('rkey-' + id).value, route)));
            },
        },

        /* ---------- Tutorial 5: Topics ---------- */
        topics: {
            quickKeys: ['orders.eu.created', 'payments.failed', 'user.login', 'orders.created', 'chat.notifications', 'payments.tracked'],

            init() {
                const services = [
                    { id: 'inventory', name: 'Inventory Service', icon: '\uD83D\uDCE6', queueName: 'inventory_queue', patterns: ['orders.#', 'payments.#'] },
                    { id: 'email', name: 'Email Worker', icon: '\uD83D\uDCE7', queueName: 'email_queue', patterns: ['*.notifications', 'orders.created'] },
                    { id: 'analytics', name: 'Analytics DB', icon: '\uD83D\uDCC8', queueName: 'analytics_queue', patterns: ['#.tracked', 'payments.*'] },
                    { id: 'audit', name: 'Audit Logger', icon: '\uD83D\uDD0D', queueName: 'audit_queue', patterns: ['#'] },
                ];
                const keyInput = (id, value) => `
                    <div class="routing-selector">
                        <input type="text" id="rkey-${id}" aria-label="routing key" placeholder="routing.key" maxlength="255" value="${value}">
                    </div>
                    ${MBV.quickKeys('rkey-' + id, this.quickKeys)}`;
                const producers = [
                    { id: 'topic-pub1', name: 'Service A', body: keyInput('topic-pub1', 'orders.eu.created') },
                    { id: 'topic-pub2', name: 'Service B', body: keyInput('topic-pub2', 'payments.failed') },
                ];
                renderExchange({
                    type: 'topic', name: 'events_topic', producers, services,
                    consumerBody: s => `
                        <div class="card-subs" id="subs-${s.id}"></div>
                        <form class="add-sub-form" id="add-${s.id}">
                            <input type="text" aria-label="${t('rabbitmq.ui.add_pattern')}" placeholder="${t('rabbitmq.ui.add_pattern')}" maxlength="255">
                            <button class="add-sub-btn">+</button>
                        </form>`,
                });
                services.forEach(s => this.bindPatterns(s));
                MBV.bindQuickKeys();

                const route = key => {
                    const matched = services.filter(s => {
                        const hits = s.patterns.filter(p => MBV.matchTopic(p, key));
                        MBV.el('subs-' + s.id).querySelectorAll('.sub-tag').forEach(tag => {
                            if (hits.includes(tag.dataset.pattern)) MBV.pulse(tag, 'matched', 1000);
                        });
                        return hits.length;
                    });
                    dimOthers(services, matched);
                    return matched.map(s => s.queue);
                };
                producers.forEach(({ id }) => MBV.onSend(id, () => {
                    const key = MBV.el('rkey-' + id).value.trim();
                    if (!/^[\w-]+(\.[\w-]+)*$/.test(key)) return MBV.log('ERROR', t('rabbitmq.log.invalid_key', { key }));
                    publishToExchange(id, 'events_topic', key, route);
                }));
            },

            bindPatterns(service) {
                const render = () => {
                    MBV.el('subs-' + service.id).innerHTML = service.patterns.map(p => `
                        <span class="sub-tag" data-pattern="${MBV.esc(p)}">${MBV.esc(p)} <button class="remove-sub" aria-label="${t('rabbitmq.ui.remove_pattern')}">\u00D7</button></span>`).join('');
                    MBV.el('subs-' + service.id).querySelectorAll('.remove-sub').forEach((btn, i) => {
                        btn.onclick = () => { service.patterns.splice(i, 1); render(); };
                    });
                };
                MBV.el('add-' + service.id).onsubmit = event => {
                    event.preventDefault();
                    const input = event.target.querySelector('input');
                    const pattern = input.value.trim();
                    if (!/^([\w-]+|\*|#)(\.([\w-]+|\*|#))*$/.test(pattern)) return MBV.log('ERROR', t('rabbitmq.log.invalid_key', { key: pattern }));
                    if (!service.patterns.includes(pattern)) service.patterns.push(pattern);
                    input.value = '';
                    render();
                };
                render();
            },
        },

        /* ---------- Tutorial 6: RPC ---------- */
        rpc: {
            init() {
                const requests = new Queue('rpc', 'rpc_queue');
                const replies = new Queue('reply', 'amq.gen-reply', { binding: 'reply_to', reversed: true });

                new Consumer(requests, {
                    id: 'rpc-server',
                    name: 'RPC Server',
                    handle: async (msg, isAlive) => {
                        this.setCall(msg.corrId, 'processing');
                        await MBV.animateProgress('rpc-server', 800 + Math.random() * 400, isAlive);
                        MBV.log('REPLY', t('rabbitmq.log.rpc_reply', { corrId: msg.corrId }));
                        await MBV.animateDot('port-rpc-server', replies.inPort, { label: 'reply \u00B7 ' + msg.corrId, cssClass: 'reply-dot' });
                        replies.store({ id: msg.id, corrId: msg.corrId, label: 'reply \u00B7 ' + msg.corrId });
                    },
                    onFail: msg => {
                        this.setCall(msg.corrId, 'processing');
                        MBV.later(() => {
                            this.setCall(msg.corrId, 'timeout');
                            MBV.log('ERROR', t('rabbitmq.log.rpc_timeout', { corrId: msg.corrId }));
                        }, 1500);
                    },
                });
                new Consumer(replies, {
                    id: 'rpc-client',
                    name: 'RPC Client',
                    onAck: msg => {
                        MBV.bump('replies-rpc-client');
                        MBV.addBadge('rpc-client', `\u21A9 ${msg.corrId} \u2713`, 'reply');
                        MBV.log('REPLY', t('rabbitmq.log.rpc_res', { corrId: msg.corrId }));
                        this.setCall(msg.corrId, 'replied');
                    },
                });

                MBV.renderLayout({
                    producers: MBV.producerCard({
                        id: 'rpc-client', name: 'RPC Client', icon: '\uD83D\uDCBB', button: t('ui.btn.send_request'),
                        stats: [['ui.card.sent', 'sent-rpc-client'], ['ui.card.replies', 'replies-rpc-client']],
                    }),
                    broker: requests.html() + replies.html(),
                    consumers: MBV.consumerCard({
                        id: 'rpc-server', name: 'RPC Server', icon: '\u2699\uFE0F', footer: MBV.progressBar('rpc-server'),
                        stats: [['ui.card.processed', 'count-rpc-server']],
                    }),
                    extra: '<div id="rpc-calls"></div>',
                });
                MBV.onSend('rpc-client', () => {
                    const corrId = Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
                    this.setCall(corrId, 'waiting');
                    publishToQueue('rpc-client', requests, { corrId, label: 'req \u00B7 ' + corrId });
                });
            },

            /* The calls the client keeps open, one line per correlation_id */
            setCall(corrId, status) {
                let line = MBV.el('call-' + corrId);
                if (!line) {
                    line = document.createElement('div');
                    line.className = 'rpc-call';
                    line.id = 'call-' + corrId;
                    line.innerHTML = `<span class="rpc-call-id">correlation_id ${corrId}</span><span class="rpc-call-status"></span>`;
                    MBV.el('rpc-calls').appendChild(line);
                }
                line.dataset.status = status;
                line.lastElementChild.textContent = t('rabbitmq.ui.rpc_' + status);
                if (status === 'replied' || status === 'timeout') {
                    MBV.later(() => line.classList.add('closed'), 1500);
                    MBV.later(() => line.remove(), 2000);
                }
            },
        },

        /* ---------- Tutorial 7: Publisher Confirms ---------- */
        confirms: {
            init() {
                const queue = new Queue('confirm', 'messages');
                new Consumer(queue, { id: 'confirm-cons', name: 'Consumer' });
                MBV.renderLayout({
                    producers: MBV.producerCard({
                        id: 'confirm-prod', name: 'Producer',
                        stats: [['ui.card.sent', 'sent-confirm-prod'], ['ui.card.ack', 'ack-confirm-prod'], ['ui.card.nack', 'nack-confirm-prod']],
                    }),
                    broker: queue.html(),
                    consumers: MBV.consumerCard({ id: 'confirm-cons', name: 'Consumer' }),
                });
                MBV.onSend('confirm-prod', async () => {
                    if (!MBV.takeError()) return publishToQueue('confirm-prod', queue);
                    /* The broker fails to store the message: no queue gets it, the publisher gets a NACK */
                    const id = MBV.countSent('confirm-prod');
                    MBV.log('SEND', t('rabbitmq.log.send', { id, target: queue.name }));
                    await MBV.animateDot('port-confirm-prod', queue.inPort, { label: '#' + id });
                    MBV.flashStatus('error');
                    confirm('confirm-prod', queue.inPort, id, false);
                });
            },
        },
    };
})();
