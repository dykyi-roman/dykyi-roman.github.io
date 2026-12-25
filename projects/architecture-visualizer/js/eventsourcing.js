/* ===== Event Sourcing ===== */

(function() {
    'use strict';

    /* The scenario changes from mode to mode, the trade-offs of the architecture do not */
    var TRADEOFFS = {
        pros: [
            'Complete audit trail — every state change is recorded as an immutable event',
            'Time-travel and replay — reconstruct state at any point in history',
            'Event-driven by nature — downstream systems react to events',
            'No data loss — events are append-only, nothing is overwritten'
        ],
        cons: [
            'Query complexity — cannot simply SELECT current state from a table',
            'Schema evolution is hard — changing event structure affects replay',
            'Storage growth — event streams grow indefinitely without snapshotting',
            'Steep learning curve — fundamentally different from CRUD mental model'
        ],
        whenToUse: 'Best for domains requiring a complete audit trail, the ability to replay or project events, and financial or compliance-driven systems where data loss is unacceptable.'
    };

    ARCHV.eventsourcing = {
        modes: [
            { id: 'http', label: 'HTTP Request', desc: 'Command arrives via HTTP. The aggregate is rebuilt from its past events, checks the command and, instead of updating a row, emits a new event. The event is appended to the Event Store, the single source of truth, and read models catch up later.' },
            { id: 'console', label: 'Rebuild State', desc: 'Demonstrates state reconstruction: all events from the Event Store are replayed in order to rebuild the current aggregate state. This is the core advantage of Event Sourcing.' },
            { id: 'message', label: 'Projection Update', desc: 'Events from the Event Store are projected into read-optimized views (projections). Each projection can build a different representation of the same event stream.' }
        ],

        depRules: [
            { from: 'CommandHandler', to: 'Aggregate', allowed: true },
            { from: 'CommandHandler', to: 'Event Store (read, append)', allowed: true },
            { from: 'Event Store', to: 'Event Bus', allowed: true },
            { from: 'Event Bus', to: 'Projections', allowed: true },
            { from: 'Projections', to: 'Event Store (rebuild)', allowed: true },
            { from: 'CommandHandler', to: 'Stored event (update, delete)', allowed: false },
            { from: 'Aggregate', to: 'Projections', allowed: false },
            { from: 'Projections', to: 'Aggregate', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'Events are the single source of truth — the current state is derived from them',
                    'Aggregates are loaded by replaying their event stream',
                    'New state changes produce new events appended to the store',
                    'Projections transform events into query-optimized read models'
                ],
                concepts: [
                    { term: 'Event Store', definition: 'An append-only log of domain events. The authoritative source of truth for all state changes.' },
                    { term: 'Event Replay', definition: 'The process of rebuilding aggregate state by sequentially applying all events from the stream.' },
                    { term: 'Aggregate', definition: 'A domain object whose state is rebuilt from events rather than loaded from a mutable row in a database.' }
                ],
                tradeoffs: TRADEOFFS
            },
            console: {
                principles: [
                    'State is always rebuilt from events, anything stored besides them is only a copy',
                    'Replay applies events in order to reconstruct aggregate state',
                    'Snapshots can optimize replay for long event streams',
                    'The event stream is the single source of truth'
                ],
                concepts: [
                    { term: 'State Reconstruction', definition: 'Rebuilding the current state of an aggregate by replaying all its events from the beginning.' },
                    { term: 'Snapshot', definition: 'A periodic checkpoint of aggregate state to avoid replaying the entire event stream on every load.' }
                ],
                tradeoffs: TRADEOFFS
            },
            message: {
                principles: [
                    'Projections build different read representations from the same event stream',
                    'Each projection can focus on a specific query pattern or view',
                    'Projections are disposable — they can be deleted and rebuilt from events',
                    'Multiple projections can process the same events independently'
                ],
                concepts: [
                    { term: 'Projection', definition: 'A process that reads events and builds a read-optimized view (list, detail, statistics, search index).' },
                    { term: 'Read Model', definition: 'A denormalized data structure built by a projection, optimized for a specific query pattern.' }
                ],
                tradeoffs: TRADEOFFS
            }
        }
    };

    var EVENTS = [
        ['OrderCreated', 'Immutable event: order was created with initial data'],
        ['ItemAdded', 'Immutable event: an item was added to the order'],
        ['ItemAdded', 'Immutable event: another item was added to the order'],
        ['OrderConfirmed', 'Immutable event: order was confirmed by the customer'],
        ['PaymentReceived', 'Immutable event: payment was received for the order']
    ];

    function renderEvent(id, no, name, tooltip, cls) {
        return '<div class="archv-event-card' + (cls || '') + '" id="' + id + '"' + ARCHV.tooltipAttr(id, tooltip) + '>' +
            '<span class="archv-event-seq">#' + no + '</span>' +
            '<span class="archv-event-name" id="' + id + '-name">' + name + '</span></div>';
    }

    /* pending: the stream ends with an empty slot for the event the command is about to add */
    function renderStore(count, pending) {
        return '<div class="archv-layer" id="layer-es-store">' +
            '<div class="archv-layer-name">' + ARCHV.text('eventsourcing.layer.store', 'Event Store (Append-Only Source of Truth)') + '</div>' +
            '<div class="archv-timeline">' +
            EVENTS.slice(0, count).map(function(event, i) {
                return renderEvent('comp-es-evt' + (i + 1), i + 1, event[0], event[1]);
            }).join('') +
            (pending ? renderEvent('comp-es-new', count + 1, '…', 'Next event to be appended to the stream', ' is-pending') : '') +
            '</div></div>';
    }

    function renderReadSide() {
        return ARCHV.renderBar('archv-event-bus', 'comp-es-eventbus', '&#x1F4E1;', ARCHV.text('eventsourcing.eventbus.label', 'Event Bus'),
            'Publishes committed events to downstream consumers asynchronously',
            '<span class="archv-async-badge">' + ARCHV.text('cqrs.badge.async', 'async') + '</span>') +
            '<div class="archv-layer" id="layer-es-projections">' +
                '<div class="archv-layer-name">' + ARCHV.text('eventsourcing.layer.projections', 'Projections (Read Models)') + '</div>' +
                '<div class="archv-card-row">' +
                    ARCHV.renderCard('comp-es-proj-list', '&#x1F4CB;', 'Order List', 'Read model: flat list of orders optimized for listing and filtering') +
                    ARCHV.renderCard('comp-es-proj-detail', '&#x1F4CA;', 'Order Detail', 'Read model: detailed order view with all items and status history') +
                    ARCHV.renderCard('comp-es-proj-stats', '&#x1F4C8;', 'Statistics', 'Read model: aggregated statistics like revenue, counts, averages') +
                    ARCHV.renderCard('comp-es-proj-search', '&#x1F50D;', 'Search Index', 'Read model: full-text search index for fast order lookup') +
                '</div>' +
            '</div>';
    }

    function renderCommandSide(components) {
        return ARCHV.renderLayer('layer-es-command', ARCHV.text('eventsourcing.layer.command', 'Command Processing'), components);
    }

    var AGGREGATE = ['comp-es-aggregate', 'Aggregate', '&#x1F4E6;', 'Rebuilt from its events, checks the command and emits a new event'];

    ARCHV.defineMode('eventsourcing', 'http', {
        requestLabel: 'Event Sourcing: command produces event appended to immutable stream, not a row update',
        render: function() {
            return '<div class="layout-timeline">' +
                renderCommandSide([
                    ['comp-es-command', 'Command', '&#x1F4DD;', 'Intent to change state, may be rejected by the aggregate'],
                    ['comp-es-handler', 'CommandHandler', '&#x2699;', 'Loads the event stream, passes the command to the aggregate and saves what it emits'],
                    AGGREGATE
                ]) +
                renderStore(3, true) + renderReadSide() + '</div>';
        },
        steps: [
            { elementId: 'comp-es-command', layerId: 'layer-es-command', label: 'Command', description: 'POST /orders/42/items becomes AddItem command', logType: 'COMMAND' },
            { elementId: 'comp-es-handler', layerId: 'layer-es-command', label: 'CommandHandler', description: 'Find the event stream of Order #42', logType: 'LAYER' },
            { elementId: 'comp-es-evt1', layerId: 'layer-es-store', label: 'Replay #1', description: 'OrderCreated applied', logType: 'REPLAY' },
            { elementId: 'comp-es-evt2', layerId: 'layer-es-store', label: 'Replay #2', description: 'ItemAdded applied', logType: 'REPLAY' },
            { elementId: 'comp-es-evt3', layerId: 'layer-es-store', label: 'Replay #3', description: 'ItemAdded applied', logType: 'REPLAY' },
            { elementId: 'comp-es-aggregate', layerId: 'layer-es-command', label: 'Aggregate', description: 'State rebuilt: 2 items, not confirmed yet, so one more item is allowed', logType: 'REPLAY' },
            { elementId: 'comp-es-new', layerId: 'layer-es-store', label: 'New Event', description: 'ItemAdded #4 appended to store', logType: 'WRITE_EVENT', texts: { 'comp-es-new-name': 'ItemAdded' } },
            { elementId: 'comp-es-handler', layerId: 'layer-es-command', label: 'CommandHandler', description: 'Event is stored, the command is complete', logType: 'RESPONSE' },
            { elementId: 'comp-es-eventbus', label: 'Event Bus', description: 'Publish event to subscribers', logType: 'ASYNC', arrowFromId: 'comp-es-new' },
            { elementId: 'comp-es-proj-list', layerId: 'layer-es-projections', label: 'Order List', description: 'Update list projection', logType: 'ASYNC' },
            { elementId: 'comp-es-proj-detail', layerId: 'layer-es-projections', label: 'Order Detail', description: 'Update detail projection', logType: 'ASYNC', parallel: true }
        ]
    });

    ARCHV.defineMode('eventsourcing', 'console', {
        requestLabel: 'Event Sourcing: state rebuilt by replaying all events in sequence',
        render: function() {
            return '<div class="layout-timeline">' + renderCommandSide([AGGREGATE]) + renderStore(5, false) + '</div>';
        },
        steps: [
            { elementId: 'comp-es-aggregate', layerId: 'layer-es-command', label: 'Aggregate', description: 'Rebuild Order #42 from event stream — start with an empty object', logType: 'LOAD' },
            { elementId: 'comp-es-evt1', layerId: 'layer-es-store', label: 'Event #1', description: 'Apply OrderCreated', logType: 'REPLAY' },
            { elementId: 'comp-es-evt2', layerId: 'layer-es-store', label: 'Event #2', description: 'Apply ItemAdded', logType: 'REPLAY' },
            { elementId: 'comp-es-evt3', layerId: 'layer-es-store', label: 'Event #3', description: 'Apply ItemAdded', logType: 'REPLAY' },
            { elementId: 'comp-es-evt4', layerId: 'layer-es-store', label: 'Event #4', description: 'Apply OrderConfirmed', logType: 'REPLAY' },
            { elementId: 'comp-es-evt5', layerId: 'layer-es-store', label: 'Event #5', description: 'Apply PaymentReceived', logType: 'REPLAY' },
            { elementId: 'comp-es-aggregate', layerId: 'layer-es-command', label: 'Aggregate', description: 'State fully rebuilt: confirmed, paid, 2 items', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('eventsourcing', 'message', {
        requestLabel: 'Event Sourcing: projections independently transform events into read-optimized views',
        render: function() {
            return '<div class="layout-timeline">' + renderStore(5, false) + renderReadSide() + '</div>';
        },
        steps: [
            { elementId: 'comp-es-evt4', layerId: 'layer-es-store', label: 'Event #4', description: 'OrderConfirmed event read from store — projections will transform it', logType: 'EVENT' },
            { elementId: 'comp-es-eventbus', label: 'Event Bus', description: 'Route OrderConfirmed to consumers', logType: 'ASYNC' },
            { elementId: 'comp-es-proj-list', layerId: 'layer-es-projections', label: 'Order List', description: 'Update order status to confirmed', logType: 'ASYNC' },
            { elementId: 'comp-es-proj-detail', layerId: 'layer-es-projections', label: 'Order Detail', description: 'Add confirmation timestamp', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-es-evt5', layerId: 'layer-es-store', label: 'Event #5', description: 'PaymentReceived is next in the stream, the order is kept', logType: 'EVENT', noArrowFromPrev: true },
            { elementId: 'comp-es-eventbus', label: 'Event Bus', description: 'Route PaymentReceived to consumers', logType: 'ASYNC' },
            { elementId: 'comp-es-proj-stats', layerId: 'layer-es-projections', label: 'Statistics', description: 'Increment revenue counter', logType: 'ASYNC' },
            { elementId: 'comp-es-proj-search', layerId: 'layer-es-projections', label: 'Search Index', description: 'Re-index order as paid', logType: 'ASYNC', parallel: true }
        ]
    });
})();
