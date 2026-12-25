/* ===== Event-Driven Architecture ===== */

(function() {
    'use strict';

    /* Shared by the two modes without a coordinator */
    var LOOSE_COUPLING = {
        pros: [
            'Loose coupling — producers and consumers are completely independent',
            'Scalability — add consumers without modifying producers',
            'Resilience — failure in one consumer does not affect others',
            'Natural fit for asynchronous workflows and integrations'
        ],
        cons: [
            'Eventual consistency — no immediate guarantee all consumers have processed',
            'Debugging distributed event flows is significantly harder',
            'Message ordering challenges across partitions and consumers',
            'Harder to reason about the overall system behavior'
        ],
        whenToUse: 'Best when multiple independent consumers need to react to the same events, for async workflows, and when integrating loosely coupled systems or microservices.'
    };

    ARCHV.eda = {
        modes: [
            { id: 'http', label: 'HTTP (Publish)', desc: 'HTTP request triggers an action that publishes a domain event to the Event Bus. Multiple consumers react independently, each to the events it has subscribed to. No direct coupling between producer and consumers.' },
            { id: 'choreography', label: 'Choreography', desc: 'Services react to events independently without central coordination. Each service listens for events it cares about and publishes new events. The flow emerges from individual service reactions.' },
            { id: 'orchestration', label: 'Orchestration (Saga)', desc: 'A Saga orchestrator coordinates the distributed transaction. It sends commands to services and reacts to their responses, managing the overall workflow and compensation on failure.' }
        ],

        depRules: [
            { from: 'Producer', to: 'Event Bus', allowed: true },
            { from: 'Event Bus', to: 'Consumer', allowed: true },
            { from: 'Saga', to: 'Service (command)', allowed: true },
            { from: 'Service', to: 'Event Bus (event)', allowed: true },
            { from: 'Producer', to: 'Consumer (direct)', allowed: false },
            { from: 'Consumer', to: 'Producer (direct)', allowed: false },
            { from: 'Consumer A', to: 'Consumer B (direct)', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'Producers publish events without knowledge of consumers',
                    'Consumers react independently to events they subscribe to',
                    'Event Bus decouples producers from consumers completely',
                    'Multiple consumers can process the same event for different purposes'
                ],
                concepts: [
                    { term: 'Event Bus', definition: 'A messaging infrastructure that routes events from producers to interested consumers without direct coupling.' },
                    { term: 'Producer', definition: 'A service that publishes domain events when something significant happens in its domain.' },
                    { term: 'Consumer', definition: 'A service that subscribes to events and reacts independently, without the producer knowing.' }
                ],
                tradeoffs: LOOSE_COUPLING
            },
            choreography: {
                principles: [
                    'No central coordinator — each service reacts and publishes independently',
                    'The overall flow emerges from individual service reactions',
                    'Each service owns its decision to react or not',
                    'New services can join the flow by subscribing to existing events'
                ],
                concepts: [
                    { term: 'Choreography', definition: 'A coordination pattern where services react to events independently, with no central orchestrator controlling the flow.' },
                    { term: 'Event Chain', definition: 'A sequence of events where one service\'s reaction triggers events that other services react to, forming an implicit workflow.' }
                ],
                tradeoffs: LOOSE_COUPLING
            },
            orchestration: {
                principles: [
                    'Saga orchestrator manages the distributed transaction lifecycle',
                    'Each step sends a command and waits for a response event',
                    'Compensation logic handles failures at any step',
                    'The orchestrator is the single place to understand the full workflow'
                ],
                concepts: [
                    { term: 'Saga', definition: 'A pattern for managing distributed transactions by coordinating a sequence of local transactions with compensating actions for rollback.' },
                    { term: 'Orchestrator', definition: 'A central coordinator that sends commands to services and reacts to their response events, managing the overall workflow.' },
                    { term: 'Compensation', definition: 'A rollback action executed when a step in the saga fails, undoing the effects of previously completed steps.' }
                ],
                tradeoffs: {
                    pros: [
                        'The whole workflow is described in one place and is easy to follow',
                        'Compensation is explicit: the orchestrator knows which steps to undo',
                        'Services stay simple — they execute commands and report the result',
                        'The state of every running process is known and can be monitored'
                    ],
                    cons: [
                        'The orchestrator is one more component to build, deploy, and keep available',
                        'Business logic tends to leak from services into the orchestrator',
                        'The orchestrator knows every participant — a new step means changing it',
                        'Still eventually consistent: other services can see intermediate states'
                    ],
                    whenToUse: 'Best for long business processes with many steps and strict compensation rules, when it matters to see where each process stands.'
                }
            }
        }
    };

    /* parts: { users, saga } - what this scenario needs besides the order service, the bus and the consumers */
    function render(parts) {
        return '<div class="layout-event-mesh">' +
            '<div class="archv-mesh-label">' + ARCHV.text('eda.label.producers', 'Producers') + '</div>' +
            '<div class="archv-card-row">' +
                ARCHV.renderCard('comp-eda-prod-order', '&#x1F6D2;', 'Order Service', 'Publishes order-related domain events (OrderCreated, OrderConfirmed, etc.)') +
                (parts.users ? ARCHV.renderCard('comp-eda-prod-user', '&#x1F464;', 'User Service', 'Publishes user-related events (UserRegistered, ProfileUpdated, etc.)') : '') +
            '</div>' +
            (parts.saga ? ARCHV.renderBar('archv-saga-box', 'comp-eda-saga', '&#x1F3AF;', ARCHV.text('eda.saga.label', 'Saga Orchestrator'),
                'Central coordinator managing distributed transaction steps and compensations') : '') +
            ARCHV.renderBar('archv-event-bus', 'comp-eda-bus', '&#x1F4E1;', ARCHV.text('eda.eventbus.label', 'Event Bus / Message Broker'),
                'Messaging infrastructure routing events from producers to interested consumers') +
            '<div class="archv-card-row">' +
                ARCHV.renderCard('comp-eda-cons-inventory', '&#x1F4E6;', 'Inventory', 'Reacts to order events by reserving or releasing stock items') +
                ARCHV.renderCard('comp-eda-cons-payment', '&#x1F4B3;', 'Payment', 'Charges the customer and reports the result') +
                ARCHV.renderCard('comp-eda-cons-shipping', '&#x1F69A;', 'Shipping', 'Plans the delivery, creates the shipment once the order is paid') +
                ARCHV.renderCard('comp-eda-cons-analytics', '&#x1F4CA;', 'Analytics', 'Tracks metrics and builds reports from all domain events') +
                ARCHV.renderCard('comp-eda-cons-notify', '&#x1F514;', 'Notification', 'Sends notifications (email, SMS, push) in response to domain events') +
            '</div>' +
            '<div class="archv-mesh-label">' + ARCHV.text('eda.label.consumers', 'Consumers') + '</div>' +
            '</div>';
    }

    ARCHV.defineMode('eda', 'http', {
        requestLabel: 'EDA: service publishes event instead of calling downstream services directly',
        render: function() { return render({ users: true }); },
        steps: [
            { elementId: 'comp-eda-prod-order', label: 'Order Service', description: 'POST /api/orders creates an order — publishes event for interested consumers', logType: 'REQUEST' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Publish OrderCreated event', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-inventory', label: 'Inventory', description: 'Reserve stock items', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-payment', label: 'Payment', description: 'Initiate payment', logType: 'EVENT', parallel: true },
            { elementId: 'comp-eda-cons-shipping', label: 'Shipping', description: 'Estimate the delivery date', logType: 'EVENT', parallel: true },
            { elementId: 'comp-eda-cons-analytics', label: 'Analytics', description: 'Track order metric', logType: 'EVENT', parallel: true },
            { elementId: 'comp-eda-cons-notify', label: 'Notification', description: 'Send confirmation email', logType: 'EVENT', parallel: true },
            { elementId: 'comp-eda-prod-user', label: 'User Service', description: 'A user signs up — another producer, the same bus', logType: 'REQUEST', noArrowFromPrev: true, badgePosition: 'right' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Publish UserRegistered event', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-analytics', label: 'Analytics', description: 'Count the registration, the other services have not subscribed to it', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-notify', label: 'Notification', description: 'Send welcome email', logType: 'EVENT', parallel: true }
        ]
    });

    ARCHV.defineMode('eda', 'choreography', {
        requestLabel: 'EDA Choreography: no coordinator — services independently react and emit events',
        render: function() { return render({}); },
        steps: [
            { elementId: 'comp-eda-prod-order', label: 'Order Service', description: 'OrderCreated event emitted — each service will react independently', logType: 'REQUEST' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Route OrderCreated', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-inventory', label: 'Inventory', description: 'Reserve stock, emit StockReserved', logType: 'EVENT' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Route StockReserved', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-payment', label: 'Payment', description: 'Charge the customer, emit PaymentProcessed', logType: 'EVENT' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Route PaymentProcessed', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-shipping', label: 'Shipping', description: 'Create the shipment, emit ShipmentCreated', logType: 'EVENT' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Route ShipmentCreated', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-analytics', label: 'Analytics', description: 'Track full order lifecycle', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-notify', label: 'Notification', description: 'Send shipment notification', logType: 'EVENT', parallel: true },
            { elementId: 'comp-eda-prod-order', label: 'Order Service', description: 'Mark the order as shipped', logType: 'EVENT', arrowFromId: 'comp-eda-bus', parallel: true }
        ]
    });

    /* Commands and replies run along the column of the service they are meant for */
    ARCHV.defineMode('eda', 'orchestration', {
        requestLabel: 'EDA Orchestration: central coordinator sends commands and tracks completion',
        legend: {
            sync: ['arch.legend.command', 'Command'],
            async: ['arch.legend.event_reply', 'Event (Reply)']
        },
        render: function() { return render({ saga: true }); },
        steps: [
            { elementId: 'comp-eda-prod-order', label: 'Order Service', description: 'Order created — Saga Orchestrator takes control of the workflow', logType: 'REQUEST' },
            { elementId: 'comp-eda-saga', label: 'Saga', description: 'Begin OrderSaga', logType: 'COMMAND' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Send ReserveStock command', logType: 'COMMAND', arrowAlignId: 'comp-eda-cons-inventory' },
            { elementId: 'comp-eda-cons-inventory', label: 'Inventory', description: 'Reserve stock', logType: 'COMMAND' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'StockReserved reply', logType: 'EVENT' },
            { elementId: 'comp-eda-saga', label: 'Saga', description: 'Step 1 done, next: payment', logType: 'EVENT', arrowAlignId: 'comp-eda-cons-inventory' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Send ProcessPayment command', logType: 'COMMAND', arrowAlignId: 'comp-eda-cons-payment' },
            { elementId: 'comp-eda-cons-payment', label: 'Payment', description: 'Process payment', logType: 'COMMAND' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'PaymentProcessed reply', logType: 'EVENT' },
            { elementId: 'comp-eda-saga', label: 'Saga', description: 'Step 2 done, next: shipping', logType: 'EVENT', arrowAlignId: 'comp-eda-cons-payment' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Send CreateShipment command', logType: 'COMMAND', arrowAlignId: 'comp-eda-cons-shipping' },
            { elementId: 'comp-eda-cons-shipping', label: 'Shipping', description: 'Create shipment', logType: 'COMMAND' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'ShipmentCreated reply', logType: 'EVENT' },
            { elementId: 'comp-eda-saga', label: 'Saga', description: 'Step 3 done, nothing to compensate', logType: 'EVENT', arrowAlignId: 'comp-eda-cons-shipping' },
            { elementId: 'comp-eda-prod-order', label: 'Order Service', description: 'Saga completed successfully', logType: 'RESPONSE' },
            { elementId: 'comp-eda-bus', label: 'Event Bus', description: 'Saga publishes OrderCompleted for everyone interested', logType: 'EVENT', arrowFromId: 'comp-eda-saga', arrowAlignId: 'comp-eda-cons-analytics' },
            { elementId: 'comp-eda-cons-analytics', label: 'Analytics', description: 'Track full order lifecycle', logType: 'EVENT' },
            { elementId: 'comp-eda-cons-notify', label: 'Notification', description: 'Send order confirmation', logType: 'EVENT', parallel: true }
        ]
    });
})();
