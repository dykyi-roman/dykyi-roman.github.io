/* ===== Domain-Driven Design ===== */

(function() {
    'use strict';

    /* Shared by the three modes that look inside a single context */
    var TACTICAL = {
        pros: [
            'Rich domain models that closely reflect business reality',
            'Ubiquitous Language bridges communication between devs and domain experts',
            'Bounded Contexts enable team autonomy and independent deployability',
            'Complex domain logic is well organized within aggregates and services'
        ],
        cons: [
            'Steep learning curve — requires deep understanding of strategic and tactical patterns',
            'Overkill for simple CRUD applications with little business logic',
            'Significant upfront modeling effort before writing code',
            'Aggregate boundary design is notoriously difficult to get right'
        ],
        whenToUse: 'Best for complex business domains with many rules, multiple teams working on different subdomains, and evolving requirements where the cost of misunderstanding the domain is high.'
    };

    var LAYER_RULES = [
        { from: 'Presentation', to: 'Application', allowed: true },
        { from: 'Application', to: 'Domain', allowed: true },
        { from: 'Infrastructure', to: 'Domain (implements)', allowed: true },
        { from: 'Context A', to: 'Context B (event through ACL)', allowed: true },
        { from: 'Domain', to: 'Infrastructure', allowed: false },
        { from: 'Domain', to: 'Presentation', allowed: false },
        { from: 'Context A', to: 'Context B (direct)', allowed: false }
    ];

    var SAGA_RULES = [
        { from: 'Saga', to: 'Context (command)', allowed: true },
        { from: 'Context', to: 'Event Bus (event)', allowed: true },
        { from: 'Event Bus', to: 'Saga', allowed: true },
        { from: 'Saga', to: 'Aggregate of a context (direct)', allowed: false },
        { from: 'Context A', to: 'Context B (direct)', allowed: false }
    ];

    ARCHV.ddd = {
        modes: [
            { id: 'http', label: 'HTTP Request', desc: 'HTTP request enters the Bounded Context through the Presentation layer (Controller). UseCase orchestrates domain logic and persists the Aggregate via Repository. Domain Events propagate between contexts through the EventBus.' },
            { id: 'console', label: 'Console', desc: 'Console command triggers a use case within a Bounded Context. Domain logic stays isolated inside the context boundary, communicating with other contexts via Domain Events.' },
            { id: 'message', label: 'Message', desc: 'Domain Event from another Bounded Context arrives through the Anti-Corruption Layer, gets translated, and processed within the local context. This demonstrates context mapping.' },
            { id: 'context-map', label: 'Context Map', desc: 'Bird\'s-eye view of all Bounded Contexts and their strategic relationships: ACL, Shared Kernel, Customer-Supplier, Conformist. Before writing code, define how contexts relate to each other.' },
            { id: 'open-host', label: 'Open Host', desc: 'A context publishes a formal API (Open Host Service) with Published Language (OpenAPI/Protobuf). Multiple downstream contexts consume the same standardized contract instead of point-to-point translations.' },
            { id: 'saga', label: 'Saga ✓', desc: 'Saga/Process Manager coordinates a business process spanning multiple Bounded Contexts. Each context owns its local transaction; the Saga orchestrates the overall workflow. All steps succeed: Order → Payment → Shipment → COMPLETED.' },
            { id: 'saga-fail', label: 'Saga ✗', desc: 'Payment fails after the Order is created. Saga Orchestrator triggers compensating transactions in reverse order: CancelOrder undoes the committed step. State machine reaches COMPENSATED instead of COMPLETED.' },
            { id: 'domain-events', label: 'Domain Events', desc: 'A Domain Event propagates through the Event Bus to multiple contexts. Each consumer translates the event through its own ACL/Translator into its local Ubiquitous Language, demonstrating eventual consistency.' }
        ],

        depRules: {
            http: LAYER_RULES,
            console: LAYER_RULES,
            message: LAYER_RULES,
            'context-map': [
                { from: 'Upstream', to: 'ACL → Downstream', allowed: true },
                { from: 'Customer (downstream)', to: 'Supplier (upstream)', allowed: true },
                { from: 'Conformist', to: 'Upstream (no translation)', allowed: true },
                { from: 'Shared Kernel', to: 'Both Contexts', allowed: true },
                { from: 'One Team', to: 'Shared Kernel (change alone)', allowed: false },
                { from: 'Upstream', to: 'Downstream (depends on it)', allowed: false }
            ],
            'open-host': [
                { from: 'Upstream', to: 'OHS / Published Language', allowed: true },
                { from: 'OHS', to: 'Downstream (any)', allowed: true },
                { from: 'Downstream', to: 'Domain Model of Upstream', allowed: false },
                { from: 'Upstream', to: 'Downstream (custom API for each)', allowed: false }
            ],
            saga: SAGA_RULES,
            'saga-fail': SAGA_RULES,
            'domain-events': [
                { from: 'Aggregate', to: 'Domain Event', allowed: true },
                { from: 'Infrastructure', to: 'Event Bus (publish)', allowed: true },
                { from: 'Event Bus', to: 'ACL of a consumer', allowed: true },
                { from: 'Producer', to: 'Consumer (direct)', allowed: false },
                { from: 'Consumer', to: 'Producer\'s Model (without ACL)', allowed: false }
            ]
        },

        details: {
            http: {
                principles: [
                    'Bounded Contexts define clear ownership boundaries for domain models',
                    'Ubiquitous Language ensures developers and domain experts share the same vocabulary',
                    'Anti-Corruption Layer protects context boundaries from external model pollution',
                    'Aggregates enforce transactional consistency within a boundary'
                ],
                concepts: [
                    { term: 'Bounded Context', definition: 'A boundary within which a particular domain model is defined and applicable. Each context has its own Ubiquitous Language.' },
                    { term: 'Aggregate', definition: 'A cluster of domain objects treated as a unit for data changes. Has a root entity that controls access.' },
                    { term: 'Anti-Corruption Layer', definition: 'A translation layer that isolates a Bounded Context from external models, preventing foreign concepts from leaking in.' },
                    { term: 'Domain Event', definition: 'A record of something significant that happened in the domain. Used for cross-context communication.' }
                ],
                tradeoffs: TACTICAL
            },
            console: {
                principles: [
                    'Console and HTTP share the same domain model within a Bounded Context',
                    'Domain Services coordinate logic that spans multiple aggregates',
                    'Events propagate state changes without coupling contexts directly',
                    'Application layer orchestrates use cases without containing business rules'
                ],
                concepts: [
                    { term: 'Domain Service', definition: 'A stateless service that encapsulates domain logic which does not naturally belong to a single Entity or Value Object.' },
                    { term: 'Application Service', definition: 'Orchestrates use case execution, coordinates domain objects, but contains no business logic itself.' }
                ],
                tradeoffs: TACTICAL
            },
            message: {
                principles: [
                    'Context Mapping defines relationships between Bounded Contexts',
                    'ACL translates external events into local domain language',
                    'Domain Events are the primary mechanism for cross-context communication',
                    'Each context maintains its own model integrity'
                ],
                concepts: [
                    { term: 'Context Map', definition: 'A visual and conceptual representation of how Bounded Contexts relate to each other (Shared Kernel, Customer-Supplier, Conformist, ACL).' },
                    { term: 'Event-Driven Integration', definition: 'Contexts communicate asynchronously through domain events rather than direct API calls, reducing coupling.' }
                ],
                tradeoffs: TACTICAL
            },
            'context-map': {
                principles: [
                    'Context Map is the first strategic artifact — draw it before writing code',
                    'Each relationship type implies a different integration strategy and team dynamics',
                    'Power asymmetry between teams determines relationship type (upstream/downstream)',
                    'Relationships evolve over time as teams and domains change'
                ],
                concepts: [
                    { term: 'Anti-Corruption Layer (ACL)', definition: 'Downstream context builds a translation layer to protect itself from upstream model changes. Maximum isolation, highest development cost.' },
                    { term: 'Shared Kernel', definition: 'Two contexts share a subset of the domain model (code/schema). Changes require agreement from both teams. Tight coupling but reduces duplication.' },
                    { term: 'Customer-Supplier', definition: 'Upstream (supplier) provides what downstream (customer) needs. Customer can negotiate requirements. Formal interface with versioning.' },
                    { term: 'Conformist', definition: 'Downstream context accepts the upstream model as-is without translation. Simplest integration but no protection from upstream changes.' },
                    { term: 'Context Map', definition: 'A visual representation of all Bounded Contexts in the system and the relationships between them. The starting point for strategic DDD.' }
                ],
                tradeoffs: {
                    pros: [
                        'Gives a bird\'s-eye view of the entire system architecture',
                        'Makes team relationships and power dynamics explicit',
                        'Guides integration strategy decisions before coding',
                        'Helps identify problematic coupling early'
                    ],
                    cons: [
                        'Requires organization-wide understanding of domain boundaries',
                        'Relationships can be subjective and debatable',
                        'Map must be maintained as the system evolves',
                        'Does not capture runtime behavior or data flow'
                    ],
                    whenToUse: 'Essential for any multi-team, multi-context system. Draw the Context Map first when starting a new project or onboarding into an existing one.'
                }
            },
            'open-host': {
                principles: [
                    'Open Host Service provides a single formal API for all consumers',
                    'Published Language defines a shared schema (OpenAPI, Protobuf, Avro)',
                    'Upstream context owns and versions the contract independently',
                    'Consumers are decoupled from the internal domain model of the provider'
                ],
                concepts: [
                    { term: 'Open Host Service (OHS)', definition: 'A well-defined, public API that a Bounded Context exposes for consumption. Unlike point-to-point integrations, OHS serves all consumers uniformly.' },
                    { term: 'Published Language', definition: 'A shared data format (JSON Schema, Protobuf, Avro) that defines the contract. It is the "lingua franca" between contexts.' },
                    { term: 'Contract-First Design', definition: 'The API schema is designed before implementation. Consumers can start integration work in parallel with provider development.' }
                ],
                tradeoffs: {
                    pros: [
                        'Single contract serves multiple consumers — reduces integration effort',
                        'Published Language provides clear documentation and versioning',
                        'Consumers are insulated from internal model changes',
                        'Enables parallel development across teams'
                    ],
                    cons: [
                        'Contract evolution requires careful versioning strategy',
                        'One-size-fits-all API may not suit every consumer optimally',
                        'Upstream team bears the cost of maintaining the public API',
                        'Schema changes can have widespread downstream impact'
                    ],
                    whenToUse: 'When a context has 3+ consumers and you want to avoid building custom integrations for each. Standard approach for platform/core services.'
                }
            },
            saga: {
                principles: [
                    'Each Bounded Context owns its local transaction — no distributed transactions',
                    'Saga Orchestrator coordinates the overall workflow by sending commands',
                    'Each step produces an event that the Saga listens to for state transitions',
                    'Compensation actions are defined for each step to handle failures'
                ],
                concepts: [
                    { term: 'Saga Orchestrator', definition: 'A stateful process manager that coordinates a multi-step business process. It sends commands to contexts and reacts to their events.' },
                    { term: 'Compensating Transaction', definition: 'The reverse operation for a previously completed step. Used to maintain consistency when a later step fails (e.g., refund payment if shipping fails).' },
                    { term: 'Saga State', definition: 'The orchestrator tracks its progress through the workflow (e.g., ORDER_CREATED → PAYMENT_COMPLETED → COMPLETED).' },
                    { term: 'Eventual Consistency', definition: 'The system reaches a consistent state eventually, not immediately. Each local transaction is committed independently.' }
                ],
                tradeoffs: {
                    pros: [
                        'Avoids distributed transactions (2PC) which don\'t scale',
                        'Each context remains autonomous with its own database',
                        'Clear compensation logic for failure handling',
                        'Orchestrator provides single point of workflow visibility'
                    ],
                    cons: [
                        'Complex to implement — requires careful state machine design',
                        'Compensation logic can be as complex as the happy path',
                        'Debugging distributed workflows is challenging',
                        'Eventual consistency requires UI/UX patterns (e.g., "processing...")'
                    ],
                    whenToUse: 'When a business process spans 3+ Bounded Contexts and you need consistency without distributed transactions. Common in e-commerce, booking, and financial systems.'
                }
            },
            'saga-fail': {
                principles: [
                    'Compensating transactions undo committed steps in reverse order',
                    'Each compensation must be idempotent — safe to retry on failure',
                    'Orchestrator tracks which steps succeeded to know what to compensate',
                    'Compensations are semantic inverses, not database rollbacks (e.g., CancelOrder vs. undo)',
                    'The system reaches COMPENSATED state — consistent, not broken'
                ],
                concepts: [
                    { term: 'Compensating Transaction', definition: 'An operation that semantically undoes a previously committed local transaction. CancelOrder reverses CreateOrder, but it is a new command, not a rollback.' },
                    { term: 'Backward Recovery', definition: 'Executing compensating transactions in reverse order of the original saga steps. Only committed steps need compensation.' },
                    { term: 'Saga State Machine', definition: 'States include COMPENSATING and COMPENSATED in addition to happy path states. The orchestrator transitions to COMPENSATING on any step failure.' },
                    { term: 'Semantic Undo', definition: 'Unlike database rollback, compensation creates new domain events (OrderCancelled) that other contexts can react to.' }
                ],
                tradeoffs: {
                    pros: [
                        'Guarantees eventual consistency even on partial failures',
                        'Each context remains autonomous — no distributed locks needed',
                        'Failure handling is explicit and auditable via saga state machine',
                        'Compensations produce domain events that other contexts can consume'
                    ],
                    cons: [
                        'Every step must have a well-defined compensation — doubles implementation effort',
                        'Compensations themselves can fail, requiring retry and dead-letter strategies',
                        'Intermediate inconsistency is visible during compensation execution',
                        'State machine complexity grows with each step added to the saga'
                    ],
                    whenToUse: 'Essential when distributed transactions can fail at any step. Design compensations from the start — retrofitting them into an existing saga is extremely difficult.'
                }
            },
            'domain-events': {
                principles: [
                    'Domain Events represent facts — something that already happened',
                    'Each consumer interprets the event in its own Ubiquitous Language via ACL',
                    'Event Bus decouples producer from consumers — producer doesn\'t know who listens',
                    'Eventual consistency is the natural outcome of event-driven integration'
                ],
                concepts: [
                    { term: 'Domain Event', definition: 'An immutable record of a significant business occurrence (e.g., OrderPlaced). Named in past tense using domain language.' },
                    { term: 'ACL / Translator', definition: 'Each consumer translates the incoming event into its local domain concept. OrderPlaced becomes PaymentRequired in Payment context.' },
                    { term: 'Event Bus', definition: 'Infrastructure that routes events from producers to consumers. Can be RabbitMQ, Kafka, or any message broker.' },
                    { term: 'Ubiquitous Language', definition: 'The same real-world fact means different things in different contexts. The ACL bridges these language differences.' }
                ],
                tradeoffs: {
                    pros: [
                        'Maximum decoupling — producer doesn\'t know its consumers',
                        'New consumers can subscribe without changing the producer',
                        'Each context maintains its own model integrity through ACL',
                        'Natural fit for microservices and distributed systems'
                    ],
                    cons: [
                        'Eventual consistency requires careful handling in UIs',
                        'Event ordering and idempotency must be explicitly managed',
                        'Debugging event chains across contexts is difficult',
                        'Event schema evolution needs a versioning strategy'
                    ],
                    whenToUse: 'When a single business fact triggers reactions in multiple contexts. The go-to pattern for cross-context communication in DDD. Prefer over synchronous calls for loose coupling.'
                }
            }
        }
    };

    /* ===== Inside a context: http, console, message ===== */

    /* Components of a layer stand in five columns, so what calls what stays above or beside it */
    var PARTS = {
        controller: ['comp-ddd-controller', 'Controller', '&#x1F310;', 'Presentation entry point receiving requests into the Bounded Context'],
        console: ['comp-ddd-console', 'ConsoleCommand', '&#x2328;', 'Presentation entry point for the command line, a sibling of the Controller'],
        dto: ['comp-ddd-dto', 'DTO', '&#x1F4E6;', 'Data Transfer Object for cross-layer communication'],
        usecase: ['comp-ddd-usecase', 'UseCase', '&#x2699;', 'Application layer orchestrator for domain operations'],
        appservice: ['comp-ddd-appservice', 'AppService', '&#x1F527;', 'Coordinates use case execution without containing business logic'],
        aggregate: ['comp-ddd-aggregate', 'Aggregate', '&#x1F4E6;', 'Cluster of domain objects treated as a transactional consistency boundary'],
        entity: ['comp-ddd-entity', 'Entity', '&#x1F4CB;', 'Domain object with unique identity and lifecycle'],
        vo: ['comp-ddd-vo', 'ValueObject', '&#x1F4CE;', 'Immutable object defined by its attributes, encapsulates validation'],
        domservice: ['comp-ddd-domservice', 'DomainService', '&#x1F3AF;', 'Stateless logic spanning multiple aggregates or entities'],
        event: ['comp-ddd-event', 'DomainEvent', '&#x1F514;', 'Record of something significant that happened in the domain'],
        spec: ['comp-ddd-spec', 'Specification', '&#x1F50D;', 'Encapsulates a business rule as a reusable boolean predicate'],
        repoIface: ['comp-ddd-repo-iface', 'Repository (I)', '&#x1F4DC;', 'Domain interface defining persistence contract — implemented in Infrastructure'],
        repo: ['comp-ddd-repo', 'Repository', '&#x1F5C4;', 'Persistence abstraction for storing and retrieving aggregates'],
        eventbus: ['comp-ddd-eventbus', 'EventBus', '&#x1F4E8;', 'Infrastructure for publishing domain events across contexts'],
        payHandler: ['comp-ddd-pay-handler', 'EventHandler', '&#x1F4E5;', 'Receives and processes domain events from other Bounded Contexts'],
        payService: ['comp-ddd-pay-service', 'PaymentService', '&#x1F4B3;', 'Domain service handling payment processing logic'],
        payment: ['comp-ddd-pay-entity', 'Payment', '&#x1F4CB;', 'Payment entity within the Payment Bounded Context'],
        payEvent: ['comp-ddd-pay-event', 'PaymentCompleted', '&#x1F514;', 'Domain event of the Payment Context, named in its own language']
    };

    /* columns: { part: column } */
    function row(columns) {
        return Object.keys(columns).map(function(part) {
            return PARTS[part].concat({ style: 'grid-column:' + columns[part] });
        });
    }

    function layerName(key, fallback) {
        return ARCHV.text('arch.layer.' + key + '_short', fallback);
    }

    function renderAcl() {
        return ARCHV.renderBar('archv-acl', 'comp-ddd-acl', '&#x1F6E1;', ARCHV.text('ddd.acl.label', 'Anti-Corruption Layer'),
            'Translation layer protecting context boundaries from foreign model concepts');
    }

    function renderOrderContext(rows) {
        var connector = ARCHV.renderArrowConnector();
        return ARCHV.renderContext('ctx-order', ARCHV.text('ddd.context.order', 'Order Context'),
            (rows.acl ? renderAcl() + connector : '') +
            (rows.presentation ? ARCHV.renderLayer('layer-ddd-presentation', layerName('presentation', 'Presentation'), row(rows.presentation)) + connector : '') +
            ARCHV.renderLayer('layer-ddd-application', layerName('application', 'Application'), row(rows.application)) +
            connector +
            ARCHV.renderLayer.apply(null, ['layer-ddd-domain', layerName('domain', 'Domain')].concat(rows.domain.map(row))) +
            ARCHV.renderArrowConnector(ARCHV.text('arch.connector.implements', 'implements'), true) +
            ARCHV.renderLayer('layer-ddd-infra', layerName('infrastructure', 'Infrastructure'), row(rows.infrastructure)));
    }

    function renderPaymentContext(columns, acl) {
        return ARCHV.renderContext('ctx-payment', ARCHV.text('ddd.context.payment', 'Payment Context'),
            (acl ? renderAcl() + ARCHV.renderArrowConnector() : '') +
            ARCHV.renderLayer('layer-ddd-pay', '', row(columns)));
    }

    var CONTEXT_LEGEND = {
        sync: ['arch.legend.sync_layer', 'Sync (Layer call)'],
        async: ['arch.legend.event_domain', 'Event (Domain)']
    };

    ARCHV.defineMode('ddd', 'http', {
        requestLabel: 'DDD: request enters Order Bounded Context — isolated from Payment and Shipping',
        legend: CONTEXT_LEGEND,
        render: function() {
            return '<div class="layout-ddd">' +
                renderOrderContext({
                    presentation: { controller: 2, dto: 3 },
                    application: { usecase: 3 },
                    domain: [{ aggregate: 3 }, { repoIface: 1, entity: 2, vo: 3, spec: 4, event: 5 }],
                    infrastructure: { repo: 1, eventbus: 5 }
                }) +
                renderPaymentContext({ payHandler: 1, payService: 3, payment: 5 }, true) + '</div>';
        },
        steps: [
            { elementId: 'comp-ddd-controller', layerId: 'layer-ddd-presentation', label: 'Controller', description: 'POST /api/orders enters Order Context — context boundary isolates this domain', logType: 'REQUEST' },
            { elementId: 'comp-ddd-dto', layerId: 'layer-ddd-presentation', label: 'DTO', description: 'Map to CreateOrderCommand DTO', logType: 'LAYER' },
            { elementId: 'comp-ddd-usecase', layerId: 'layer-ddd-application', label: 'UseCase', description: 'CreateOrder use case orchestrates flow', logType: 'COMMAND' },
            { elementId: 'comp-ddd-aggregate', layerId: 'layer-ddd-domain', label: 'Aggregate', description: 'Create Order aggregate', logType: 'LAYER' },
            { elementId: 'comp-ddd-entity', layerId: 'layer-ddd-domain', label: 'Entity', description: 'Add OrderLine entities', logType: 'LAYER' },
            { elementId: 'comp-ddd-vo', layerId: 'layer-ddd-domain', label: 'ValueObject', description: 'Validate Money, Address VOs', logType: 'LAYER', arrowFromId: 'comp-ddd-aggregate' },
            { elementId: 'comp-ddd-spec', layerId: 'layer-ddd-domain', label: 'Specification', description: 'Check order spec rules', logType: 'LAYER', arrowFromId: 'comp-ddd-aggregate' },
            { elementId: 'comp-ddd-event', layerId: 'layer-ddd-domain', label: 'DomainEvent', description: 'Aggregate raises OrderCreated event internally', logType: 'EVENT', arrowFromId: 'comp-ddd-aggregate', arrowBow: -45 },
            { elementId: 'comp-ddd-repo-iface', layerId: 'layer-ddd-domain', label: 'Repository (I)', description: 'UseCase calls domain Repository interface', logType: 'LAYER', arrowFromId: 'comp-ddd-usecase' },
            { elementId: 'comp-ddd-repo', layerId: 'layer-ddd-infra', label: 'Repository', description: 'Infrastructure implements persistence', logType: 'LAYER' },
            { elementId: 'comp-ddd-eventbus', layerId: 'layer-ddd-infra', label: 'EventBus', description: 'UseCase dispatches OrderCreated after persist', logType: 'EVENT', arrowFromId: 'comp-ddd-event' },
            { elementId: 'comp-ddd-controller', layerId: 'layer-ddd-presentation', label: 'Controller', description: '201 Created — the client does not wait for the payment', logType: 'RESPONSE', arrowFromId: 'comp-ddd-usecase' },
            { elementId: 'comp-ddd-acl', label: 'ACL', description: 'Payment Context translates the event into its own language', logType: 'EVENT', arrowFromId: 'comp-ddd-eventbus' },
            { elementId: 'comp-ddd-pay-handler', layerId: 'layer-ddd-pay', label: 'EventHandler', description: 'Payment context receives event', logType: 'EVENT' },
            { elementId: 'comp-ddd-pay-service', layerId: 'layer-ddd-pay', label: 'PaymentService', description: 'Process payment', logType: 'LAYER' },
            { elementId: 'comp-ddd-pay-entity', layerId: 'layer-ddd-pay', label: 'Payment', description: 'Create Payment entity', logType: 'LAYER' }
        ]
    });

    ARCHV.defineMode('ddd', 'console', {
        requestLabel: 'DDD: CLI triggers Bounded Context use case — domain logic stays isolated',
        legend: CONTEXT_LEGEND,
        render: function() {
            return '<div class="layout-ddd">' +
                renderOrderContext({
                    presentation: { console: 1, dto: 3 },
                    application: { appservice: 3 },
                    domain: [{ repoIface: 1, domservice: 3, aggregate: 5 }, { event: 5 }],
                    infrastructure: { repo: 1, eventbus: 5 }
                }) + '</div>';
        },
        steps: [
            { elementId: 'comp-ddd-console', layerId: 'layer-ddd-presentation', label: 'ConsoleCommand', description: 'order:recalculate enters context — another entry point to the same domain model', logType: 'REQUEST' },
            { elementId: 'comp-ddd-dto', layerId: 'layer-ddd-presentation', label: 'DTO', description: 'Parse arguments', logType: 'LAYER' },
            { elementId: 'comp-ddd-appservice', layerId: 'layer-ddd-application', label: 'AppService', description: 'Coordinate operation', logType: 'LAYER' },
            { elementId: 'comp-ddd-repo-iface', layerId: 'layer-ddd-domain', label: 'Repository (I)', description: 'Load the order through the Repository interface', logType: 'LAYER' },
            { elementId: 'comp-ddd-repo', layerId: 'layer-ddd-infra', label: 'Repository', description: 'Infrastructure restores the aggregate from the database', logType: 'LAYER' },
            { elementId: 'comp-ddd-domservice', layerId: 'layer-ddd-domain', label: 'DomainService', description: 'Work out the discount: the rule needs both the order and the customer', logType: 'LAYER', arrowFromId: 'comp-ddd-appservice' },
            { elementId: 'comp-ddd-aggregate', layerId: 'layer-ddd-domain', label: 'Aggregate', description: 'Order applies the discount and recalculates its total', logType: 'LAYER' },
            { elementId: 'comp-ddd-event', layerId: 'layer-ddd-domain', label: 'DomainEvent', description: 'Aggregate raises OrderRecalculated event', logType: 'EVENT' },
            { elementId: 'comp-ddd-repo-iface', layerId: 'layer-ddd-domain', label: 'Repository (I)', description: 'AppService calls domain Repository interface', logType: 'LAYER', arrowFromId: 'comp-ddd-appservice' },
            { elementId: 'comp-ddd-repo', layerId: 'layer-ddd-infra', label: 'Repository', description: 'Infrastructure persists changes', logType: 'LAYER' },
            { elementId: 'comp-ddd-eventbus', layerId: 'layer-ddd-infra', label: 'EventBus', description: 'Dispatch domain events after persist', logType: 'EVENT', arrowFromId: 'comp-ddd-event' },
            { elementId: 'comp-ddd-console', layerId: 'layer-ddd-presentation', label: 'ConsoleCommand', description: 'Print the new total, exit code 0', logType: 'RESPONSE', arrowFromId: 'comp-ddd-appservice' }
        ]
    });

    ARCHV.defineMode('ddd', 'message', {
        requestLabel: 'DDD: event from Payment Context translated via Anti-Corruption Layer',
        legend: CONTEXT_LEGEND,
        render: function() {
            return '<div class="layout-ddd">' +
                renderPaymentContext({ payment: 2, payEvent: 4 }) +
                renderOrderContext({
                    acl: true,
                    application: { usecase: 3 },
                    domain: [{ repoIface: 1, aggregate: 5 }, { event: 5 }],
                    infrastructure: { repo: 1, eventbus: 5 }
                }) + '</div>';
        },
        steps: [
            { elementId: 'comp-ddd-pay-entity', layerId: 'layer-ddd-pay', label: 'Payment', description: 'Payment for order #42 is completed in its own context', logType: 'REQUEST' },
            { elementId: 'comp-ddd-pay-event', layerId: 'layer-ddd-pay', label: 'PaymentCompleted', description: 'Event is published for other contexts, Payment knows nothing about them', logType: 'EVENT' },
            { elementId: 'comp-ddd-acl', label: 'ACL', description: 'Translate to local language: PaymentCompleted becomes MarkOrderPaid', logType: 'EVENT' },
            { elementId: 'comp-ddd-usecase', layerId: 'layer-ddd-application', label: 'UseCase', description: 'Handle translated event', logType: 'LAYER' },
            { elementId: 'comp-ddd-repo-iface', layerId: 'layer-ddd-domain', label: 'Repository (I)', description: 'Load the order through the Repository interface', logType: 'LAYER' },
            { elementId: 'comp-ddd-repo', layerId: 'layer-ddd-infra', label: 'Repository', description: 'Infrastructure restores the aggregate from the database', logType: 'LAYER' },
            { elementId: 'comp-ddd-aggregate', layerId: 'layer-ddd-domain', label: 'Aggregate', description: 'Order checks its status and becomes paid', logType: 'LAYER', arrowFromId: 'comp-ddd-usecase' },
            { elementId: 'comp-ddd-event', layerId: 'layer-ddd-domain', label: 'DomainEvent', description: 'Aggregate raises OrderPaid event', logType: 'EVENT' },
            { elementId: 'comp-ddd-repo-iface', layerId: 'layer-ddd-domain', label: 'Repository (I)', description: 'UseCase calls domain Repository interface', logType: 'LAYER', arrowFromId: 'comp-ddd-usecase' },
            { elementId: 'comp-ddd-repo', layerId: 'layer-ddd-infra', label: 'Repository', description: 'Infrastructure persists updated state', logType: 'LAYER' },
            { elementId: 'comp-ddd-eventbus', layerId: 'layer-ddd-infra', label: 'EventBus', description: 'Publish OrderPaid', logType: 'EVENT', arrowFromId: 'comp-ddd-event' }
        ]
    });

    /* ===== Context map ===== */

    function renderMapContext(place, id, label, components) {
        return ARCHV.renderContext(id, label, ARCHV.renderComponents(components), place);
    }

    function renderRelation(kind, id, icon, label, tooltip) {
        return '<span class="archv-relation flow-kind-' + kind + '" id="' + id + '"' + ARCHV.tooltipAttr(id, tooltip) + '>' +
            icon + ' ' + label + '</span>';
    }

    ARCHV.defineMode('ddd', 'context-map', {
        requestLabel: 'Context Map: Strategic Overview',
        legend: false,
        render: function() {
            return '<div class="layout-context-map">' +
                renderMapContext('is-left', 'ctx-cm-crm', ARCHV.text('ddd.context.crm', 'CRM Context'), [
                    ['comp-cm-crm-customer', 'Customer', '&#x1F464;', 'Customer entity in CRM context'],
                    ['comp-cm-crm-segment', 'Segment', '&#x1F3AF;', 'Customer segmentation logic']
                ]) +
                renderMapContext('is-core', 'ctx-cm-order', ARCHV.text('ddd.context.order_core', 'Order Context (Core)'), [
                    ['comp-cm-order-agg', 'Order', '&#x1F4E6;', 'Order aggregate — the core domain'],
                    ['comp-cm-order-event', 'OrderPlaced', '&#x1F514;', 'Domain event signaling order creation']
                ]) +
                renderMapContext('is-right', 'ctx-cm-payment', ARCHV.text('ddd.context.payment', 'Payment Context'), [
                    ['comp-cm-pay-service', 'PaymentService', '&#x1F4B3;', 'Payment processing service'],
                    ['comp-cm-pay-acl', 'ACL', '&#x1F6E1;', 'Anti-Corruption Layer translating Order concepts']
                ]) +
                renderMapContext('is-bottom-left', 'ctx-cm-inventory', ARCHV.text('ddd.context.inventory', 'Inventory Context'), [
                    ['comp-cm-inv-stock', 'Stock', '&#x1F4E6;', 'Stock management aggregate'],
                    ['comp-cm-inv-shared', 'ProductId (SK)', '&#x1F91D;', 'Shared Kernel value object']
                ]) +
                renderMapContext('is-bottom-right', 'ctx-cm-shipping', ARCHV.text('ddd.context.shipping', 'Shipping Context'), [
                    ['comp-cm-ship-delivery', 'Delivery', '&#x1F69A;', 'Delivery aggregate in Shipping context'],
                    ['comp-cm-ship-tracking', 'Tracking', '&#x1F4CD;', 'Shipment tracking service']
                ]) +
                '</div>' +
                '<div class="archv-relations">' +
                    renderRelation('acl', 'rel-acl', '&#x1F6E1;', 'ACL: Order &#x2192; Payment', 'Payment protects itself from Order model changes via ACL') +
                    renderRelation('shared-kernel', 'rel-shared-kernel', '&#x1F91D;', 'Shared Kernel: Order &#x2194; Inventory', 'ProductId jointly owned by Order and Inventory teams') +
                    renderRelation('customer-supplier', 'rel-customer-supplier', '&#x1F4E6;', 'Customer-Supplier: Shipping &#x2192; Order', 'Order (downstream) negotiates API with Shipping (upstream)') +
                    renderRelation('conformist', 'rel-conformist', '&#x1F4CB;', 'Conformist: Order &#x2192; CRM', 'CRM conforms to Order model without any translation') +
                '</div>' +
                '<div class="archv-relations-hint">' + ARCHV.text('ddd.map.direction', 'Arrows point from upstream to downstream: whose model it is → who depends on it') + '</div>';
        },
        steps: [
            { elementId: 'ctx-cm-order', label: 'Order (Core)', description: 'Core domain — Order Context is the strategic nucleus of the system', logType: 'LAYER', badgePosition: 'top' },
            { elementId: 'ctx-cm-payment', alsoIds: ['comp-cm-pay-acl', 'rel-acl'], label: 'Payment (ACL)', description: 'Payment builds an Anti-Corruption Layer to protect itself from Order model changes. ACL translates Order concepts into Payment\'s own Ubiquitous Language', logType: 'FLOW', arrowFromId: 'ctx-cm-order', arrowKind: 'acl' },
            { elementId: 'ctx-cm-inventory', alsoIds: ['comp-cm-inv-shared', 'rel-shared-kernel'], label: 'Inventory (Shared Kernel)', description: 'Order and Inventory jointly own the ProductId value object. Both teams must coordinate and agree before changing the shared code', logType: 'FLOW', arrowFromId: 'ctx-cm-order', arrowKind: 'shared-kernel', arrowBoth: true },
            { elementId: 'ctx-cm-shipping', alsoIds: ['rel-customer-supplier'], label: 'Shipping (Supplier)', description: 'Order (downstream customer) negotiates the API contract with Shipping (upstream supplier). Shipping provides delivery capabilities on Order\'s terms', logType: 'FLOW', arrowFromId: 'ctx-cm-shipping', arrowToId: 'ctx-cm-order', arrowKind: 'customer-supplier' },
            { elementId: 'ctx-cm-crm', alsoIds: ['rel-conformist'], label: 'CRM (Conformist)', description: 'CRM conforms to Order\'s model as-is — no ACL, no translation. CRM reuses Order\'s Ubiquitous Language (OrderId, OrderStatus) directly in its Customer and Segment entities', logType: 'FLOW', arrowFromId: 'ctx-cm-order', arrowKind: 'conformist' }
        ]
    });

    /* ===== One event, many contexts: open host service, domain events ===== */

    /* aggregate, publisher: component arguments; the rest of the context is the same in both modes */
    function renderProducer(prefix, label, aggregate, publisherTooltip) {
        return ARCHV.renderContext('ctx-' + prefix + '-order', label,
            ARCHV.renderLayer('layer-' + prefix + '-app', layerName('application', 'Application'), [
                ['comp-' + prefix + '-usecase', 'PlaceOrder', '&#x2699;', 'Use case orchestrating order creation']
            ]) +
            ARCHV.renderArrowConnector() +
            ARCHV.renderLayer('layer-' + prefix + '-domain', layerName('domain', 'Domain'), [
                aggregate,
                ['comp-' + prefix + '-event', 'OrderPlaced', '&#x1F514;', 'Domain event raised when order is placed']
            ]) +
            ARCHV.renderArrowConnector(ARCHV.text('arch.connector.implements', 'implements'), true) +
            ARCHV.renderLayer('layer-' + prefix + '-infra', layerName('infrastructure', 'Infrastructure'), [
                ['comp-' + prefix + '-publisher', 'EventPublisher', '&#x1F4E8;', publisherTooltip]
            ]));
    }

    /* list of { name, label, icon, event }: the event as the consumer calls it in its own language */
    function renderConsumers(prefix, list, translator, tooltip) {
        return '<div class="archv-consumers">' + list.map(function(consumer) {
            var id = 'comp-' + prefix + '-' + consumer.name;
            return ARCHV.renderContext('ctx-' + prefix + '-' + consumer.name, consumer.label,
                ARCHV.renderComponent(id, translator, '&#x1F6E1;', tooltip) +
                '<span class="archv-local-event" id="' + id + '-local">' + consumer.icon + ' ' + consumer.event + '</span>');
        }).join('') + '</div>';
    }

    function consumer(name, icon, event) {
        var title = name.charAt(0).toUpperCase() + name.slice(1);
        return { name: name, icon: icon, event: event, label: ARCHV.text('ddd.context.' + name, title + ' Context') };
    }

    ARCHV.defineMode('ddd', 'open-host', {
        requestLabel: 'DDD: aggregate event published through Open Host Service to downstream contexts',
        legend: CONTEXT_LEGEND,
        render: function() {
            return '<div class="layout-ddd is-fan-out">' +
                renderProducer('ohs', ARCHV.text('ddd.context.order_upstream', 'Order Context (Upstream)'),
                    ['comp-ohs-aggregate', 'Order', '&#x1F4E6;', 'Order aggregate root'],
                    'Infrastructure adapter publishing events through OHS contract') +
                ARCHV.renderBar('archv-ohs', 'comp-ohs-service', '&#x1F310;',
                    ARCHV.text('ddd.ohs.label', 'Open Host Service / Published Language'),
                    'Open Host Service exposes a formal API with Published Language (OpenAPI/Protobuf schema)') +
                renderConsumers('ohs', [
                    consumer('payment', '&#x1F4B3;', 'PaymentRequired'),
                    consumer('shipping', '&#x1F69A;', 'ShipmentRequested'),
                    consumer('analytics', '&#x1F4CA;', 'SaleRecorded')
                ], 'Translator', {
                    key: 'ddd.tooltip.ohs_translator',
                    fallback: 'Knows the published contract only and turns it into the local language'
                }) + '</div>';
        },
        steps: [
            { elementId: 'comp-ohs-usecase', layerId: 'layer-ohs-app', label: 'PlaceOrder', description: 'PlaceOrder use case starts — aggregate will raise event for Open Host Service', logType: 'COMMAND' },
            { elementId: 'comp-ohs-aggregate', layerId: 'layer-ohs-domain', label: 'Order', description: 'Aggregate processes command and raises event', logType: 'LAYER' },
            { elementId: 'comp-ohs-event', layerId: 'layer-ohs-domain', label: 'OrderPlaced', description: 'Domain event raised by aggregate', logType: 'EVENT' },
            { elementId: 'comp-ohs-publisher', layerId: 'layer-ohs-infra', label: 'EventPublisher', description: 'Map the internal event to the public contract', logType: 'EVENT' },
            { elementId: 'comp-ohs-service', label: 'OHS', description: 'Open Host Service publishes one versioned message for all consumers', logType: 'EVENT' },
            { elementId: 'comp-ohs-payment', layerId: 'ctx-ohs-payment', label: 'Payment', description: 'Payment receives OrderPlaced via OHS', logType: 'ASYNC' },
            { elementId: 'comp-ohs-shipping', layerId: 'ctx-ohs-shipping', label: 'Shipping', description: 'Shipping receives OrderPlaced via OHS', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-ohs-analytics', layerId: 'ctx-ohs-analytics', label: 'Analytics', description: 'Analytics receives OrderPlaced via OHS', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-ohs-payment-local', layerId: 'ctx-ohs-payment', label: 'Payment', description: 'Translates to PaymentRequired in local language', logType: 'LAYER', arrowFromId: 'comp-ohs-payment' },
            { elementId: 'comp-ohs-shipping-local', layerId: 'ctx-ohs-shipping', label: 'Shipping', description: 'Translates to ShipmentRequested in local language', logType: 'LAYER', arrowFromId: 'comp-ohs-shipping', parallel: true },
            { elementId: 'comp-ohs-analytics-local', layerId: 'ctx-ohs-analytics', label: 'Analytics', description: 'Translates to SaleRecorded in local language', logType: 'LAYER', arrowFromId: 'comp-ohs-analytics', parallel: true }
        ]
    });

    ARCHV.defineMode('ddd', 'domain-events', {
        requestLabel: 'DDD: domain event fans out to all subscribing bounded contexts',
        legend: CONTEXT_LEGEND,
        render: function() {
            return '<div class="layout-ddd is-fan-out">' +
                renderProducer('de', ARCHV.text('ddd.context.order_producer', 'Order Context (Producer)'),
                    ['comp-de-place', 'Order.place()', '&#x1F4CB;', 'Aggregate method creates order and raises domain event'],
                    'Infrastructure adapter publishes domain event to external bus') +
                ARCHV.renderBar('archv-event-bus', 'comp-de-eventbus', '&#x1F4E8;', 'Event Bus',
                    'Event Bus distributes domain events to all subscribed contexts',
                    '<span class="archv-async-badge">OrderPlaced</span>') +
                renderConsumers('de', [
                    consumer('payment', '&#x1F4B3;', 'PaymentRequired'),
                    consumer('inventory', '&#x1F4E6;', 'StockReservationNeeded'),
                    consumer('notification', '&#x1F4E7;', 'ConfirmationEmailNeeded'),
                    consumer('analytics', '&#x1F4CA;', 'SaleRecorded')
                ], 'ACL', {
                    key: 'ddd.tooltip.consumer_acl',
                    fallback: 'ACL of the consumer: translates OrderPlaced into a concept of its own context'
                }) + '</div>';
        },
        steps: [
            { elementId: 'comp-de-usecase', layerId: 'layer-de-app', label: 'PlaceOrder', description: 'PlaceOrder use case starts — aggregate will raise OrderPlaced event', logType: 'REQUEST' },
            { elementId: 'comp-de-place', layerId: 'layer-de-domain', label: 'Order.place()', description: 'Aggregate method creates order and raises domain event', logType: 'COMMAND' },
            { elementId: 'comp-de-event', layerId: 'layer-de-domain', label: 'OrderPlaced', description: 'Domain event raised: OrderPlaced', logType: 'EVENT' },
            { elementId: 'comp-de-publisher', layerId: 'layer-de-infra', label: 'EventPublisher', description: 'Infrastructure adapter publishes event to external bus', logType: 'EVENT' },
            { elementId: 'comp-de-eventbus', label: 'EventBus', description: 'Event Bus distributes OrderPlaced to all subscribers', logType: 'ASYNC' },
            { elementId: 'comp-de-payment', layerId: 'ctx-de-payment', label: 'Payment', description: 'Payment receives OrderPlaced', logType: 'ASYNC' },
            { elementId: 'comp-de-inventory', layerId: 'ctx-de-inventory', label: 'Inventory', description: 'Inventory receives OrderPlaced', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-de-notification', layerId: 'ctx-de-notification', label: 'Notification', description: 'Notification receives OrderPlaced', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-de-analytics', layerId: 'ctx-de-analytics', label: 'Analytics', description: 'Analytics receives OrderPlaced', logType: 'ASYNC', parallel: true },
            { elementId: 'comp-de-payment-local', layerId: 'ctx-de-payment', label: 'Payment', description: 'Translates to PaymentRequired in local language', logType: 'LAYER', arrowFromId: 'comp-de-payment' },
            { elementId: 'comp-de-inventory-local', layerId: 'ctx-de-inventory', label: 'Inventory', description: 'Translates to StockReservationNeeded in local language', logType: 'LAYER', arrowFromId: 'comp-de-inventory', parallel: true },
            { elementId: 'comp-de-notification-local', layerId: 'ctx-de-notification', label: 'Notification', description: 'Translates to ConfirmationEmailNeeded in local language', logType: 'LAYER', arrowFromId: 'comp-de-notification', parallel: true },
            { elementId: 'comp-de-analytics-local', layerId: 'ctx-de-analytics', label: 'Analytics', description: 'Translates to SaleRecorded in local language', logType: 'LAYER', arrowFromId: 'comp-de-analytics', parallel: true }
        ]
    });

    /* ===== Saga ===== */

    /* contexts: [[name, English label, ...columns]], a column being a command above the event it ends with */
    function renderSaga(contexts) {
        return '<div class="layout-ddd-saga">' +
            ARCHV.renderBar('archv-saga-box', 'comp-saga-orchestrator', '&#x1F3AF;', ARCHV.text('microservices.saga.label', 'Saga Orchestrator'),
                'Saga Orchestrator coordinates the cross-context business process and manages compensating actions',
                '<span class="archv-saga-state">' + ARCHV.text('ddd.saga.state', 'State') + ': <b id="comp-saga-state">IDLE</b></span>') +
            '<div class="archv-saga-contexts">' + contexts.map(function(context) {
                return ARCHV.renderContext('ctx-saga-' + context[0], ARCHV.text('ddd.context.' + context[0], context[1]),
                    context.slice(2).map(function(column) {
                        return '<div class="archv-saga-column">' + column.map(function(args) {
                            return ARCHV.renderComponent.apply(null, args);
                        }).join('') + '</div>';
                    }).join(''));
            }).join('') + '</div>' +
            ARCHV.renderBar('archv-event-bus', 'comp-saga-eventbus', '&#x1F4E8;', 'Event Bus',
                'Event Bus carries the events of the contexts back to the Saga') + '</div>';
    }

    var CREATE_ORDER = [
        ['comp-saga-order-cmd', 'CreateOrder', '&#x2699;', 'Command to create order'],
        ['comp-saga-order-event', 'OrderCreated', '&#x1F514;', 'Event confirming order creation']
    ];
    var PROCESS_PAYMENT = ['comp-saga-pay-cmd', 'ProcessPayment', '&#x1F4B3;', 'Command to process payment'];

    /* The bus answers the saga past the contexts: edge is the spot on both bars, -0.5 (left) … 0.5 (right) */
    function backToSaga(edge, state, description, logType) {
        return {
            elementId: 'comp-saga-orchestrator', label: 'Saga', description: description, logType: logType,
            arrowFromId: 'comp-saga-eventbus', arrowFromOffset: edge, arrowToOffset: edge, arrowBow: 0,
            texts: { 'comp-saga-state': state }
        };
    }

    var SAGA_LEGEND = { sync: ['arch.legend.command', 'Command'] };

    ARCHV.defineMode('ddd', 'saga', {
        requestLabel: 'DDD Saga: orchestrator coordinates Order, Payment, Shipping as local transactions',
        legend: SAGA_LEGEND,
        render: function() {
            return renderSaga([
                ['order', 'Order Context', CREATE_ORDER],
                ['payment', 'Payment Context', [
                    PROCESS_PAYMENT,
                    ['comp-saga-pay-event', 'PaymentCompleted', '&#x1F514;', 'Event confirming payment']
                ]],
                ['shipping', 'Shipping Context', [
                    ['comp-saga-ship-cmd', 'CreateShipment', '&#x1F69A;', 'Command to create shipment'],
                    ['comp-saga-ship-event', 'ShipmentCreated', '&#x1F514;', 'Event confirming shipment creation']
                ]]
            ]);
        },
        steps: [
            { elementId: 'comp-saga-orchestrator', label: 'Saga', description: 'OrderSaga starts — orchestrator begins coordination', logType: 'REQUEST', texts: { 'comp-saga-state': 'STARTED' } },
            { elementId: 'comp-saga-order-cmd', layerId: 'ctx-saga-order', label: 'CreateOrder', description: 'Saga sends CreateOrder command', logType: 'COMMAND' },
            { elementId: 'comp-saga-order-event', layerId: 'ctx-saga-order', label: 'OrderCreated', description: 'Order context commits its transaction: OrderCreated event', logType: 'EVENT' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'Event routed through bus to Saga', logType: 'ASYNC' },
            backToSaga(-0.47, 'ORDER_CREATED', 'Saga state → ORDER_CREATED', 'ASYNC'),
            { elementId: 'comp-saga-pay-cmd', layerId: 'ctx-saga-payment', label: 'ProcessPayment', description: 'Saga sends ProcessPayment command', logType: 'COMMAND' },
            { elementId: 'comp-saga-pay-event', layerId: 'ctx-saga-payment', label: 'PaymentCompleted', description: 'Payment context confirms: PaymentCompleted event', logType: 'EVENT' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'Event routed through bus to Saga', logType: 'ASYNC' },
            backToSaga(0.44, 'PAYMENT_COMPLETED', 'Saga state → PAYMENT_COMPLETED', 'ASYNC'),
            { elementId: 'comp-saga-ship-cmd', layerId: 'ctx-saga-shipping', label: 'CreateShipment', description: 'Saga sends CreateShipment command', logType: 'COMMAND' },
            { elementId: 'comp-saga-ship-event', layerId: 'ctx-saga-shipping', label: 'ShipmentCreated', description: 'Shipping context confirms: ShipmentCreated event', logType: 'EVENT' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'Event routed through bus to Saga', logType: 'ASYNC' },
            backToSaga(0.48, 'COMPLETED', 'Saga state → COMPLETED. All steps successful.', 'ASYNC')
        ]
    });

    ARCHV.defineMode('ddd', 'saga-fail', {
        requestLabel: 'DDD Saga: failure triggers compensating transactions in reverse order',
        legend: SAGA_LEGEND,
        render: function() {
            return renderSaga([
                ['order', 'Order Context', CREATE_ORDER, [
                    ['comp-saga-cancel-cmd', 'CancelOrder', '&#x274C;', 'Compensating command to cancel order'],
                    ['comp-saga-cancel-event', 'OrderCancelled', '&#x1F514;', 'Event confirming order cancellation']
                ]],
                ['payment', 'Payment Context', [
                    PROCESS_PAYMENT,
                    ['comp-saga-pay-fail', 'PaymentFailed', '&#x1F6A8;', 'Payment rejected — insufficient funds']
                ]],
                ['shipping', 'Shipping Context', [
                    ['comp-saga-ship-never', 'CreateShipment', '&#x1F69A;', 'Command to create shipment (never reached)']
                ]]
            ]);
        },
        steps: [
            { elementId: 'comp-saga-orchestrator', label: 'Saga', description: 'OrderSaga starts — compensation will undo its steps on failure', logType: 'REQUEST', texts: { 'comp-saga-state': 'STARTED' } },
            { elementId: 'comp-saga-order-cmd', layerId: 'ctx-saga-order', label: 'CreateOrder', description: 'Saga sends CreateOrder command', logType: 'COMMAND' },
            { elementId: 'comp-saga-order-event', layerId: 'ctx-saga-order', label: 'OrderCreated', description: 'Order context commits its transaction: OrderCreated event', logType: 'EVENT' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'Event routed through bus to Saga', logType: 'ASYNC' },
            backToSaga(-0.48, 'ORDER_CREATED', 'Saga state → ORDER_CREATED', 'ASYNC'),
            { elementId: 'comp-saga-pay-cmd', layerId: 'ctx-saga-payment', label: 'ProcessPayment', description: 'Saga sends ProcessPayment command', logType: 'COMMAND' },
            { elementId: 'comp-saga-pay-fail', layerId: 'ctx-saga-payment', label: 'PaymentFailed', description: 'Payment rejected — insufficient funds!', logType: 'ERROR' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'PaymentFailed event routed to Saga', logType: 'ERROR' },
            backToSaga(0.47, 'COMPENSATING', 'Saga state → COMPENSATING. Starting backward recovery.', 'ERROR'),
            { elementId: 'comp-saga-cancel-cmd', layerId: 'ctx-saga-order', label: 'CancelOrder', description: 'Compensate: Saga sends CancelOrder command (undo Step 1)', logType: 'COMPENSATE' },
            { elementId: 'comp-saga-cancel-event', layerId: 'ctx-saga-order', label: 'OrderCancelled', description: 'Order context confirms: OrderCancelled event', logType: 'EVENT' },
            { elementId: 'comp-saga-eventbus', label: 'EventBus', description: 'OrderCancelled event routed to Saga', logType: 'ASYNC' },
            backToSaga(-0.44, 'COMPENSATED', 'Saga state → COMPENSATED. All compensations done.', 'ASYNC')
        ]
    });
})();
