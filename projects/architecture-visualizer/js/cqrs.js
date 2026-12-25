/* ===== CQRS ===== */

(function() {
    'use strict';

    /* The entry point changes from mode to mode, the trade-offs of the architecture do not */
    var TRADEOFFS = {
        pros: [
            'Independent scaling of reads and writes',
            'Read models optimized for specific query patterns',
            'Natural fit for event-driven architectures',
            'Clear separation between command and query responsibilities'
        ],
        cons: [
            'Increased system complexity and more moving parts',
            'Eventual consistency between write and read models',
            'Data duplication across read models',
            'More infrastructure to manage (event bus, projections, multiple databases)'
        ],
        whenToUse: 'Best for systems with high-read/low-write ratio, when read and write models have fundamentally different shapes, or when complex query patterns demand denormalized views.'
    };

    ARCHV.cqrs = {
        modes: [
            { id: 'http', label: 'HTTP (Command)', desc: 'HTTP write request enters the Command Side: Command → CommandBus → CommandHandler → Aggregate → Write DB. The client gets its answer right away, the event reaches the Read Model later. Event Sourcing is often paired with CQRS, but it is a separate decision.' },
            { id: 'console', label: 'Console (Query)', desc: 'Console query goes through the Query Side: Query → QueryBus → QueryHandler → ReadModel → Read DB, and the data comes back the same way. Read models are optimized for specific query patterns.' },
            { id: 'message', label: 'Message (Event)', desc: 'An event from another service is translated into a command for the write side. The event that the write side publishes in turn updates the read side. Shows how CQRS handles eventual consistency.' }
        ],

        depRules: [
            { from: 'Controller', to: 'CommandBus', allowed: true },
            { from: 'Controller', to: 'QueryBus', allowed: true },
            { from: 'CommandHandler', to: 'Aggregate', allowed: true },
            { from: 'QueryHandler', to: 'ReadModel', allowed: true },
            { from: 'Projector', to: 'ReadModel', allowed: true },
            { from: 'CommandHandler', to: 'ReadModel', allowed: false },
            { from: 'QueryHandler', to: 'Aggregate', allowed: false },
            { from: 'Query Side', to: 'Write DB', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'Command Side handles all writes through CommandBus and CommandHandlers',
                    'Events are the bridge between write and read sides',
                    'Read models are eventually consistent projections of write-side events',
                    'Write model is optimized for business rules; read model is optimized for queries'
                ],
                concepts: [
                    { term: 'Command', definition: 'An immutable object representing an intent to change state. Dispatched via CommandBus to the appropriate handler.' },
                    { term: 'CommandHandler', definition: 'Processes a specific command: loads the aggregate, lets it apply the rules, saves it, and hands over the resulting events for publishing.' },
                    { term: 'Write DB', definition: 'Stores the state of aggregates and is the source of truth. With Event Sourcing an event store takes its place, but CQRS does not require it.' },
                    { term: 'ReadModel', definition: 'A denormalized projection optimized for specific query patterns, updated from events.' }
                ],
                tradeoffs: TRADEOFFS
            },
            console: {
                principles: [
                    'Query Side serves reads from optimized, denormalized models',
                    'QueryBus routes queries to specialized handlers',
                    'Read models hold no unique data: they can be dropped and rebuilt from the write side',
                    'Different read models can serve different query patterns from the same events'
                ],
                concepts: [
                    { term: 'Query', definition: 'A request for data that does not modify state. Routed via QueryBus to the appropriate handler.' },
                    { term: 'QueryHandler', definition: 'Reads from the optimized read model and returns a result. Never modifies write-side state.' },
                    { term: 'QueryBus', definition: 'Dispatches queries to the correct handler. Enables middleware (caching, logging, authorization).' }
                ],
                tradeoffs: TRADEOFFS
            },
            message: {
                principles: [
                    'Events from external systems can trigger commands on the write side',
                    'Projection updates happen asynchronously after the write side is saved',
                    'Eventual consistency is embraced as a design trade-off for scalability',
                    'The event bus decouples event producers from projection consumers'
                ],
                concepts: [
                    { term: 'Projection', definition: 'The process of transforming events into read model state. Performed by a Projector that subscribes to the event bus.' },
                    { term: 'Eventual Consistency', definition: 'Read models may lag behind the write model. The system guarantees convergence, not immediate consistency.' }
                ],
                tradeoffs: TRADEOFFS
            }
        }
    };

    /* Each row is a list of components */
    function renderSide(id, title, rows) {
        return '<div class="archv-split-side" id="' + id + '">' +
            '<div class="archv-split-title">' + title + '</div>' +
            rows.map(function(row) { return ARCHV.renderComponents(row); }).join('') + '</div>';
    }

    function render(entryIcon, entryLabel) {
        return ARCHV.renderComponents([
            ['comp-cqrs-entry', entryLabel, entryIcon, 'Entry point: turns the input into a command or a query and hands it to the bus']
        ]) +
            '<div class="layout-split">' +
            renderSide('side-command', ARCHV.text('cqrs.side.command', 'Command Side (Write)'), [
                [['comp-cqrs-command', 'Command', '&#x1F4DD;', 'Immutable object representing an intent to change state']],
                [['comp-cqrs-cmdbus', 'CommandBus', '&#x1F4E8;', 'Dispatches commands to appropriate handlers with middleware support']],
                [['comp-cqrs-cmdhandler', 'CommandHandler', '&#x2699;', 'Processes a command: loads aggregate, runs domain logic, saves the result']],
                [['comp-cqrs-aggregate', 'Aggregate', '&#x1F4E6;', 'Domain object enforcing business rules on the write side']],
                [['comp-cqrs-writedb', 'Write DB', '&#x1F4BE;', 'Stores the state of aggregates, the source of truth']]
            ]) +
            renderSide('side-query', ARCHV.text('cqrs.side.query', 'Query Side (Read)'), [
                [['comp-cqrs-query', 'Query', '&#x1F50D;', 'Read-only request for data that does not modify state']],
                [['comp-cqrs-querybus', 'QueryBus', '&#x1F4E8;', 'Routes queries to specialized handlers with middleware']],
                [['comp-cqrs-queryhandler', 'QueryHandler', '&#x2699;', 'Reads from optimized read model, never modifies write-side state']],
                [
                    ['comp-cqrs-readmodel', 'ReadModel', '&#x1F4CA;', 'Denormalized projection optimized for specific query patterns'],
                    ['comp-cqrs-readdb', 'Read DB', '&#x1F4BE;', 'Database optimized for read queries, separate from write store']
                ],
                [['comp-cqrs-projector', 'Projector', '&#x1F4FD;', 'Subscribes to events and turns them into read model updates']]
            ]) +
            '</div>' +
            ARCHV.renderBar('archv-event-bus', 'comp-cqrs-eventbus', '&#x1F4E1;', ARCHV.text('cqrs.bridge.eventbus', 'Event Bus (Projections)'),
                'Routes events from write side to projection consumers for read model updates',
                '<span class="archv-async-badge">' + ARCHV.text('cqrs.badge.async', 'async') + '</span>');
    }

    ARCHV.defineMode('cqrs', 'http', {
        requestLabel: 'CQRS: write side — commands are explicit objects, never direct state mutations',
        render: function() { return render('&#x1F310;', 'Controller'); },
        steps: [
            { elementId: 'comp-cqrs-entry', label: 'Controller', description: 'POST /orders asks to change the state, so it goes to the write side', logType: 'REQUEST' },
            { elementId: 'comp-cqrs-command', layerId: 'side-command', label: 'Command', description: 'CreateOrderCommand — explicit command object created', logType: 'COMMAND' },
            { elementId: 'comp-cqrs-cmdbus', layerId: 'side-command', label: 'CommandBus', description: 'Dispatch to handler', logType: 'COMMAND' },
            { elementId: 'comp-cqrs-cmdhandler', layerId: 'side-command', label: 'CommandHandler', description: 'Handle create order', logType: 'LAYER' },
            { elementId: 'comp-cqrs-aggregate', layerId: 'side-command', label: 'Aggregate', description: 'Order aggregate applies rules and records OrderCreated', logType: 'LAYER' },
            { elementId: 'comp-cqrs-writedb', layerId: 'side-command', label: 'Write DB', description: 'CommandHandler saves the aggregate together with its event', logType: 'LAYER', arrowFromId: 'comp-cqrs-cmdhandler', arrowBow: -95 },
            { elementId: 'comp-cqrs-entry', label: 'Controller', description: 'Client gets the order id: a command returns no data to display', logType: 'RESPONSE', arrowFromId: 'comp-cqrs-cmdhandler' },
            { elementId: 'comp-cqrs-eventbus', label: 'Event Bus', description: 'OrderCreated is published after the save', logType: 'EVENT', arrowFromId: 'comp-cqrs-writedb' },
            { elementId: 'comp-cqrs-projector', layerId: 'side-query', label: 'Projector', description: 'Projector receives the event a moment later', logType: 'EVENT' },
            { elementId: 'comp-cqrs-readmodel', layerId: 'side-query', label: 'ReadModel', description: 'Project to read model', logType: 'LAYER' },
            { elementId: 'comp-cqrs-readdb', layerId: 'side-query', label: 'Read DB', description: 'Update read database', logType: 'LAYER' }
        ]
    });

    ARCHV.defineMode('cqrs', 'console', {
        requestLabel: 'CQRS: read side — queries read from optimized denormalized projections',
        render: function() { return render('&#x1F4BB;', 'ConsoleCommand'); },
        steps: [
            { elementId: 'comp-cqrs-entry', label: 'ConsoleCommand', description: 'order:show 42 only asks for data, so it goes to the read side', logType: 'REQUEST' },
            { elementId: 'comp-cqrs-query', layerId: 'side-query', label: 'Query', description: 'GetOrderDetails query dispatched to read side — never touches write model', logType: 'QUERY' },
            { elementId: 'comp-cqrs-querybus', layerId: 'side-query', label: 'QueryBus', description: 'Dispatch to handler', logType: 'QUERY' },
            { elementId: 'comp-cqrs-queryhandler', layerId: 'side-query', label: 'QueryHandler', description: 'Handle query', logType: 'LAYER' },
            { elementId: 'comp-cqrs-readmodel', layerId: 'side-query', label: 'ReadModel', description: 'Read from optimized model', logType: 'LAYER' },
            { elementId: 'comp-cqrs-readdb', layerId: 'side-query', label: 'Read DB', description: 'Fetch from read database', logType: 'LAYER' },
            { elementId: 'comp-cqrs-queryhandler', layerId: 'side-query', label: 'QueryHandler', description: 'The view is stored ready-made, nothing to join or compute', logType: 'RESPONSE' },
            { elementId: 'comp-cqrs-entry', label: 'ConsoleCommand', description: 'Print the order, the state has not changed', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('cqrs', 'message', {
        requestLabel: 'CQRS: external event becomes a command, its result reaches the read side later',
        render: function() { return render('&#x1F4E9;', 'MessageConsumer'); },
        steps: [
            { elementId: 'comp-cqrs-entry', label: 'MessageConsumer', description: 'PaymentReceived arrives from the payment service', logType: 'REQUEST' },
            { elementId: 'comp-cqrs-command', layerId: 'side-command', label: 'Command', description: 'The event is translated into ConfirmOrderCommand', logType: 'COMMAND' },
            { elementId: 'comp-cqrs-cmdbus', layerId: 'side-command', label: 'CommandBus', description: 'Dispatch to handler', logType: 'COMMAND' },
            { elementId: 'comp-cqrs-cmdhandler', layerId: 'side-command', label: 'CommandHandler', description: 'Load the order from the write side', logType: 'LAYER' },
            { elementId: 'comp-cqrs-aggregate', layerId: 'side-command', label: 'Aggregate', description: 'Order aggregate checks the transition and records OrderConfirmed', logType: 'LAYER' },
            { elementId: 'comp-cqrs-writedb', layerId: 'side-command', label: 'Write DB', description: 'CommandHandler saves the aggregate together with its event', logType: 'LAYER', arrowFromId: 'comp-cqrs-cmdhandler', arrowBow: -95 },
            { elementId: 'comp-cqrs-entry', label: 'MessageConsumer', description: 'Acknowledge the message', logType: 'RESPONSE', arrowFromId: 'comp-cqrs-cmdhandler' },
            { elementId: 'comp-cqrs-eventbus', label: 'Event Bus', description: 'OrderConfirmed is published after the save', logType: 'EVENT', arrowFromId: 'comp-cqrs-writedb' },
            { elementId: 'comp-cqrs-projector', layerId: 'side-query', label: 'Projector', description: 'Until this moment queries still show the order as unpaid', logType: 'EVENT' },
            { elementId: 'comp-cqrs-readmodel', layerId: 'side-query', label: 'ReadModel', description: 'Update read model', logType: 'LAYER' },
            { elementId: 'comp-cqrs-readdb', layerId: 'side-query', label: 'Read DB', description: 'Update read database', logType: 'LAYER' }
        ]
    });
})();
