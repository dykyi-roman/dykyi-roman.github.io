/* ===== Hexagonal Architecture (Ports & Adapters) ===== */

(function() {
    'use strict';

    ARCHV.hexagonal = {
        modes: [
            { id: 'http', label: 'HTTP Request', desc: 'HTTP adapter (driving) receives the request and calls the input port, which the UseCase implements. The domain applies its rules, then the UseCase calls the output port, which a driven adapter (database) implements. Ports belong to the core, adapters stay outside.' },
            { id: 'console', label: 'Console Command', desc: 'CLI adapter (driving) triggers the same input port. The core is completely agnostic to whether it was triggered by HTTP, CLI, or message.' },
            { id: 'message', label: 'Message Consumer', desc: 'Message adapter (driving) consumes from queue. The hexagonal core processes identically - only the driving adapter differs.' }
        ],

        depRules: [
            { from: 'Driving Adapter', to: 'Input Port (I)', allowed: true },
            { from: 'UseCase', to: 'Input Port (I)', allowed: true },
            { from: 'UseCase', to: 'Domain', allowed: true },
            { from: 'UseCase', to: 'Output Port (I)', allowed: true },
            { from: 'Driven Adapter', to: 'Output Port (I)', allowed: true },
            { from: 'Domain', to: 'UseCase', allowed: false },
            { from: 'UseCase', to: 'DB Adapter', allowed: false },
            { from: 'Domain', to: 'HTTP Adapter', allowed: false },
            { from: 'HTTP Adapter', to: 'DB Adapter', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'Ports are interfaces owned by the core; adapters live outside and depend on them',
                    'Application core has zero knowledge of infrastructure',
                    'Driving adapters call input ports; driven adapters implement output ports',
                    'Symmetric: left side (driving) mirrors right side (driven)'
                ],
                concepts: [
                    { term: 'Port', definition: 'An interface that defines how the application communicates with the outside world' },
                    { term: 'Adapter', definition: 'Connects a port to a specific technology: a driving adapter calls the port (HTTP, CLI), a driven one implements it (DB, queue)' },
                    { term: 'UseCase', definition: 'Application layer component that implements Input Port and orchestrates domain objects to fulfill a business scenario' },
                    { term: 'Driving', definition: 'Primary/left-side adapters that initiate interaction with the application' },
                    { term: 'Driven', definition: 'Secondary/right-side adapters that the application uses to interact with external systems' }
                ],
                tradeoffs: {
                    pros: [
                        'Technology-agnostic domain core',
                        'Easy to swap adapters (e.g., switch DB without touching domain)',
                        'Naturally testable — mock ports for unit tests',
                        'Clear separation between business logic and infrastructure'
                    ],
                    cons: [
                        'More interfaces and classes than simpler architectures',
                        'Can be overkill for CRUD-heavy applications',
                        'Mapping between port DTOs and domain objects adds boilerplate'
                    ],
                    whenToUse: 'Best for applications with complex business logic that must remain independent of delivery mechanisms and infrastructure. Ideal when you need to support multiple entry points (HTTP, CLI, queue) or plan to change infrastructure components.'
                }
            },
            console: {
                principles: [
                    'Same domain core, different driving adapter',
                    'CLI adapter transforms terminal input into port calls',
                    'Domain is completely agnostic to the trigger source'
                ],
                concepts: [
                    { term: 'CLI Adapter', definition: 'A driving adapter that converts command-line arguments into port method calls' },
                    { term: 'Symmetry', definition: 'Any driving adapter can trigger the same use case — the hexagon does not change' }
                ],
                tradeoffs: {
                    pros: [
                        'Proves the domain is truly infrastructure-agnostic',
                        'Enables batch processing and cron jobs via CLI',
                        'Same business rules enforced regardless of entry point'
                    ],
                    cons: [
                        'Each new entry point requires a new adapter implementation',
                        'Input validation logic may need duplication across adapters'
                    ],
                    whenToUse: 'When your application needs multiple entry points (web, CLI, queue consumer) that share the same business logic.'
                }
            },
            message: {
                principles: [
                    'Message consumer is just another driving adapter',
                    'Asynchronous processing with same domain guarantees',
                    'Output can publish to a queue via driven adapter'
                ],
                concepts: [
                    { term: 'Message Adapter', definition: 'A driving adapter that deserializes queue messages and calls input ports' },
                    { term: 'Queue Adapter', definition: 'A driven adapter that publishes events/messages to an external queue' }
                ],
                tradeoffs: {
                    pros: [
                        'Enables async and event-driven processing',
                        'Decouples services via message queues',
                        'Same domain logic for sync and async flows'
                    ],
                    cons: [
                        'Message serialization/deserialization adds complexity',
                        'Error handling and retries need careful design',
                        'Eventual consistency challenges'
                    ],
                    whenToUse: 'When you need asynchronous processing, event-driven communication between services, or want to decouple producers from consumers.'
                }
            }
        }
    };

    function renderSide(id, cls, label, adapters) {
        return '<div class="archv-hex-side ' + cls + '" id="' + id + '">' +
            '<div class="archv-hex-label">' + label + '</div>' +
            ARCHV.renderComponents(adapters, 'archv-components-col') + '</div>';
    }

    /* x and y are measured from the centre of the hexagon */
    function place(x, y, id, name, icon, tooltip, cls) {
        return ARCHV.renderComponent(id, name, icon, tooltip, {
            cls: cls,
            style: 'left:calc(50% + ' + x + 'px);top:calc(50% + ' + y + 'px)'
        });
    }

    function render() {
        return '<div class="layout-hexagonal">' +
            renderSide('side-driving', 'is-left', ARCHV.text('hexagonal.side.driving', 'Driving (Left)'), [
                ['comp-hex-http', 'HTTP Adapter', '&#x1F310;', 'Receives HTTP requests and translates them into port calls'],
                ['comp-hex-cli', 'CLI Adapter', '&#x1F4BB;', 'Converts CLI commands into port method invocations'],
                ['comp-hex-msg', 'Message Adapter', '&#x1F4E9;', 'Consumes messages from queue and calls input ports']
            ]) +
            '<div class="archv-hex-core" id="hex-core">' +
                '<div class="archv-hex-label">' + ARCHV.text('hexagonal.core.label', 'Application Core') + '</div>' +
                place(-166, 0, 'comp-hex-input-port', 'Input Port (I)', '&#x1F50C;', 'Interface for incoming requests. Driving adapters call it, UseCase implements it.', 'archv-port') +
                place(0, -100, 'comp-hex-usecase', 'UseCase', '&#x2699;', 'Implements the input port: orchestrates domain objects and calls output ports') +
                place(0, 10, 'comp-hex-service', 'DomainService', '&#x1F3AF;', 'Domain logic that spans several entities, knows nothing about ports and adapters') +
                place(0, 120, 'comp-hex-entity', 'Entity', '&#x1F4CB;', 'Core business object with identity and business rules') +
                place(166, 0, 'comp-hex-output-port', 'Output Port (I)', '&#x1F50C;', 'Interface for outgoing operations. Driven adapters implement this port.', 'archv-port') +
            '</div>' +
            renderSide('side-driven', 'is-right', ARCHV.text('hexagonal.side.driven', 'Driven (Right)'), [
                ['comp-hex-email', 'Email Adapter', '&#x1F4E7;', 'Implements output port for sending emails and notifications'],
                ['comp-hex-db', 'DB Adapter', '&#x1F4BE;', 'Implements output port for database persistence'],
                ['comp-hex-cache', 'Cache Adapter', '&#x26A1;', 'Implements output port for cache read/write operations'],
                ['comp-hex-queue', 'Queue Adapter', '&#x1F4E8;', 'Implements output port for publishing messages to queue']
            ]) +
            '</div>';
    }

    function define(modeId, requestLabel, steps) {
        ARCHV.defineMode('hexagonal', modeId, {
            requestLabel: requestLabel,
            legend: { sync: ['arch.legend.sync_port', 'Sync (Port call)'] },
            render: render,
            steps: steps
        });
    }

    define('http', 'Hexagonal: driving adapter translates HTTP into a call of the input port', [
        { elementId: 'comp-hex-http', layerId: 'side-driving', label: 'HTTP Adapter', description: 'PUT /api/products/42 hits HTTP adapter — translates to input port call', logType: 'REQUEST' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Call input port interface', logType: 'FLOW' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'UseCase implements the port and runs the scenario', logType: 'LAYER' },
        { elementId: 'comp-hex-service', layerId: 'hex-core', label: 'DomainService', description: 'Execute domain logic', logType: 'LAYER' },
        { elementId: 'comp-hex-entity', layerId: 'hex-core', label: 'Entity', description: 'Apply business rules', logType: 'LAYER' },
        { elementId: 'comp-hex-output-port', layerId: 'hex-core', label: 'Output Port (I)', description: 'UseCase saves the result through an output port', logType: 'FLOW', arrowFromId: 'comp-hex-usecase' },
        { elementId: 'comp-hex-db', layerId: 'side-driven', label: 'DB Adapter', description: 'Driven adapter persists data', logType: 'LAYER' },
        { elementId: 'comp-hex-cache', layerId: 'side-driven', label: 'Cache Adapter', description: 'The cache has a port of its own, adapters never call each other', logType: 'LAYER', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'Output port returns the result', logType: 'RESPONSE', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Return result through input port', logType: 'RESPONSE' },
        { elementId: 'comp-hex-http', layerId: 'side-driving', label: 'HTTP Adapter', description: 'Send HTTP response', logType: 'RESPONSE' }
    ]);

    define('console', 'Hexagonal: CLI adapter uses the same input port as HTTP', [
        { elementId: 'comp-hex-cli', layerId: 'side-driving', label: 'CLI Adapter', description: 'product:import invoked — CLI adapter converts arguments into input port call', logType: 'REQUEST' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Call input port interface', logType: 'FLOW' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'UseCase implements the port and runs the scenario', logType: 'LAYER' },
        { elementId: 'comp-hex-service', layerId: 'hex-core', label: 'DomainService', description: 'Execute domain logic', logType: 'LAYER' },
        { elementId: 'comp-hex-entity', layerId: 'hex-core', label: 'Entity', description: 'Apply business rules', logType: 'LAYER' },
        { elementId: 'comp-hex-output-port', layerId: 'hex-core', label: 'Output Port (I)', description: 'UseCase saves the result through an output port', logType: 'FLOW', arrowFromId: 'comp-hex-usecase' },
        { elementId: 'comp-hex-db', layerId: 'side-driven', label: 'DB Adapter', description: 'Driven adapter persists data', logType: 'LAYER' },
        { elementId: 'comp-hex-email', layerId: 'side-driven', label: 'Email Adapter', description: 'Send the import report through the notification port', logType: 'LAYER', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'Output port returns the result', logType: 'RESPONSE', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Return result through input port', logType: 'RESPONSE' },
        { elementId: 'comp-hex-cli', layerId: 'side-driving', label: 'CLI Adapter', description: 'Print CLI output', logType: 'RESPONSE' }
    ]);

    define('message', 'Hexagonal: message adapter calls the same input port as HTTP and CLI', [
        { elementId: 'comp-hex-msg', layerId: 'side-driving', label: 'Message Adapter', description: 'inventory.updated consumed — message adapter deserializes and calls input port', logType: 'REQUEST' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Call input port interface', logType: 'FLOW' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'UseCase implements the port and runs the scenario', logType: 'LAYER' },
        { elementId: 'comp-hex-service', layerId: 'hex-core', label: 'DomainService', description: 'Execute domain logic', logType: 'LAYER' },
        { elementId: 'comp-hex-entity', layerId: 'hex-core', label: 'Entity', description: 'Apply business rules', logType: 'LAYER' },
        { elementId: 'comp-hex-output-port', layerId: 'hex-core', label: 'Output Port (I)', description: 'UseCase saves the result through an output port', logType: 'FLOW', arrowFromId: 'comp-hex-usecase' },
        { elementId: 'comp-hex-db', layerId: 'side-driven', label: 'DB Adapter', description: 'Driven adapter persists data', logType: 'LAYER' },
        { elementId: 'comp-hex-queue', layerId: 'side-driven', label: 'Queue Adapter', description: 'Publish ProductRestocked through the event port', logType: 'EVENT', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-usecase', layerId: 'hex-core', label: 'UseCase', description: 'Output port returns the result', logType: 'RESPONSE', arrowFromId: 'comp-hex-output-port' },
        { elementId: 'comp-hex-input-port', layerId: 'hex-core', label: 'Input Port (I)', description: 'Return result through input port', logType: 'RESPONSE' },
        { elementId: 'comp-hex-msg', layerId: 'side-driving', label: 'Message Adapter', description: 'Acknowledge message', logType: 'RESPONSE' }
    ]);
})();
