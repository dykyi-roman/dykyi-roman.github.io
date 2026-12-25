/* ===== Layered Architecture ===== */

(function() {
    'use strict';

    /* The entry point changes from mode to mode, the trade-offs of the architecture do not */
    var TRADEOFFS = {
        pros: [
            'Simple and well-understood — most developers know layered architecture',
            'Clear separation of concerns between presentation, application, domain, and infrastructure',
            'Easy to learn and onboard new team members',
            'Good tooling and framework support across languages'
        ],
        cons: [
            'Tight coupling between layers — changes often cascade through multiple layers',
            'Does not scale well for complex domains with many cross-cutting concerns',
            'Business logic can leak into controllers or repositories over time',
            'Tendency toward "big ball of mud" without discipline'
        ],
        whenToUse: 'Best for simple applications, CRUD-heavy systems, small teams, and learning projects where the overhead of more sophisticated architectures is not justified.'
    };

    ARCHV.layered = {
        zoneStat: ['ui.stat.layers', 'Layers'],

        modes: [
            { id: 'http', label: 'HTTP Request', desc: 'HTTP request enters through Controller in the Presentation layer. Controller maps it to a Request DTO and calls AppService, which builds a Command and runs the UseCase. UseCase works with domain objects, saves them through the Repository interface and dispatches domain events through the EventDispatcher interface. Both interfaces belong to the Domain and are implemented in Infrastructure.' },
            { id: 'console', label: 'Console Command', desc: 'Console command enters through a CLI handler and goes through AppService and UseCase just like an HTTP request: only the Presentation layer differs. Infrastructure handles persistence and cache. Dependencies always point towards the Domain.' },
            { id: 'message', label: 'Message Consumer', desc: 'Async message enters through a message consumer and takes the same path: AppService, UseCase, Domain. The message is acknowledged only after the change is saved, so a failed attempt is delivered again.' }
        ],

        depRules: [
            { from: 'Presentation', to: 'Application', allowed: true },
            { from: 'Application', to: 'Domain', allowed: true },
            { from: 'Infrastructure', to: 'Domain', allowed: true },
            { from: 'Infrastructure', to: 'Application', allowed: false },
            { from: 'Domain', to: 'Infrastructure', allowed: false },
            { from: 'Domain', to: 'Presentation', allowed: false },
            { from: 'Application', to: 'Presentation', allowed: false },
            { from: 'Infrastructure', to: 'Presentation', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'Dependencies point towards the Domain: Presentation → Application → Domain, and Infrastructure implements the Domain interfaces',
                    'Separation of Concerns: Presentation handles I/O, Application orchestrates, Domain owns rules, Infrastructure persists',
                    'Domain Layer is independent: no references to frameworks, databases, or transport',
                    'Dependency Inversion: Domain defines interfaces (Repository, EventDispatcher), Infrastructure implements them',
                    'The outer layers, Presentation and Infrastructure, can be replaced without touching the Domain'
                ],
                concepts: [
                    { term: 'Controller', definition: 'Entry point in the Presentation layer. Receives HTTP request, maps input to DTO, delegates to AppService, returns Response.' },
                    { term: 'UseCase', definition: 'Application layer orchestrator of one operation. Receives a Command, coordinates domain objects and persistence.' },
                    { term: 'Command', definition: 'Immutable data object representing an intent to change state. Created by AppService from the incoming DTO.' },
                    { term: 'DomainEvent', definition: 'Record of something that happened in the domain. Dispatched after persistence through the EventDispatcher interface.' },
                    { term: 'Repository (I)', definition: 'Interface defined in Domain layer. Abstracts persistence so domain logic never depends on storage details.' }
                ],
                tradeoffs: TRADEOFFS
            },
            console: {
                principles: [
                    'Dependencies point towards the Domain: Presentation → Application → Domain, and Infrastructure implements the Domain interfaces',
                    'Separation of Concerns: Presentation handles I/O, Application orchestrates, Domain owns rules, Infrastructure persists',
                    'Domain Layer is independent: no references to frameworks, databases, or transport',
                    'Console and HTTP share the same Application and Domain layers — only Presentation differs',
                    'Value Objects enforce business constraints at the domain boundary, not in the UI layer'
                ],
                concepts: [
                    { term: 'ConsoleCommand', definition: 'Presentation layer entry point for CLI. Parses arguments, builds DTO, delegates to AppService.' },
                    { term: 'AppService', definition: 'Application layer service that orchestrates UseCase execution and cross-cutting concerns.' },
                    { term: 'ValueObject', definition: 'Immutable domain object defined by its attributes. Encapsulates validation and equality logic.' },
                    { term: 'CacheAdapter', definition: 'Infrastructure component that implements caching. Domain and Application layers never reference it directly.' }
                ],
                tradeoffs: TRADEOFFS
            },
            message: {
                principles: [
                    'Dependencies point towards the Domain: Presentation → Application → Domain, and Infrastructure implements the Domain interfaces',
                    'Separation of Concerns: Presentation handles I/O, Application orchestrates, Domain owns rules, Infrastructure persists',
                    'Domain Layer is independent: no references to frameworks, databases, or transport',
                    'Asynchronous entry points follow the same layered flow as synchronous ones',
                    'Domain events are dispatched through an interface defined in the Domain layer, resolved in Infrastructure'
                ],
                concepts: [
                    { term: 'MessageConsumer', definition: 'Presentation layer handler for async messages. Deserializes payload into a DTO and delegates to AppService.' },
                    { term: 'DomainService', definition: 'Stateless service in the Domain layer that coordinates logic spanning multiple Entities or Value Objects.' },
                    { term: 'EventDispatcher (I)', definition: 'Interface in the Domain layer for publishing domain events. Infrastructure provides the concrete implementation.' },
                    { term: 'EventDispatcher', definition: 'Infrastructure implementation that delivers domain events to subscribers (queue, bus, or in-process handlers).' }
                ],
                tradeoffs: TRADEOFFS
            }
        }
    };

    function render(entryIcon, entryLabel, answers) {
        var presentation = [
            ['comp-entry', entryLabel, entryIcon, 'Entry point that receives requests, maps input to DTO, and delegates to AppService'],
            ['comp-request-dto', 'Request DTO', '&#x1F4E6;', 'Typed data object mapping raw input into structured request data']
        ];
        if (answers) {
            presentation.push(['comp-response-dto', 'Response DTO', '&#x1F4E4;', 'Structured output data formatted for the client response']);
        }
        return '<div class="layout-vertical">' +
            ARCHV.renderLayer('layer-presentation', ARCHV.text('arch.layer.presentation', 'Presentation Layer'), presentation) +
            ARCHV.renderArrowConnector(ARCHV.text('arch.arrow.depends_on', 'depends on')) +
            ARCHV.renderLayer('layer-application', ARCHV.text('arch.layer.application', 'Application Layer'), [
                ['comp-app-service', 'AppService', '&#x1F527;', 'Application service that orchestrates use case execution and cross-cutting concerns'],
                ['comp-command', 'Command', '&#x1F4DD;', 'Immutable data object representing an intent to change state'],
                ['comp-usecase', 'UseCase', '&#x2699;', 'Application orchestrator that coordinates domain services and persistence']
            ]) +
            ARCHV.renderArrowConnector(ARCHV.text('arch.arrow.depends_on', 'depends on')) +
            ARCHV.renderLayer('layer-domain', ARCHV.text('arch.layer.domain', 'Domain Layer'), [
                ['comp-domain-service', 'DomainService', '&#x1F3AF;', 'Stateless domain service coordinating logic across multiple entities'],
                ['comp-value-object', 'ValueObject', '&#x1F4CE;', 'Immutable object defined by attributes, encapsulates validation and equality'],
                ['comp-entity', 'Entity', '&#x1F4CB;', 'Core business object with unique identity and business rules'],
                ['comp-domain-event', 'DomainEvent', '&#x1F514;', 'Record of something significant that happened in the domain']
            ], [
                ['comp-repo-interface', 'Repository (I)', '&#x1F4C2;', 'Interface abstracting persistence, defined in Domain layer'],
                ['comp-event-dispatcher-interface', 'EventDispatcher (I)', '&#x1F4E1;', 'Interface for publishing domain events, defined in Domain layer']
            ]) +
            ARCHV.renderArrowConnector(ARCHV.text('arch.arrow.implements', 'implements'), true) +
            ARCHV.renderLayer('layer-infrastructure', ARCHV.text('arch.layer.infrastructure', 'Infrastructure Layer'), [
                ['comp-db-adapter', 'DatabaseAdapter', '&#x1F4BE;', 'Translates domain operations into database queries'],
                ['comp-repo-impl', 'RepositoryImpl', '&#x1F5C4;', 'Concrete persistence implementation of the Repository interface'],
                ['comp-cache-adapter', 'CacheAdapter', '&#x26A1;', 'Infrastructure cache implementation for read optimization'],
                ['comp-event-dispatcher', 'EventDispatcher', '&#x1F4E1;', 'Infrastructure implementation delivering domain events to subscribers']
            ]) +
            '</div>';
    }

    ARCHV.defineMode('layered', 'http', {
        requestLabel: 'Layered: request flows top-down through Presentation → Application → Domain → Infrastructure',
        render: function() { return render('&#x1F310;', 'Controller', true); },
        steps: [
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'Controller', description: 'POST /api/orders hits Controller — entry point of the topmost Presentation layer', logType: 'REQUEST' },
            { elementId: 'comp-request-dto', layerId: 'layer-presentation', label: 'Request DTO', description: 'Map input to typed DTO', logType: 'LAYER' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Check access and prepare the operation', logType: 'LAYER' },
            { elementId: 'comp-command', layerId: 'layer-application', label: 'Command', description: 'CreateOrderCommand created from DTO', logType: 'COMMAND' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Execute the command', logType: 'LAYER' },
            { elementId: 'comp-domain-service', layerId: 'layer-domain', label: 'DomainService', description: 'Coordinate domain logic', logType: 'LAYER' },
            { elementId: 'comp-entity', layerId: 'layer-domain', label: 'Entity', description: 'Apply business rules', logType: 'LAYER' },
            { elementId: 'comp-domain-event', layerId: 'layer-domain', label: 'DomainEvent', description: 'Entity records OrderCreated, nothing is sent until the data is saved', logType: 'LAYER' },
            { elementId: 'comp-repo-interface', layerId: 'layer-domain', label: 'Repository (I)', description: 'UseCase saves the Entity through the domain interface', logType: 'LAYER', arrowFromId: 'comp-usecase' },
            { elementId: 'comp-repo-impl', layerId: 'layer-infrastructure', label: 'RepositoryImpl', description: 'Persist via implementation', logType: 'LAYER' },
            { elementId: 'comp-db-adapter', layerId: 'layer-infrastructure', label: 'DatabaseAdapter', description: 'Execute SQL query', logType: 'LAYER' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Entity is saved, control returns to UseCase', logType: 'RESPONSE', arrowFromId: 'comp-repo-impl' },
            { elementId: 'comp-event-dispatcher-interface', layerId: 'layer-domain', label: 'EventDispatcher (I)', description: 'Dispatch events via domain interface', logType: 'LAYER' },
            { elementId: 'comp-event-dispatcher', layerId: 'layer-infrastructure', label: 'EventDispatcher', description: 'Infrastructure delivers domain events to subscribers', logType: 'EVENT' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Return operation result', logType: 'RESPONSE', arrowFromId: 'comp-usecase' },
            { elementId: 'comp-response-dto', layerId: 'layer-presentation', label: 'Response DTO', description: 'Map result to response', logType: 'RESPONSE' },
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'Controller', description: 'Controller answers 201 Created', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('layered', 'console', {
        requestLabel: 'Layered: CLI command follows the same top-down layer flow as HTTP',
        render: function() { return render('&#x1F4BB;', 'ConsoleCommand', true); },
        steps: [
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'ConsoleCommand', description: 'app:sync-users invoked — CLI handler parses arguments in Presentation layer', logType: 'REQUEST' },
            { elementId: 'comp-request-dto', layerId: 'layer-presentation', label: 'Request DTO', description: 'Parse CLI arguments to DTO', logType: 'LAYER' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Orchestrate use case execution', logType: 'LAYER' },
            { elementId: 'comp-command', layerId: 'layer-application', label: 'Command', description: 'SyncUsersCommand created from DTO', logType: 'COMMAND' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Execute business operation', logType: 'LAYER' },
            { elementId: 'comp-value-object', layerId: 'layer-domain', label: 'ValueObject', description: 'Email cannot be created from an invalid string', logType: 'LAYER' },
            { elementId: 'comp-entity', layerId: 'layer-domain', label: 'Entity', description: 'Entity takes the valid value and applies business rules', logType: 'LAYER' },
            { elementId: 'comp-repo-interface', layerId: 'layer-domain', label: 'Repository (I)', description: 'UseCase saves the Entity through the domain interface', logType: 'LAYER', arrowFromId: 'comp-usecase' },
            { elementId: 'comp-repo-impl', layerId: 'layer-infrastructure', label: 'RepositoryImpl', description: 'Persist via implementation', logType: 'LAYER' },
            { elementId: 'comp-db-adapter', layerId: 'layer-infrastructure', label: 'DatabaseAdapter', description: 'Execute SQL query', logType: 'LAYER' },
            { elementId: 'comp-cache-adapter', layerId: 'layer-infrastructure', label: 'CacheAdapter', description: 'Drop the stale cache entry', logType: 'LAYER', arrowFromId: 'comp-repo-impl' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Entity is saved, control returns to UseCase', logType: 'RESPONSE', arrowFromId: 'comp-repo-impl' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Return operation result', logType: 'RESPONSE' },
            { elementId: 'comp-response-dto', layerId: 'layer-presentation', label: 'Response DTO', description: 'Format output for console', logType: 'RESPONSE' },
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'ConsoleCommand', description: 'Print the output and exit with code 0', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('layered', 'message', {
        requestLabel: 'Layered: async message follows the same top-down layer flow as HTTP and CLI',
        render: function() { return render('&#x1F4E9;', 'MessageConsumer', false); },
        steps: [
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'MessageConsumer', description: 'order.created message dequeued — async entry into Presentation layer', logType: 'REQUEST' },
            { elementId: 'comp-request-dto', layerId: 'layer-presentation', label: 'Request DTO', description: 'Deserialize message payload', logType: 'LAYER' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Skip the message if it has been handled already', logType: 'LAYER' },
            { elementId: 'comp-command', layerId: 'layer-application', label: 'Command', description: 'ReserveStockCommand created from DTO', logType: 'COMMAND' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Execute the command', logType: 'LAYER' },
            { elementId: 'comp-domain-service', layerId: 'layer-domain', label: 'DomainService', description: 'Coordinate domain logic', logType: 'LAYER' },
            { elementId: 'comp-entity', layerId: 'layer-domain', label: 'Entity', description: 'Apply business rules', logType: 'LAYER' },
            { elementId: 'comp-domain-event', layerId: 'layer-domain', label: 'DomainEvent', description: 'Entity records StockReserved, nothing is sent until the data is saved', logType: 'LAYER' },
            { elementId: 'comp-repo-interface', layerId: 'layer-domain', label: 'Repository (I)', description: 'UseCase saves the Entity through the domain interface', logType: 'LAYER', arrowFromId: 'comp-usecase' },
            { elementId: 'comp-repo-impl', layerId: 'layer-infrastructure', label: 'RepositoryImpl', description: 'Persist via implementation', logType: 'LAYER' },
            { elementId: 'comp-db-adapter', layerId: 'layer-infrastructure', label: 'DatabaseAdapter', description: 'Execute SQL query', logType: 'LAYER' },
            { elementId: 'comp-usecase', layerId: 'layer-application', label: 'UseCase', description: 'Entity is saved, control returns to UseCase', logType: 'RESPONSE', arrowFromId: 'comp-repo-impl' },
            { elementId: 'comp-event-dispatcher-interface', layerId: 'layer-domain', label: 'EventDispatcher (I)', description: 'Dispatch events via domain interface', logType: 'LAYER' },
            { elementId: 'comp-event-dispatcher', layerId: 'layer-infrastructure', label: 'EventDispatcher', description: 'Infrastructure delivers domain events to subscribers', logType: 'EVENT' },
            { elementId: 'comp-app-service', layerId: 'layer-application', label: 'AppService', description: 'Return operation result', logType: 'RESPONSE', arrowFromId: 'comp-usecase' },
            { elementId: 'comp-entry', layerId: 'layer-presentation', label: 'MessageConsumer', description: 'Acknowledge the message, there is nobody to answer', logType: 'RESPONSE' }
        ]
    });
})();
