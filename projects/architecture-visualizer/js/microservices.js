/* ===== Microservices Architecture ===== */

(function() {
    'use strict';

    var SAGA_RULES = [
        { from: 'Client', to: 'API Gateway', allowed: true },
        { from: 'API Gateway', to: 'Saga Orchestrator', allowed: true },
        { from: 'Saga Orchestrator', to: 'Service (command)', allowed: true },
        { from: 'Service', to: 'Database (own)', allowed: true },
        { from: 'Saga Orchestrator', to: 'Database (of a service)', allowed: false },
        { from: 'Service', to: 'Next service of the saga (direct)', allowed: false },
        { from: 'Service', to: 'Database (other)', allowed: false }
    ];

    ARCHV.microservices = {
        zoneStat: ['arch.stat.services', 'Services'],

        modes: [
            { id: 'sync', label: 'Sync (REST/gRPC)', desc: 'Synchronous request enters through the API Gateway, which authenticates it and routes it to a service. Services call each other over REST or gRPC inside the Service Mesh: the gateway serves external clients only. The client waits until the whole chain has answered.' },
            { id: 'async', label: 'Async (Events)', desc: 'Event-driven communication between services via a Message Queue. Services publish domain events after state changes. Other services consume relevant events and react independently. No direct service-to-service calls.' },
            { id: 'saga', label: 'Saga ✓', desc: 'Successful distributed transaction coordinated by a Saga Orchestrator. Each step is a local transaction committed sequentially. All steps complete successfully and the order is fulfilled.' },
            { id: 'saga-fail', label: 'Saga ✗', desc: 'Failed saga with compensating transactions executed in reverse order. Payment fails after inventory is reserved, triggering compensations to restore consistency.' }
        ],

        depRules: {
            sync: [
                { from: 'Client', to: 'API Gateway', allowed: true },
                { from: 'API Gateway', to: 'Any Service', allowed: true },
                { from: 'Service', to: 'Service (REST/gRPC in the mesh)', allowed: true },
                { from: 'Service', to: 'Database (own)', allowed: true },
                { from: 'Client', to: 'Service (direct)', allowed: false },
                { from: 'Service', to: 'Database (other)', allowed: false }
            ],
            async: [
                { from: 'Service', to: 'Message Queue (publish)', allowed: true },
                { from: 'Message Queue', to: 'Service (consume)', allowed: true },
                { from: 'Service', to: 'Database (own)', allowed: true },
                { from: 'Service', to: 'Service (direct)', allowed: false },
                { from: 'Service', to: 'Database (other)', allowed: false }
            ],
            saga: SAGA_RULES,
            'saga-fail': SAGA_RULES
        },

        details: {
            sync: {
                principles: [
                    'API Gateway is the single entry point — clients never call services directly',
                    'Each service owns its data store (Database per Service pattern)',
                    'Service Mesh is an infrastructure layer (sidecar proxies), not a separate service',
                    'Services call each other inside the mesh — the gateway is for external clients only',
                    'Order Service orchestrates the workflow: calls Inventory, then Payment, then responds',
                    'Use timeouts, retries, and circuit breakers to handle failures gracefully'
                ],
                concepts: [
                    { term: 'API Gateway', definition: 'Reverse proxy that routes requests to appropriate services, handles authentication, rate limiting, and response aggregation.' },
                    { term: 'Service Mesh', definition: 'Infrastructure layer (e.g., Istio, Linkerd) — sidecar proxies at each service managing discovery, load balancing, TLS, and observability. Not a separate node in the call chain.' },
                    { term: 'Database per Service', definition: 'Each microservice owns its private database. No direct database sharing between services.' },
                    { term: 'Circuit Breaker', definition: 'Pattern that prevents cascading failures by detecting failures and short-circuiting calls to unhealthy services.' }
                ],
                tradeoffs: {
                    pros: [
                        'Simple request-response model, easy to understand and debug',
                        'The caller gets the final result at once — nothing to poll or wait for',
                        'Familiar HTTP/gRPC tooling and infrastructure',
                        'Straightforward error handling with status codes'
                    ],
                    cons: [
                        'Temporal coupling — caller is blocked until all downstream services respond',
                        'Cascading failures if one service is slow or unavailable',
                        'Increased latency with each hop in the call chain',
                        'Tight coupling through API contracts'
                    ],
                    whenToUse: 'Best for queries and operations that need an immediate response. Use when the client expects a synchronous result and the call chain is short (2-3 hops max).'
                }
            },
            async: {
                principles: [
                    'Services communicate via events through a Message Queue — no direct calls',
                    'Message Queue (Kafka/RabbitMQ) ensures reliable delivery and decouples producers from consumers',
                    'Notification Service is a pure event consumer — never called synchronously',
                    'Each service reacts to events it cares about independently',
                    'Eventual consistency — state converges over time, not immediately',
                    'Events are immutable facts describing what happened, not commands'
                ],
                concepts: [
                    { term: 'Domain Event', definition: 'An immutable record of something that happened in a service (e.g., OrderCreated, PaymentProcessed).' },
                    { term: 'Message Queue', definition: 'Infrastructure (e.g., Kafka, RabbitMQ) that routes events from producers to interested consumers asynchronously.' },
                    { term: 'Eventual Consistency', definition: 'Data across services will become consistent over time as events are processed, but may be temporarily inconsistent.' },
                    { term: 'Idempotency', definition: 'Consumers must handle duplicate events safely. Processing the same event twice should produce the same result.' }
                ],
                tradeoffs: {
                    pros: [
                        'Loose coupling — services are fully independent',
                        'High resilience — failures in one service do not cascade',
                        'Better scalability — services process events at their own pace',
                        'Natural audit trail from event streams'
                    ],
                    cons: [
                        'Eventual consistency makes reasoning about state harder',
                        'Debugging distributed event flows is challenging',
                        'Message ordering and duplicate handling add complexity',
                        'No immediate response to the caller'
                    ],
                    whenToUse: 'Best for workflows where services can react independently and immediate consistency is not required. Ideal for high-throughput systems with varying processing speeds.'
                }
            },
            saga: {
                principles: [
                    'Distributed transactions are broken into a sequence of local transactions',
                    'Each step has a compensating transaction to undo its effects on failure',
                    'Saga Orchestrator coordinates the sequence and handles failures',
                    'No distributed locks — each service commits locally',
                    'Compensations must be idempotent and safe to retry'
                ],
                concepts: [
                    { term: 'Saga Orchestrator', definition: 'Central coordinator that manages the saga workflow: sends commands, waits for replies, triggers compensations on failure.' },
                    { term: 'Compensating Transaction', definition: 'An operation that semantically undoes a previously committed transaction (e.g., refund payment, release inventory).' },
                    { term: 'Local Transaction', definition: 'Each service commits changes to its own database independently, without a global distributed transaction.' },
                    { term: 'Saga Step', definition: 'A single local transaction in the saga sequence. Each step has a corresponding compensation action.' }
                ],
                tradeoffs: {
                    pros: [
                        'Maintains data consistency across services without distributed locks',
                        'Clear workflow visibility through the orchestrator',
                        'Each service remains autonomous with local transactions',
                        'Failure handling is explicit and well-defined'
                    ],
                    cons: [
                        'Complex to implement — each step needs a compensating action',
                        'Eventual consistency during saga execution',
                        'Orchestrator can become a single point of failure',
                        'Debugging failed sagas across multiple services is difficult'
                    ],
                    whenToUse: 'Best for business operations that span multiple services and require data consistency (e.g., order fulfillment, booking). Use when two-phase commit is not feasible.'
                }
            },
            'saga-fail': {
                principles: [
                    'Compensating transactions undo committed steps in reverse order',
                    'Each compensation must be idempotent — safe to retry on failure',
                    'Orchestrator tracks which steps succeeded to know what to compensate',
                    'Compensations are semantic inverses, not rollbacks (e.g., refund vs. undo payment)',
                    'The system remains in a consistent state after all compensations complete'
                ],
                concepts: [
                    { term: 'Compensating Transaction', definition: 'An operation that semantically undoes a previously committed local transaction (e.g., release inventory, cancel payment).' },
                    { term: 'Backward Recovery', definition: 'The process of executing compensating transactions in reverse order of the original saga steps to restore consistency.' },
                    { term: 'Saga Log', definition: 'A persistent record of saga progress. Tracks which steps completed and which compensations are needed on failure.' },
                    { term: 'Semantic Undo', definition: 'Unlike database rollback, compensations create new transactions that reverse the business effect (e.g., a refund creates a new credit, not a deletion).' }
                ],
                tradeoffs: {
                    pros: [
                        'Guarantees eventual consistency even on partial failures',
                        'Each service remains autonomous — no distributed locks',
                        'Failure handling is explicit and auditable via saga log',
                        'Compensations can include business logic (notifications, alerts)'
                    ],
                    cons: [
                        'Every step must have a well-defined compensation — doubles implementation effort',
                        'Compensations themselves can fail, requiring retry logic',
                        'Intermediate inconsistency is visible during compensation execution',
                        'Complex to test all failure-and-compensation scenarios'
                    ],
                    whenToUse: 'Essential when distributed transactions can fail at any step and you need automated recovery. Design compensations from the start — retrofitting them is extremely difficult.'
                }
            }
        }
    };

    /* tooltip is a text, or { key, fallback } where a service plays another part in this mode */
    function renderService(name, title, icon, db, tooltip) {
        return '<div class="archv-ms-service" id="svc-' + name + '">' +
            ARCHV.renderComponent('comp-ms-' + name + '-svc', title, icon, tooltip) +
            '<span class="archv-ms-db" id="db-ms-' + name + '">&#x1F4BE; ' + db + '</span>' +
            '</div>';
    }

    function renderQueue(tooltip) {
        return ARCHV.renderBar('archv-event-bus', 'comp-ms-queue', '&#x1F4E1;',
            ARCHV.text('microservices.queue.label', 'Message Queue'), tooltip);
    }

    var QUEUE_TOOLTIP = {
        key: 'microservices.tooltip.queue_async',
        fallback: 'Kafka / RabbitMQ — asynchronous message routing. Decouples producers from consumers for reliable event delivery.'
    };

    function renderEntry() {
        return ARCHV.renderComponents([['comp-ms-client', 'Client', '&#x1F4F1;', 'External client application (web, mobile, or API consumer).']]) +
            ARCHV.renderComponents([['comp-ms-gateway', 'API Gateway', '&#x1F6E1;', 'Single entry point for all client requests. Handles routing, authentication, rate limiting, and response aggregation.']]);
    }

    function renderMesh(orchestrator, services) {
        return '<div class="archv-ms-mesh">' +
            '<span class="archv-ms-mesh-label">' + ARCHV.text('microservices.mesh.label', 'Service Mesh (Istio / Linkerd)') + '</span>' +
            orchestrator +
            '<div class="archv-ms-services">' + services.join('') + '</div></div>';
    }

    var PAYMENT_TOOLTIP = 'Processes payments, manages transactions, and handles refunds. Owns the payments database.';
    var INVENTORY_TOOLTIP = 'Manages product stock levels, reservations, and warehouse operations. Owns the inventory database.';
    var NOTIFICATION_TOOLTIP = 'Sends emails, SMS, and push notifications. Consumes events from the Message Queue — never called directly.';

    /* ===== Sync: request/response chain ===== */
    ARCHV.defineMode('microservices', 'sync', {
        requestLabel: 'Microservices Sync: client → API Gateway → Order Service, which calls its neighbours inside the mesh',
        legend: { sync: ['arch.legend.sync_http', 'Sync (HTTP/gRPC)'] },
        render: function() {
            return '<div class="layout-microservices">' + renderEntry() +
                renderMesh('', [
                    renderService('user', 'User', '&#x1F464;', 'users_db', 'Manages user accounts, authentication, and profile data. Owns its own user database.'),
                    renderService('payment', 'Payment', '&#x1F4B3;', 'payments_db', PAYMENT_TOOLTIP),
                    renderService('order', 'Order', '&#x1F6D2;', 'orders_db', 'Handles order creation, status tracking, and order lifecycle. Calls Inventory and Payment inside the mesh.'),
                    renderService('inventory', 'Inventory', '&#x1F4E6;', 'inventory_db', INVENTORY_TOOLTIP),
                    renderService('notification', 'Notification', '&#x1F514;', 'notifications_db', NOTIFICATION_TOOLTIP)
                ]) +
                renderQueue(QUEUE_TOOLTIP) + '</div>';
        },
        steps: [
            { elementId: 'comp-ms-client', label: 'Client', description: 'POST /api/orders sent to API Gateway — gateway handles auth and routing', logType: 'REQUEST' },
            { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Receive request, authenticate via User Service', logType: 'FLOW' },
            { elementId: 'comp-ms-user-svc', layerId: 'svc-user', label: 'User Service', description: 'Validate JWT token, return user context', logType: 'FLOW' },
            { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Auth OK, route to Order Service', logType: 'RESPONSE' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Create a pending order, call the neighbours one by one', logType: 'COMMAND' },
            { elementId: 'comp-ms-inventory-svc', layerId: 'svc-inventory', label: 'Inventory Service', description: 'Reserve stock via REST', logType: 'FLOW' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Stock OK, process payment', logType: 'RESPONSE' },
            { elementId: 'comp-ms-payment-svc', layerId: 'svc-payment', label: 'Payment Service', description: 'Process payment via gRPC', logType: 'FLOW' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Payment confirmed, finalize order', logType: 'RESPONSE' },
            { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Return response to client', logType: 'RESPONSE' },
            { elementId: 'comp-ms-client', label: 'Client', description: 'Receive order confirmation', logType: 'RESPONSE' },
            { elementId: 'comp-ms-queue', label: 'Message Queue', description: 'Publish OrderConfirmed event, the client does not wait for it', logType: 'ASYNC', arrowFromId: 'svc-order' },
            { elementId: 'comp-ms-notification-svc', layerId: 'svc-notification', label: 'Notification Service', description: 'Consume event, send confirmation email', logType: 'EVENT', arrowToId: 'svc-notification' }
        ]
    });

    /* ===== Async: events via the message queue ===== */
    ARCHV.defineMode('microservices', 'async', {
        requestLabel: 'Microservices Async: services react to events via Message Queue',
        legend: { sync: ['arch.legend.db_write', 'DB Write'] },
        render: function() {
            return '<div class="layout-microservices is-async">' +
                '<div class="archv-ms-services is-above">' +
                    renderService('order', 'Order Service', '&#x1F6D2;', 'orders_db', {
                        key: 'microservices.tooltip.order_async',
                        fallback: 'Creates orders and publishes OrderCreated events. Consumes PaymentProcessed to finalize orders.'
                    }) +
                    renderService('inventory', 'Inventory Service', '&#x1F4E6;', 'inventory_db', {
                        key: 'microservices.tooltip.inventory_async',
                        fallback: 'Consumes OrderCreated, reserves stock, publishes StockReserved event.'
                    }) +
                '</div>' +
                renderQueue(QUEUE_TOOLTIP) +
                '<div class="archv-ms-services">' +
                    renderService('payment', 'Payment Service', '&#x1F4B3;', 'payments_db', {
                        key: 'microservices.tooltip.payment_async',
                        fallback: 'Consumes StockReserved, processes payment, publishes PaymentProcessed event.'
                    }) +
                    renderService('notification', 'Notification Service', '&#x1F514;', 'notifications_db', {
                        key: 'microservices.tooltip.notification_async',
                        fallback: 'Consumes PaymentProcessed events and sends confirmation notifications. Pure consumer — never called directly.'
                    }) +
                '</div></div>';
        },
        steps: [
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'New order accepted with status PENDING, the client is not kept waiting', logType: 'REQUEST' },
            { elementId: 'db-ms-order', layerId: 'svc-order', label: 'orders_db', description: 'Save the order and its event in one transaction (outbox)', logType: 'FLOW' },
            { elementId: 'comp-ms-queue', label: 'Message Queue', description: 'Receive OrderCreated, route to subscribers', logType: 'ASYNC', arrowFromId: 'comp-ms-order-svc' },
            { elementId: 'comp-ms-inventory-svc', layerId: 'svc-inventory', label: 'Inventory Service', description: 'Consume OrderCreated, reserve stock', logType: 'EVENT' },
            { elementId: 'db-ms-inventory', layerId: 'svc-inventory', label: 'inventory_db', description: 'Save stock reservation', logType: 'FLOW' },
            { elementId: 'comp-ms-queue', label: 'Message Queue', description: 'Inventory publishes StockReserved event', logType: 'ASYNC', arrowFromId: 'comp-ms-inventory-svc' },
            { elementId: 'comp-ms-payment-svc', layerId: 'svc-payment', label: 'Payment Service', description: 'Consume StockReserved, process payment', logType: 'EVENT' },
            { elementId: 'db-ms-payment', layerId: 'svc-payment', label: 'payments_db', description: 'Save payment transaction', logType: 'FLOW' },
            { elementId: 'comp-ms-queue', label: 'Message Queue', description: 'Payment publishes PaymentProcessed event', logType: 'ASYNC', arrowFromId: 'comp-ms-payment-svc' },
            { elementId: 'comp-ms-notification-svc', layerId: 'svc-notification', label: 'Notification Service', description: 'Consume PaymentProcessed, send confirmation email', logType: 'EVENT' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Consume PaymentProcessed, finalize order status', logType: 'EVENT', parallel: true },
            { elementId: 'db-ms-notification', layerId: 'svc-notification', label: 'notifications_db', description: 'Save notification log', logType: 'FLOW', arrowFromId: 'comp-ms-notification-svc' },
            { elementId: 'db-ms-order', layerId: 'svc-order', label: 'orders_db', description: 'Update order status', logType: 'FLOW', arrowFromId: 'comp-ms-order-svc', parallel: true, arrowFromOffset: 0.3, arrowToOffset: 0.35 }
        ]
    });

    /* ===== Saga: the orchestrator calls the services one after another ===== */
    function renderSaga() {
        return '<div class="layout-microservices">' + renderEntry() +
            renderMesh(
                ARCHV.renderBar('archv-saga-box', 'comp-ms-orchestrator', '&#x1F3AF;', ARCHV.text('microservices.saga.label', 'Saga Orchestrator'),
                    'Central coordinator that manages the saga workflow. Sends commands to services, waits for replies, and triggers compensating transactions on failure.'),
                [
                    renderService('order', 'Order Service', '&#x1F6D2;', 'orders_db', {
                        key: 'microservices.tooltip.order_saga',
                        fallback: 'Owns the order and its status: PENDING, CONFIRMED or REJECTED. Knows nothing about the other steps.'
                    }),
                    renderService('inventory', 'Inventory', '&#x1F4E6;', 'inventory_db', INVENTORY_TOOLTIP),
                    renderService('payment', 'Payment', '&#x1F4B3;', 'payments_db', PAYMENT_TOOLTIP),
                    renderService('notification', 'Notification', '&#x1F514;', 'notifications_db', NOTIFICATION_TOOLTIP)
                ]) +
            renderQueue({
                key: 'microservices.tooltip.queue_saga',
                fallback: 'Kafka / RabbitMQ — used by the Saga Orchestrator to publish the outcome (OrderCompleted, OrderRejected). Notification Service consumes these events asynchronously.'
            }) + '</div>';
    }

    var SAGA_START = [
        { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Route to Saga Orchestrator', logType: 'REQUEST' },
        { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Initiate order saga', logType: 'COMMAND' },
        { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Step 1: Create order with status PENDING (local tx)', logType: 'COMMAND' },
        { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Order created', logType: 'RESPONSE' },
        { elementId: 'comp-ms-inventory-svc', layerId: 'svc-inventory', label: 'Inventory Service', description: 'Step 2: Reserve inventory (local tx)', logType: 'COMMAND' },
        { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Inventory reserved', logType: 'RESPONSE' },
        { elementId: 'comp-ms-payment-svc', layerId: 'svc-payment', label: 'Payment Service', description: 'Step 3: Process payment (local tx)', logType: 'COMMAND' }
    ];

    /* The outcome is published past the services, along the right edge of the mesh */
    function publishOutcome(description) {
        return {
            elementId: 'comp-ms-queue', label: 'Message Queue', description: description, logType: 'ASYNC',
            arrowFromId: 'comp-ms-orchestrator', arrowFromOffset: 0.47, arrowToOffset: 0.445, arrowBow: 0
        };
    }

    ARCHV.defineMode('microservices', 'saga', {
        requestLabel: 'Microservices Saga: orchestrator coordinates inventory, payment, confirmation',
        legend: { sync: ['arch.legend.sync_http', 'Sync (HTTP/gRPC)'] },
        render: renderSaga,
        steps: [
            { elementId: 'comp-ms-client', label: 'Client', description: 'POST /api/orders — routed to Saga Orchestrator for distributed coordination', logType: 'REQUEST' }
        ].concat(SAGA_START, [
            { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Payment processed', logType: 'RESPONSE' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Step 4: Confirm order (local tx)', logType: 'COMMAND' },
            { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Order confirmed', logType: 'RESPONSE' },
            { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Return response to client', logType: 'RESPONSE' },
            { elementId: 'comp-ms-client', label: 'Client', description: 'Receive order confirmation', logType: 'RESPONSE' },
            publishOutcome('Publish OrderCompleted event'),
            { elementId: 'comp-ms-notification-svc', layerId: 'svc-notification', label: 'Notification Service', description: 'Consume event, send notification', logType: 'EVENT', arrowToId: 'svc-notification' }
        ])
    });

    ARCHV.defineMode('microservices', 'saga-fail', {
        requestLabel: 'Microservices Saga Failure: payment fails, compensating transactions undo inventory',
        legend: { sync: ['arch.legend.sync_http', 'Sync (HTTP/gRPC)'] },
        render: renderSaga,
        steps: [
            { elementId: 'comp-ms-client', label: 'Client', description: 'POST /api/orders — this request will fail at payment step', logType: 'REQUEST' }
        ].concat(SAGA_START, [
            { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Payment failed (tx not committed), start compensation', logType: 'ERROR' },
            { elementId: 'comp-ms-inventory-svc', layerId: 'svc-inventory', label: 'Inventory Service', description: 'Compensate: Release reserved stock (undo Step 2)', logType: 'COMPENSATE' },
            { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'Stock released', logType: 'RESPONSE' },
            { elementId: 'comp-ms-order-svc', layerId: 'svc-order', label: 'Order Service', description: 'Compensate: Mark order as REJECTED (undo Step 1)', logType: 'COMPENSATE' },
            { elementId: 'comp-ms-orchestrator', label: 'Saga Orchestrator', description: 'All compensations done, saga failed', logType: 'RESPONSE' },
            { elementId: 'comp-ms-gateway', label: 'API Gateway', description: 'Return 409 Conflict to client', logType: 'RESPONSE' },
            { elementId: 'comp-ms-client', label: 'Client', description: 'Order rejected — inventory released, no charge', logType: 'RESPONSE' },
            publishOutcome('Publish OrderRejected event'),
            { elementId: 'comp-ms-notification-svc', layerId: 'svc-notification', label: 'Notification Service', description: 'Consume event, tell the customer that the payment failed', logType: 'EVENT', arrowToId: 'svc-notification' }
        ])
    });
})();
