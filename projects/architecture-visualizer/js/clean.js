/* ===== Clean Architecture ===== */

(function() {
    'use strict';

    /* The entry point changes from mode to mode, the trade-offs of the architecture do not */
    var TRADEOFFS = {
        pros: [
            'Highly testable — business logic is isolated from frameworks and infrastructure',
            'Framework-independent — swap frameworks without touching domain or use cases',
            'Domain-focused — entities and use cases are at the center, not infrastructure',
            'Clear dependency rules make it easy to reason about code boundaries'
        ],
        cons: [
            'More code and abstractions (boundaries, presenters, gateways) than simpler architectures',
            'Mapping overhead between layers (DTOs, ViewModels, domain objects)',
            'Can feel over-engineered for simple CRUD applications',
            'Steeper onboarding curve for developers unfamiliar with the pattern'
        ],
        whenToUse: 'Best for long-lived projects where framework independence matters, complex domains requiring thorough testing, and systems where you expect the delivery mechanism or infrastructure to change over time.'
    };

    ARCHV.clean = {
        zoneStat: ['arch.stat.rings', 'Rings'],

        modes: [
            { id: 'http', label: 'HTTP Request', desc: 'Request flows inward through concentric rings: Frameworks & Drivers → Interface Adapters → Use Cases → Entities. The call to the database and the response go outward, but only through interfaces that the Use Cases ring declares itself. Dependencies always point inward — the Dependency Rule is the overriding principle.' },
            { id: 'console', label: 'Console Command', desc: 'Console command enters through the outermost ring (Frameworks) and flows inward through adapters, InputBoundary, and use cases to entities. The same Dependency Rule applies — inner layers never reference outer layers.' },
            { id: 'message', label: 'Message Consumer', desc: 'Async message arrives at the Frameworks ring, flows through Interface Adapters and InputBoundary to Use Cases and Entities. The result returns via OutputBoundary to the Presenter, which turns it into an acknowledgment for the broker.' }
        ],

        depRules: [
            { from: 'Frameworks & Drivers', to: 'Interface Adapters', allowed: true },
            { from: 'Interface Adapters', to: 'Use Cases', allowed: true },
            { from: 'Use Cases', to: 'Entities', allowed: true },
            { from: 'Entities', to: 'Use Cases', allowed: false },
            { from: 'Use Cases', to: 'Interface Adapters', allowed: false },
            { from: 'Interface Adapters', to: 'Frameworks & Drivers', allowed: false },
            { from: 'Entities', to: 'Frameworks & Drivers', allowed: false }
        ],

        details: {
            http: {
                principles: [
                    'The Dependency Rule: source code dependencies must point only inward — inner rings never reference outer rings',
                    'Entities encapsulate enterprise-wide business rules, independent of any application or framework',
                    'Use Cases contain application-specific business rules and orchestrate data flow to and from Entities',
                    'Interface Adapters convert data between the format used by Use Cases/Entities and the format needed by external agents (DB, Web, UI)',
                    'Frameworks & Drivers are the outermost ring — they are kept as thin as possible and serve as glue code',
                    'Boundaries are crossed via interfaces (InputBoundary, OutputBoundary, Repository) declared by the inner ring: a call may go outward, a dependency never does'
                ],
                concepts: [
                    { term: 'InputBoundary', definition: 'Interface defined in the Use Cases ring. Controllers call this interface to invoke a use case, ensuring the adapter layer never leaks into business logic.' },
                    { term: 'OutputBoundary', definition: 'Interface defined in the Use Cases ring. UseCase calls this to pass results outward, so it never depends on Presenter or UI details.' },
                    { term: 'Presenter', definition: 'Interface Adapter that implements OutputBoundary. Converts use case output into a ViewModel suitable for the view layer.' },
                    { term: 'Gateway', definition: 'Interface Adapter implementing the Repository interface declared by Use Cases. Translates between domain objects and database operations.' },
                    { term: 'ViewModel', definition: 'Plain data structure created by the Presenter. Contains only display-ready data — no business logic, no framework dependencies.' }
                ],
                tradeoffs: TRADEOFFS
            },
            console: {
                principles: [
                    'The Dependency Rule: source code dependencies must point only inward — inner rings never reference outer rings',
                    'Console and HTTP share the same Use Cases and Entities — only the outer rings differ',
                    'The CLI Framework is a detail in the outermost ring, easily replaceable without touching business logic',
                    'InputBoundary ensures that the Controller (adapter) never couples to the concrete UseCase implementation',
                    'OutputBoundary allows the UseCase to return results without knowing whether output goes to a terminal, web page, or file'
                ],
                concepts: [
                    { term: 'CLI Framework', definition: 'Outermost ring component (Frameworks & Drivers). Provides argument parsing, command routing, and I/O — treated as a replaceable detail.' },
                    { term: 'Controller', definition: 'Interface Adapter that translates CLI arguments into a request DTO and calls InputBoundary. Decouples the framework from application logic.' },
                    { term: 'UseCase', definition: 'Application-specific business rule orchestrator. Receives input via InputBoundary, interacts with Entities, and returns results via OutputBoundary.' },
                    { term: 'Entity', definition: 'Enterprise-wide business object at the core. Contains critical business rules that are the least likely to change when something external changes.' }
                ],
                tradeoffs: TRADEOFFS
            },
            message: {
                principles: [
                    'The Dependency Rule: source code dependencies must point only inward — inner rings never reference outer rings',
                    'Async message processing follows the same ring structure as synchronous requests — transport is a detail',
                    'The Queue Driver is a framework detail in the outermost ring, interchangeable without modifying business logic',
                    'Boundaries (InputBoundary, OutputBoundary) ensure that messaging infrastructure never leaks into Use Cases or Entities',
                    'Entities remain pure regardless of whether they are invoked by HTTP, CLI, or message — that is the power of the Dependency Rule'
                ],
                concepts: [
                    { term: 'Queue Driver', definition: 'Outermost ring component that receives messages from a broker (RabbitMQ, Kafka, SQS). A framework detail, easily swappable.' },
                    { term: 'InputBoundary', definition: 'Interface in the Use Cases ring. The message Controller calls this to trigger use case logic, keeping the queue driver decoupled.' },
                    { term: 'OutputBoundary', definition: 'Interface in the Use Cases ring. UseCase pushes results outward through this boundary — the Presenter decides how to format the acknowledgment.' },
                    { term: 'Presenter', definition: 'Interface Adapter that formats the use case output into an acknowledgment or event payload, without the UseCase knowing the delivery mechanism.' }
                ],
                tradeoffs: TRADEOFFS
            }
        }
    };

    function renderRing(id, size, label) {
        return '<div class="archv-ring ' + size + '" id="' + id + '">' +
            '<span class="archv-ring-label">' + label + '</span></div>';
    }

    /* x and y are measured from the centre of the rings */
    function place(x, y, id, name, icon, tooltip) {
        return ARCHV.renderComponent(id, name, icon, tooltip, {
            style: 'left:calc(50% + ' + x + 'px);top:calc(50% + ' + y + 'px)'
        });
    }

    /* The request comes in on the left, the data is stored at the bottom, the answer leaves on the right */
    function render(entryIcon, entryLabel, outputIcon, outputLabel, hasViewModel) {
        return '<div class="layout-concentric">' +
            renderRing('ring-frameworks', 'ring-3', ARCHV.text('clean.ring.frameworks', 'Frameworks & Drivers')) +
            renderRing('ring-adapters', 'ring-2', ARCHV.text('clean.ring.adapters', 'Interface Adapters')) +
            renderRing('ring-usecases', 'ring-1', ARCHV.text('clean.ring.usecases', 'Use Cases')) +
            renderRing('ring-entities', 'ring-0', ARCHV.text('clean.ring.entities', 'Entities')) +
            place(-300, -155, 'comp-cl-framework', entryLabel, entryIcon, 'Outermost ring: frameworks and drivers are thin glue code, easily replaceable') +
            place(-255, -80, 'comp-cl-controller', 'Controller', '&#x1F3AE;', 'Adapter translating input into request DTOs and calling InputBoundary') +
            place(-153, 0, 'comp-cl-input-boundary', 'InputBoundary (I)', '&#x1F6E1;', 'Interface for incoming requests. Controllers call this to invoke use cases.') +
            place(-85, 86, 'comp-cl-usecase', 'UseCase', '&#x2699;', 'Application-specific business logic, implements InputBoundary') +
            place(0, 6, 'comp-cl-entity', 'Entity', '&#x1F4CB;', 'Enterprise-wide business rules at the innermost core, independent of everything') +
            place(76, 86, 'comp-cl-repository', 'Repository (I)', '&#x1F4C2;', 'Interface for data access, declared by Use Cases and implemented by Gateway') +
            place(120, 172, 'comp-cl-gateway', 'Gateway', '&#x1F6AA;', 'Adapter implementing repository interfaces for data access operations') +
            place(40, 256, 'comp-cl-db', 'Database', '&#x1F4BE;', 'External storage detail in the outermost ring, accessed only through Gateways') +
            place(153, 0, 'comp-cl-output-boundary', 'OutputBoundary (I)', '&#x1F4E4;', 'Interface for outgoing results. UseCase calls this to pass data outward.') +
            place(262, 80, 'comp-cl-presenter', 'Presenter', '&#x1F4CA;', 'Adapter implementing OutputBoundary, converts use case output to the format of the outer ring') +
            (hasViewModel ? place(262, -80, 'comp-cl-viewmodel', 'ViewModel', '&#x1F4CB;', 'Plain data structure with display-ready data, no business logic') : '') +
            place(300, -155, 'comp-cl-ui', outputLabel, outputIcon, 'Output delivery mechanism in the outermost ring, knows nothing about business rules') +
            '</div>' +
            '<div class="archv-dep-direction">&#x27A1; ' +
                ARCHV.text('clean.dep_direction', 'Dependencies point INWARD') + ' &#x2B05;</div>';
    }

    ARCHV.defineMode('clean', 'http', {
        requestLabel: 'Clean: request traverses rings inward — Frameworks → Adapters → Use Cases → Entities',
        render: function() { return render('&#x1F310;', 'HTTP Server', '&#x1F5A5;', 'Web/UI', true); },
        steps: [
            { elementId: 'comp-cl-framework', layerId: 'ring-frameworks', label: 'HTTP Server', description: 'POST /api/users arrives at outermost ring — framework is a replaceable detail', logType: 'REQUEST' },
            { elementId: 'comp-cl-controller', layerId: 'ring-adapters', label: 'Controller', description: 'Parse input, create Request DTO', logType: 'LAYER' },
            { elementId: 'comp-cl-input-boundary', layerId: 'ring-usecases', label: 'InputBoundary', description: 'Cross boundary via interface (Controller → UseCase)', logType: 'LAYER' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Execute application logic', logType: 'LAYER' },
            { elementId: 'comp-cl-entity', layerId: 'ring-entities', label: 'Entity', description: 'Apply enterprise business rules', logType: 'LAYER' },
            { elementId: 'comp-cl-repository', layerId: 'ring-usecases', label: 'Repository (I)', description: 'UseCase asks to save through an interface of its own ring', logType: 'LAYER', arrowFromId: 'comp-cl-usecase' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Gateway implements the interface: the call goes outward, the dependency points inward', logType: 'LAYER' },
            { elementId: 'comp-cl-db', layerId: 'ring-frameworks', label: 'Database', description: 'Save to database', logType: 'LAYER' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Convert the database answer to the format of Use Cases', logType: 'RESPONSE' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Receive result, call OutputBoundary', logType: 'RESPONSE' },
            { elementId: 'comp-cl-output-boundary', layerId: 'ring-usecases', label: 'OutputBoundary', description: 'Cross boundary via interface (UseCase → Presenter)', logType: 'RESPONSE' },
            { elementId: 'comp-cl-presenter', layerId: 'ring-adapters', label: 'Presenter', description: 'Format output into ViewModel', logType: 'RESPONSE' },
            { elementId: 'comp-cl-viewmodel', layerId: 'ring-adapters', label: 'ViewModel', description: 'Data structure for view rendering', logType: 'RESPONSE' },
            { elementId: 'comp-cl-ui', layerId: 'ring-frameworks', label: 'Web/UI', description: 'Render ViewModel response', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('clean', 'console', {
        requestLabel: 'Clean: CLI enters outermost ring — same Use Cases and Entities serve any delivery mechanism',
        render: function() { return render('&#x1F4BB;', 'CLI Framework', '&#x1F5A5;', 'Terminal', true); },
        steps: [
            { elementId: 'comp-cl-framework', layerId: 'ring-frameworks', label: 'CLI Framework', description: 'user:create enters CLI framework — outermost ring, interchangeable detail', logType: 'REQUEST' },
            { elementId: 'comp-cl-controller', layerId: 'ring-adapters', label: 'Controller', description: 'Parse CLI arguments, create the same Request DTO', logType: 'LAYER' },
            { elementId: 'comp-cl-input-boundary', layerId: 'ring-usecases', label: 'InputBoundary', description: 'Cross boundary via interface (Controller → UseCase)', logType: 'LAYER' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Execute the very same use case as for HTTP', logType: 'LAYER' },
            { elementId: 'comp-cl-entity', layerId: 'ring-entities', label: 'Entity', description: 'Apply enterprise business rules', logType: 'LAYER' },
            { elementId: 'comp-cl-repository', layerId: 'ring-usecases', label: 'Repository (I)', description: 'UseCase asks to save through an interface of its own ring', logType: 'LAYER', arrowFromId: 'comp-cl-usecase' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Gateway implements the interface: the call goes outward, the dependency points inward', logType: 'LAYER' },
            { elementId: 'comp-cl-db', layerId: 'ring-frameworks', label: 'Database', description: 'Save to database', logType: 'LAYER' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Convert the database answer to the format of Use Cases', logType: 'RESPONSE' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Receive result, call OutputBoundary', logType: 'RESPONSE' },
            { elementId: 'comp-cl-output-boundary', layerId: 'ring-usecases', label: 'OutputBoundary', description: 'Cross boundary via interface (UseCase → Presenter)', logType: 'RESPONSE' },
            { elementId: 'comp-cl-presenter', layerId: 'ring-adapters', label: 'Presenter', description: 'Another Presenter formats the same output for a terminal', logType: 'RESPONSE' },
            { elementId: 'comp-cl-viewmodel', layerId: 'ring-adapters', label: 'ViewModel', description: 'Data structure for CLI display', logType: 'RESPONSE' },
            { elementId: 'comp-cl-ui', layerId: 'ring-frameworks', label: 'Terminal', description: 'Print output to console', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('clean', 'message', {
        requestLabel: 'Clean: message consumed at outermost ring — queue driver is a framework detail',
        render: function() { return render('&#x1F4E9;', 'Queue Driver', '&#x2705;', 'Queue ACK', false); },
        steps: [
            { elementId: 'comp-cl-framework', layerId: 'ring-frameworks', label: 'Queue Driver', description: 'user.registered message consumed — queue driver in outermost ring', logType: 'REQUEST' },
            { elementId: 'comp-cl-controller', layerId: 'ring-adapters', label: 'Controller', description: 'Deserialize message payload', logType: 'LAYER' },
            { elementId: 'comp-cl-input-boundary', layerId: 'ring-usecases', label: 'InputBoundary', description: 'Cross boundary via interface (Controller → UseCase)', logType: 'LAYER' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Execute application logic', logType: 'LAYER' },
            { elementId: 'comp-cl-entity', layerId: 'ring-entities', label: 'Entity', description: 'Apply enterprise business rules', logType: 'LAYER' },
            { elementId: 'comp-cl-repository', layerId: 'ring-usecases', label: 'Repository (I)', description: 'UseCase asks to save through an interface of its own ring', logType: 'LAYER', arrowFromId: 'comp-cl-usecase' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Gateway implements the interface: the call goes outward, the dependency points inward', logType: 'LAYER' },
            { elementId: 'comp-cl-db', layerId: 'ring-frameworks', label: 'Database', description: 'Save to database', logType: 'LAYER' },
            { elementId: 'comp-cl-gateway', layerId: 'ring-adapters', label: 'Gateway', description: 'Convert the database answer to the format of Use Cases', logType: 'RESPONSE' },
            { elementId: 'comp-cl-usecase', layerId: 'ring-usecases', label: 'UseCase', description: 'Receive result, call OutputBoundary', logType: 'RESPONSE' },
            { elementId: 'comp-cl-output-boundary', layerId: 'ring-usecases', label: 'OutputBoundary', description: 'Cross boundary via interface (UseCase → Presenter)', logType: 'RESPONSE' },
            { elementId: 'comp-cl-presenter', layerId: 'ring-adapters', label: 'Presenter', description: 'Turn the result into an acknowledgment or a rejection', logType: 'RESPONSE' },
            { elementId: 'comp-cl-ui', layerId: 'ring-frameworks', label: 'Queue ACK', description: 'Acknowledge message to broker', logType: 'RESPONSE' }
        ]
    });
})();
