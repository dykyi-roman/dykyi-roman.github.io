/* ===== MVC / MVP / MVVM ===== */

(function() {
    'use strict';

    ARCHV.mvc = {
        modes: [
            { id: 'mvc', label: 'MVC', desc: 'Model-View-Controller: Controller receives user input, updates the Model, and the View observes Model changes. The Controller does NOT update the View directly - the View pulls data from the Model.' },
            { id: 'mvp', label: 'MVP', desc: 'Model-View-Presenter: The Presenter acts as a mediator. View delegates all user input to the Presenter. Presenter updates the Model and explicitly updates the View. View is passive (no logic).' },
            { id: 'mvvm', label: 'MVVM', desc: 'Model-View-ViewModel: ViewModel exposes data and commands via data binding. View binds to ViewModel properties. When ViewModel changes, View updates automatically. Two-way binding keeps them in sync.' }
        ],

        /* The three patterns differ exactly in who may know whom */
        depRules: {
            mvc: [
                { from: 'Controller', to: 'Model', allowed: true },
                { from: 'View', to: 'Model (observes, reads)', allowed: true },
                { from: 'Controller', to: 'View content (direct update)', allowed: false },
                { from: 'Model', to: 'Controller', allowed: false },
                { from: 'Model', to: 'View (concrete class)', allowed: false }
            ],
            mvp: [
                { from: 'View', to: 'Presenter (delegates input)', allowed: true },
                { from: 'Presenter', to: 'IView (I)', allowed: true },
                { from: 'Presenter', to: 'Model', allowed: true },
                { from: 'View', to: 'Model', allowed: false },
                { from: 'Presenter', to: 'View (concrete class)', allowed: false },
                { from: 'Model', to: 'Presenter', allowed: false }
            ],
            mvvm: [
                { from: 'View', to: 'ViewModel (binding)', allowed: true },
                { from: 'ViewModel', to: 'Model', allowed: true },
                { from: 'View', to: 'Model', allowed: false },
                { from: 'ViewModel', to: 'View', allowed: false },
                { from: 'Model', to: 'ViewModel', allowed: false }
            ]
        },

        details: {
            mvc: {
                principles: [
                    'Separation of Concerns: each component has a single responsibility',
                    'Observer Pattern: View subscribes to Model changes, not pushed by Controller',
                    'Controller never updates View directly — only selects View and updates Model',
                    'Model is completely independent of UI (no references to View or Controller)',
                    'Multiple Views can observe the same Model simultaneously'
                ],
                concepts: [
                    { term: 'Model', definition: 'Encapsulates application data and business rules. Notifies observers when state changes.' },
                    { term: 'View', definition: 'Renders Model data to the user. Observes Model for changes. Forwards user input to Controller.' },
                    { term: 'Controller', definition: 'Interprets user input, invokes Model methods, selects appropriate View.' },
                    { term: 'Observer', definition: 'Design pattern where Model maintains a list of dependents (Views) and notifies them of state changes.' }
                ],
                tradeoffs: {
                    pros: [
                        'Simple and intuitive — easy to understand and implement',
                        'Widely supported by web frameworks (Rails, Django, Spring MVC, Laravel)',
                        'Good fit for UI-driven applications with clear data-display separation',
                        'Extensive ecosystem of tools, tutorials, and community support'
                    ],
                    cons: [
                        'Fat controllers — business logic tends to accumulate in controllers',
                        'Model ambiguity — "Model" can mean domain object, DTO, or database row',
                        'Does not scale well for complex domains with many interrelated rules',
                        'View-Model coupling through observer pattern can create hidden dependencies'
                    ],
                    whenToUse: 'Best for web applications with small-to-medium complexity, framework-driven development, and teams that need a well-known, low-friction architecture pattern.'
                }
            },
            mvp: {
                principles: [
                    'Passive View: View contains zero presentation logic, only UI rendering',
                    'Presenter is the sole mediator between View and Model',
                    'View communicates with Presenter through a well-defined interface (IView)',
                    'Presenter explicitly updates View — no observer pattern, no data binding',
                    'High testability: Presenter can be unit-tested with a mock View interface'
                ],
                concepts: [
                    { term: 'Passive View', definition: 'View pattern where the View has no logic and delegates all decisions to the Presenter.' },
                    { term: 'Presenter', definition: 'Contains all presentation logic. Reads Model, formats data, and explicitly pushes updates to View.' },
                    { term: 'IView Interface', definition: 'Contract that View implements, allowing Presenter to update UI without knowing the concrete View.' },
                    { term: 'Supervising Controller', definition: 'MVP variant where View handles simple data binding, and Presenter handles complex logic only.' }
                ],
                tradeoffs: {
                    pros: [
                        'Highly testable — Presenter can be unit-tested with a mock View interface',
                        'Passive View eliminates UI logic bugs',
                        'Clear separation of presentation logic from display',
                        'Well-suited for desktop and mobile applications'
                    ],
                    cons: [
                        'More boilerplate — every View needs an interface and a Presenter',
                        'Presenter can become bloated with too much presentation logic',
                        'One-to-one View-Presenter mapping can be rigid',
                        'Less framework support compared to MVC'
                    ],
                    whenToUse: 'Best for applications requiring high testability of presentation logic, desktop/mobile apps with complex UI interactions, and teams that want explicit control over View updates.'
                }
            },
            mvvm: {
                principles: [
                    'Two-way Data Binding: View and ViewModel stay in sync automatically',
                    'ViewModel has no direct reference to View — communicates through bindings only',
                    'Command Pattern: user actions are bound to ViewModel commands, not event handlers',
                    'ViewModel transforms Model data into View-friendly format (presentation logic)',
                    'Declarative UI: View declares bindings in markup, not imperative code'
                ],
                concepts: [
                    { term: 'Data Binding', definition: 'Mechanism that connects View properties to ViewModel properties, syncing changes in both directions.' },
                    { term: 'ViewModel', definition: 'Abstraction of the View that exposes observable properties and commands. Acts as data context.' },
                    { term: 'Observable', definition: 'Property that notifies subscribers (bindings) when its value changes, triggering UI updates.' },
                    { term: 'Command', definition: 'Object that encapsulates an action and its "can execute" logic, bound to UI elements like buttons.' }
                ],
                tradeoffs: {
                    pros: [
                        'Declarative UI with automatic synchronization via data binding',
                        'ViewModel is highly testable without any UI framework dependency',
                        'Reduces boilerplate compared to MVP — no explicit View update calls',
                        'Excellent framework support (WPF, SwiftUI, Vue.js, Angular)'
                    ],
                    cons: [
                        'Data binding can be hard to debug when things go wrong',
                        'Memory leaks from forgotten subscriptions to observables',
                        'Overhead of observable wrappers for every property',
                        'Two-way binding can create unexpected cascading updates'
                    ],
                    whenToUse: 'Best for rich client applications with reactive UIs, frameworks that support data binding natively, and scenarios where UI state management is a primary concern.'
                }
            }
        }
    };

    /* boxes: [{ id, key, label, descKey, desc, parts: [component args] }, ...] */
    function renderTriad(boxes) {
        return '<div class="layout-triad">' + boxes.map(function(box) {
            return '<div class="archv-triad-box" id="' + box.id + '">' +
                '<div class="archv-triad-label">' + ARCHV.text('mvc.triad.' + box.key, box.label) + '</div>' +
                '<div class="archv-triad-desc">' + ARCHV.text('mvc.triad.' + box.descKey, box.desc) + '</div>' +
                ARCHV.renderComponents(box.parts, 'archv-components-col') +
                '</div>';
        }).join('') + '</div>';
    }

    ARCHV.defineMode('mvc', 'mvc', {
        requestLabel: 'MVC: Controller updates Model, View observes Model (never updated by Controller directly)',
        legend: { sync: ['arch.legend.sync_request', 'Sync (Request)'] },
        render: function() {
            return renderTriad([
                {
                    id: 'comp-mvc-controller', key: 'controller', label: 'Controller', descKey: 'controller.desc',
                    desc: 'Handles user input. Updates Model. Selects View. Does NOT directly update View content.',
                    parts: [
                        ['comp-mvc-router', 'Router', '&#x1F6E4;', 'Routes incoming requests to the appropriate Controller action'],
                        ['comp-mvc-handler', 'InputHandler', '&#x1F3AE;', 'Interprets user input and invokes corresponding Model methods']
                    ]
                },
                {
                    id: 'comp-mvc-model', key: 'model', label: 'Model', descKey: 'model.desc.mvc',
                    desc: 'Business logic and data. Notifies observers (View) when state changes. Independent of UI.',
                    parts: [
                        ['comp-mvc-logic', 'Logic', '&#x2699;', 'Business rules and validation logic, independent of UI'],
                        ['comp-mvc-data', 'Data', '&#x1F4CB;', 'Application state and data storage, notifies observers on change']
                    ]
                },
                {
                    id: 'comp-mvc-view', key: 'view', label: 'View', descKey: 'view.desc.mvc',
                    desc: 'Displays data to user. Observes Model for changes. Sends user actions to Controller.',
                    parts: [
                        ['comp-mvc-render', 'Renderer', '&#x1F3A8;', 'Observes Model changes and triggers re-rendering of the UI'],
                        ['comp-mvc-template', 'Template', '&#x1F5A5;', 'HTML template that displays Model data to the user']
                    ]
                }
            ]);
        },
        steps: [
            { elementId: 'comp-mvc-router', layerId: 'comp-mvc-controller', label: 'Router', description: 'POST /users/42 is routed to UserController', logType: 'REQUEST' },
            { elementId: 'comp-mvc-handler', layerId: 'comp-mvc-controller', label: 'InputHandler', description: 'Controller reads the input and picks the Model method to call', logType: 'FLOW' },
            { elementId: 'comp-mvc-logic', layerId: 'comp-mvc-model', label: 'Model Logic', description: 'Execute business logic', logType: 'LAYER' },
            { elementId: 'comp-mvc-data', layerId: 'comp-mvc-model', label: 'Model Data', description: 'Update state', logType: 'LAYER' },
            { elementId: 'comp-mvc-render', layerId: 'comp-mvc-view', label: 'Renderer', description: 'Model notifies its observers, the View learns that the state has changed', logType: 'RESPONSE' },
            { elementId: 'comp-mvc-data', layerId: 'comp-mvc-model', label: 'Model Data', description: 'View pulls the fresh state from the Model by itself', logType: 'FLOW' },
            { elementId: 'comp-mvc-template', layerId: 'comp-mvc-view', label: 'Template', description: 'Render HTML with new data', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('mvc', 'mvp', {
        requestLabel: 'MVP: passive View delegates all actions to Presenter, Presenter answers through the IView interface',
        legend: { sync: ['arch.legend.sync_delegate', 'Sync (Delegate)'] },
        render: function() {
            return renderTriad([
                {
                    id: 'comp-mvp-view', key: 'view', label: 'View', descKey: 'view.desc.mvp',
                    desc: 'Passive view. Delegates ALL input to Presenter. Has no logic. Implements a View interface.',
                    parts: [
                        ['comp-mvp-ui', 'UI Components', '&#x1F5A5;', 'Passive UI elements with zero logic, only renders what Presenter says'],
                        ['comp-mvp-iface', 'IView', '&#x1F4DC;', 'Interface contract allowing Presenter to update View without knowing its type']
                    ]
                },
                {
                    id: 'comp-mvp-presenter', key: 'presenter', label: 'Presenter', descKey: 'presenter.desc',
                    desc: 'Mediator between View and Model. Contains presentation logic. Explicitly updates View through interface.',
                    parts: [
                        ['comp-mvp-preslogic', 'PresenterLogic', '&#x1F527;', 'Contains all presentation logic: reads Model, formats, pushes to View'],
                        ['comp-mvp-format', 'Formatter', '&#x1F4CA;', 'Transforms raw Model data into display-friendly format']
                    ]
                },
                {
                    id: 'comp-mvp-model', key: 'model', label: 'Model', descKey: 'model.desc.mvp',
                    desc: 'Business data and rules. Presenter reads/writes Model. Model has no knowledge of Presenter or View.',
                    parts: [
                        ['comp-mvp-logic', 'Logic', '&#x2699;', 'Business rules and validation, accessed only through Presenter'],
                        ['comp-mvp-data', 'Data', '&#x1F4CB;', 'Business data storage, no knowledge of Presenter or View']
                    ]
                }
            ]);
        },
        steps: [
            { elementId: 'comp-mvp-ui', layerId: 'comp-mvp-view', label: 'View UI', description: 'User clicks \'Save\' — passive View makes no decision itself', logType: 'REQUEST' },
            { elementId: 'comp-mvp-preslogic', layerId: 'comp-mvp-presenter', label: 'Presenter', description: 'View delegates the action to Presenter', logType: 'FLOW' },
            { elementId: 'comp-mvp-logic', layerId: 'comp-mvp-model', label: 'Model Logic', description: 'Presenter calls Model: execute business rules', logType: 'LAYER' },
            { elementId: 'comp-mvp-data', layerId: 'comp-mvp-model', label: 'Model Data', description: 'Model reads/writes data', logType: 'LAYER' },
            { elementId: 'comp-mvp-preslogic', layerId: 'comp-mvp-presenter', label: 'Presenter', description: 'Model returns the result to Presenter', logType: 'RESPONSE' },
            { elementId: 'comp-mvp-format', layerId: 'comp-mvp-presenter', label: 'Formatter', description: 'Presenter delegates formatting', logType: 'FLOW' },
            { elementId: 'comp-mvp-preslogic', layerId: 'comp-mvp-presenter', label: 'Presenter', description: 'Presenter receives formatted data', logType: 'RESPONSE' },
            { elementId: 'comp-mvp-iface', layerId: 'comp-mvp-view', label: 'IView', description: 'Presenter updates View via interface', logType: 'RESPONSE' },
            { elementId: 'comp-mvp-ui', layerId: 'comp-mvp-view', label: 'View UI', description: 'Passive view renders update', logType: 'RESPONSE' }
        ]
    });

    ARCHV.defineMode('mvc', 'mvvm', {
        requestLabel: 'MVVM: two-way data binding syncs View and ViewModel automatically',
        legend: { sync: ['arch.legend.sync_binding', 'Sync (Binding)'] },
        render: function() {
            return renderTriad([
                {
                    id: 'comp-mvvm-view', key: 'view', label: 'View', descKey: 'view.desc.mvvm',
                    desc: 'Binds to ViewModel properties. Two-way data binding keeps UI in sync. Minimal code-behind.',
                    parts: [
                        ['comp-mvvm-ui', 'UI Layer', '&#x1F5A5;', 'Declarative UI that binds to ViewModel properties, minimal code-behind'],
                        ['comp-mvvm-binding', 'DataBinding', '&#x1F517;', 'Two-way binding mechanism keeping View and ViewModel in sync']
                    ]
                },
                {
                    id: 'comp-mvvm-viewmodel', key: 'viewmodel', label: 'ViewModel', descKey: 'viewmodel.desc',
                    desc: 'Exposes observable properties and commands. View binds to these. Transforms Model data for display.',
                    parts: [
                        ['comp-mvvm-observable', 'Observable', '&#x1F440;', 'Properties that notify subscribers when values change, triggering UI updates'],
                        ['comp-mvvm-commands', 'Commands', '&#x1F4DD;', 'Encapsulate user actions with execute and can-execute logic']
                    ]
                },
                {
                    id: 'comp-mvvm-model', key: 'model', label: 'Model', descKey: 'model.desc.mvvm',
                    desc: 'Pure data and business logic. ViewModel reads/writes Model. No knowledge of View or ViewModel.',
                    parts: [
                        ['comp-mvvm-data', 'Data', '&#x1F4CB;', 'Pure data layer, no knowledge of View or ViewModel'],
                        ['comp-mvvm-logic', 'Logic', '&#x2699;', 'Business rules and validation, accessed by ViewModel']
                    ]
                }
            ]);
        },
        steps: [
            { elementId: 'comp-mvvm-ui', layerId: 'comp-mvvm-view', label: 'View UI', description: 'User edits the name field', logType: 'REQUEST' },
            { elementId: 'comp-mvvm-binding', layerId: 'comp-mvvm-view', label: 'DataBinding', description: 'Two-way binding triggers', logType: 'FLOW' },
            { elementId: 'comp-mvvm-observable', layerId: 'comp-mvvm-viewmodel', label: 'Observable', description: 'ViewModel property updated', logType: 'FLOW' },
            { elementId: 'comp-mvvm-commands', layerId: 'comp-mvvm-viewmodel', label: 'Command', description: 'User clicks \'Save\' — the button is bound to SaveCommand', logType: 'COMMAND', arrowFromId: 'comp-mvvm-binding' },
            { elementId: 'comp-mvvm-logic', layerId: 'comp-mvvm-model', label: 'Model Logic', description: 'Validate and process', logType: 'LAYER' },
            { elementId: 'comp-mvvm-data', layerId: 'comp-mvvm-model', label: 'Model Data', description: 'Persist data', logType: 'LAYER' },
            { elementId: 'comp-mvvm-observable', layerId: 'comp-mvvm-viewmodel', label: 'Observable', description: 'ViewModel takes the saved values and raises PropertyChanged', logType: 'RESPONSE' },
            { elementId: 'comp-mvvm-binding', layerId: 'comp-mvvm-view', label: 'DataBinding', description: 'Binding propagates change', logType: 'RESPONSE' },
            { elementId: 'comp-mvvm-ui', layerId: 'comp-mvvm-view', label: 'View UI', description: 'UI auto-updates', logType: 'RESPONSE' }
        ]
    });
})();
