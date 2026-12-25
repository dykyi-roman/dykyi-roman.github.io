/* ===== GitLab Flow ===== */

(function() {
    /* The three modes are stages of one promotion path and share its description */
    var details = {
        principles: [
            'Upstream first — fixes always land on main, then promote downstream',
            'Environment branches represent deployment targets, not development stages',
            'Merge only downstream: main → staging → production'
        ],
        concepts: [
            { term: 'main',                  definition: 'Primary development branch; all features merge here first' },
            { term: 'staging',               definition: 'Pre-production environment branch for integration testing' },
            { term: 'production',            definition: 'Live environment branch; represents what is deployed to users' },
            { term: 'Upstream first policy',  definition: 'Bugs are fixed on main and promoted down — never patch production directly' }
        ],
        tradeoffs: {
            pros: [
                'Clear environment tracking — each branch mirrors a deployment target',
                'Simple promotion path: main → staging → production',
                'Upstream first policy prevents drift between environments'
            ],
            cons: [
                'More long-lived branches to maintain',
                'Merge overhead when promoting through multiple environments',
                'Environment branches can diverge if promotion is delayed'
            ],
            whenToUse: 'Teams that maintain multiple deployment environments (staging, QA, production) and need a clear, auditable promotion path with staged deployments.'
        }
    };

    GFV.defineFlow('gitlab', {
        modes: [
            { id: 'feature', label: 'Feature to Main', desc: 'Feature branch is created from main, developed, reviewed via merge request, and merged back. The feature branch is deleted after merge.' },
            { id: 'staging', label: 'Promote to Staging', desc: 'Commits accumulated on main are promoted to the staging environment branch for integration testing before production.' },
            { id: 'production', label: 'Promote to Production', desc: 'After staging validation, the staging branch is promoted to the production branch, tagged, and deployed to the live environment.' }
        ],

        branchRules: [
            { from: 'feature/*', to: 'main', allowed: true },
            { from: 'main', to: 'staging', allowed: true },
            { from: 'staging', to: 'production', allowed: true },
            { from: 'production', to: 'main', allowed: false },
            { from: 'feature/*', to: 'staging', allowed: false }
        ],

        scenarios: {
            feature: {
                request: 'GitLab Flow — Feature to Main',
                vars: function() { return { branch: 'feature/' + GFV.jira() }; },
                lanes: ['main', '{branch}'],
                steps: [
                    { op: 'branch', fromBranch: 'main', branch: '{branch}', key: '0', description: 'Create feature branch {branch} from main — isolating search feature development' },
                    { op: 'commit', branch: '{branch}', label: 'F1', key: '1', description: 'Implement Elasticsearch search index — define mappings, configure analyzers, add indexing pipeline' },
                    { op: 'commit', branch: '{branch}', label: 'F2', key: '2', description: 'Add search UI component — autocomplete dropdown, result highlighting, and pagination controls' },
                    { op: 'pr', logType: 'MR', fromBranch: '{branch}', toBranch: 'main', label: 'MR !42', key: '3', description: 'Open Merge Request !42: {branch} → main — requesting review from the backend team' },
                    { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'Merge MR', key: '4', description: 'MR approved and merged — {branch} integrated into main, search feature ready for promotion' },
                    { op: 'delete-branch', branch: '{branch}', label: 'delete', key: '5', description: 'Delete feature branch {branch} — merged successfully, keeping repository clean' }
                ]
            },

            staging: {
                request: 'GitLab Flow — Promote to Staging',
                lanes: ['main', 'staging'],
                steps: [
                    { op: 'commit', branch: 'main', label: 'M1', key: '0', description: 'Feature A (dashboard widgets) merged to main via MR — ready for downstream promotion' },
                    { op: 'commit', branch: 'main', label: 'M2', key: '1', description: 'Feature B (export to CSV) merged to main — second feature accumulated for promotion batch' },
                    { op: 'commit', branch: 'main', label: 'M3', key: '2', description: 'Bug fix for timezone handling merged to main — resolving reports showing incorrect dates' },
                    { op: 'merge', fromBranch: 'main', toBranch: 'staging', label: 'Promote', key: '3', description: 'Promote main to staging — batch of 3 changes (2 features + 1 fix) pushed to pre-production for testing' },
                    { op: 'deploy', branch: 'staging', envName: 'staging', key: '4', description: 'Deploy staging environment — running integration tests and manual QA on the promoted changes' },
                    { op: 'commit', branch: 'main', label: 'M4', key: '5', description: 'Development continues on main — new work is independent of the staging promotion' }
                ]
            },

            production: {
                request: 'GitLab Flow — Promote to Production',
                lanes: ['main', 'staging', 'production'],
                steps: [
                    { op: 'commit', branch: 'main', label: 'M1', key: '0', description: 'New user onboarding flow merged to main — multi-step wizard with progress tracking' },
                    { op: 'commit', branch: 'main', label: 'M2', key: '1', description: 'Email template improvements merged to main — responsive design for mobile clients' },
                    { op: 'merge', fromBranch: 'main', toBranch: 'staging', label: 'Promote', key: '2', description: 'Promote main to staging — pushing accumulated changes for pre-production validation' },
                    { op: 'deploy', branch: 'staging', envName: 'staging', key: '3', description: 'Deploy to staging environment — running full test suite and manual QA verification' },
                    { op: 'merge', fromBranch: 'staging', toBranch: 'production', label: 'Promote', key: '4', description: 'Promote staging to production — QA passed, changes approved for live deployment' },
                    { op: 'tag', branch: 'production', tagName: 'v1.0.0', key: '5', description: 'Tag production release v1.0.0 — official version marker for this deployment' },
                    { op: 'deploy', branch: 'production', envName: 'production', key: '6', description: 'Deploy to production environment — changes are now live for all end users' }
                ]
            }
        },

        details: { feature: details, staging: details, production: details }
    });
})();
