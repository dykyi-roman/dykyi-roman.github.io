/* ===== Scaled GitFlow / SAFe ===== */

(function() {
    /* The three modes show one increment at different scales and share its description */
    var details = {
        principles: [
            'Team branches provide isolation for team-level work without affecting other teams',
            'Program increment integration happens through the shared develop branch',
            'Release trains coordinate delivery across multiple teams on a schedule',
            'Multiple teams contribute to a shared develop branch as the integration point'
        ],
        concepts: [
            { term: 'team/*', definition: 'Team-level isolation branch. Created from develop, used for a single team\'s work during a program increment. Merged back into develop when complete.' },
            { term: 'Program Increment (PI)', definition: 'A scheduled integration cycle (typically 8-12 weeks) where all teams plan, develop, and integrate their work into a shared codebase.' },
            { term: 'Release Train', definition: 'A coordinated release mechanism that aligns multiple teams to deliver on a fixed cadence, regardless of individual team completion.' },
            { term: 'develop', definition: 'The integration point where all team branches converge. Serves as the source of truth for the next release.' }
        ],
        tradeoffs: {
            pros: [
                'Scales to large organizations with many teams',
                'Team isolation prevents cross-team interference',
                'Coordinated releases ensure predictable delivery',
                'Clear integration points reduce last-minute surprises'
            ],
            cons: [
                'High complexity in branch management and merge coordination',
                'Merge conflicts escalate when many teams integrate simultaneously',
                'Requires significant tooling and process discipline'
            ],
            whenToUse: 'Large enterprises adopting SAFe or scaled agile frameworks, organizations with 5+ teams contributing to the same product, and systems requiring coordinated release trains.'
        }
    };

    GFV.defineFlow('scaled', {
        modes: [
            { id: 'team', label: 'Team Branch Flow', desc: 'A team branch is created from develop for isolated team-level work. Multiple commits happen on the team branch, then it is merged back into develop. Develop is eventually merged into main and tagged for release.' },
            { id: 'program', label: 'Program Integration', desc: 'Multiple team branches are created from develop for parallel team work. Each team merges into develop independently. Once all teams have integrated, develop is merged into main, tagged, and deployed as a program increment.' },
            { id: 'release', label: 'Scaled Release', desc: 'A release branch (program increment) is cut from develop for stabilization. Bug fixes go into the release branch, which is then merged into main with a version tag and back into develop to preserve fixes.' }
        ],

        branchRules: [
            { from: 'team/*', to: 'develop', allowed: true },
            { from: 'develop', to: 'release/*', allowed: true },
            { from: 'develop', to: 'main', allowed: true, key: 'stabilized_on_develop', note: 'if stabilized on develop' },
            { from: 'release/*', to: 'main', allowed: true },
            { from: 'release/*', to: 'develop', allowed: true },
            { from: 'team/*', to: 'main', allowed: false },
            { from: 'team/*', to: 'team/*', allowed: false }
        ],

        scenarios: {
            team: {
                request: 'Team Branch Flow: team/frontend',
                lanes: ['main', 'develop', 'team/frontend'],
                steps: [
                    { op: 'tag', branch: 'main', tagName: 'v2.9', key: '0', description: 'Previous release v2.9 on main — starting point for the new Program Increment cycle' },
                    { op: 'branch', fromBranch: 'main', branch: 'develop', key: '1', description: 'Create develop branch from main — shared integration branch for all teams during this PI' },
                    { op: 'commit', branch: 'develop', label: 'PI planning', key: '2', description: 'PI planning artifacts committed — sprint goals, dependency mapping, and capacity allocation for all teams' },
                    { op: 'branch', fromBranch: 'develop', branch: 'team/frontend', key: '3', description: 'Branch team/frontend from develop — team begins isolated work on their PI objectives' },
                    { op: 'commit', branch: 'team/frontend', label: 'UI redesign', key: '4', description: 'Implement new UI components — redesigned navigation bar, updated color scheme, and responsive sidebar' },
                    { op: 'commit', branch: 'team/frontend', label: 'Add tests', key: '5', description: 'Add frontend integration tests — Cypress E2E tests for the new navigation flow and visual regression suite' },
                    { op: 'merge', fromBranch: 'team/frontend', toBranch: 'develop', label: 'Integrate', key: '6', description: 'Merge team/frontend into develop — team\'s work integrated into the shared branch for cross-team testing' },
                    { op: 'commit', branch: 'develop', label: 'Stabilize', key: '7', description: 'Integration stabilization on develop — resolving cross-team conflicts and running full regression suite' },
                    { op: 'merge', fromBranch: 'develop', toBranch: 'main', label: 'Release', key: '8', description: 'Merge develop into main — PI complete, all team contributions integrated and validated' },
                    { op: 'tag', branch: 'main', tagName: 'v3.0', key: '9', description: 'Tag v3.0 on main — marking the Program Increment delivery milestone' },
                    { op: 'delete-branch', branch: 'team/frontend', label: 'Cleanup', key: '10', description: 'Delete team/frontend branch — PI delivered, team branch served its purpose' }
                ]
            },

            program: {
                request: 'Program Integration: multi-team PI',
                lanes: ['main', 'develop', 'team/frontend', 'team/backend'],
                steps: [
                    { op: 'tag', branch: 'main', tagName: 'v2.9', key: '0', description: 'Previous release v2.9 on main — baseline for the multi-team Program Increment' },
                    { op: 'branch', fromBranch: 'main', branch: 'develop', key: '1', description: 'Create develop branch from main — integration point where both teams will converge their work' },
                    { op: 'branch', fromBranch: 'develop', branch: 'team/frontend', key: '2', description: 'Frontend team branches team/frontend from develop — working on the new customer dashboard UI' },
                    { op: 'branch', fromBranch: 'develop', branch: 'team/backend', key: '3', description: 'Backend team branches team/backend from develop — building the REST API that powers the new dashboard' },
                    { op: 'commit', branch: 'team/frontend', label: 'UI work', key: '4', description: 'Frontend team implements dashboard components — charts, data tables, and real-time WebSocket updates' },
                    { op: 'commit', branch: 'team/backend', label: 'API work', key: '5', description: 'Backend team implements API endpoints — /api/v2/dashboard with filtering, sorting, and pagination' },
                    { op: 'commit', branch: 'team/frontend', label: 'UI tests', key: '6', description: 'Frontend team adds E2E tests — Cypress tests for dashboard rendering, data binding, and error states' },
                    { op: 'commit', branch: 'team/backend', label: 'API tests', key: '7', description: 'Backend team adds API tests — integration tests for endpoint responses, auth, and rate limiting' },
                    { op: 'merge', fromBranch: 'team/frontend', toBranch: 'develop', label: 'Integrate FE', key: '8', description: 'Merge team/frontend into develop — frontend work integrated, ready for cross-team testing with backend' },
                    { op: 'merge', fromBranch: 'team/backend', toBranch: 'develop', label: 'Integrate BE', key: '9', description: 'Merge team/backend into develop — backend integrated, full-stack feature now assembled on develop' },
                    { op: 'commit', branch: 'develop', label: 'Stabilize', key: '10', description: 'Integration stabilization on develop — verifying FE + BE compatibility, running full-stack regression and contract tests' },
                    { op: 'merge', fromBranch: 'develop', toBranch: 'main', label: 'PI Release', key: '11', description: 'Merge develop into main — both teams\' work validated together, Program Increment complete' },
                    { op: 'tag', branch: 'main', tagName: 'v3.0-PI', key: '12', description: 'Tag v3.0-PI on main — marking the coordinated Program Increment delivery milestone' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '13', description: 'Deploy Program Increment to production — dashboard feature from both teams is now live' },
                    { op: 'delete-branch', branch: 'team/frontend', label: 'Cleanup', key: '14', description: 'Delete team/frontend branch — frontend team work delivered, branch no longer needed' },
                    { op: 'delete-branch', branch: 'team/backend', label: 'Cleanup', key: '15', description: 'Delete team/backend branch — backend team work delivered, branch no longer needed' }
                ]
            },

            release: {
                request: 'Scaled Release: release/PI-1',
                lanes: ['main', 'develop', 'release/PI-1'],
                steps: [
                    { op: 'tag', branch: 'main', tagName: 'v2.9', key: '0', description: 'Previous release v2.9 on main — starting the release train for the next Program Increment' },
                    { op: 'branch', fromBranch: 'main', branch: 'develop', key: '1', description: 'Create develop from main — integration branch where all teams merge their PI work' },
                    { op: 'commit', branch: 'develop', label: 'Team A', key: '2', description: 'Team A (Payments) merges their work to develop — new payment gateway integration complete' },
                    { op: 'commit', branch: 'develop', label: 'Team B', key: '3', description: 'Team B (Platform) merges their work to develop — infrastructure upgrades and monitoring dashboards' },
                    { op: 'branch', fromBranch: 'develop', branch: 'release/PI-1', key: '4', description: 'Cut release/PI-1 from develop — all teams have integrated, entering release stabilization phase' },
                    { op: 'commit', branch: 'release/PI-1', label: 'Stabilize', key: '5', description: 'Stabilize release candidate — performance testing, security scan, and final QA verification across all team deliverables' },
                    { op: 'commit', branch: 'release/PI-1', label: 'Fix defect', key: '6', description: 'Fix critical defect found in QA — payment webhook handler timing out under load, adjusted connection pool' },
                    { op: 'merge', fromBranch: 'release/PI-1', toBranch: 'main', label: 'Release', key: '7', description: 'Merge release/PI-1 into main — stabilization complete, all defects resolved, release ready' },
                    { op: 'tag', branch: 'main', tagName: 'v3.0', key: '8', description: 'Tag v3.0 on main — official Program Increment release coordinated across all teams' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '10', description: 'Deploy v3.0 to production — release train delivers the coordinated multi-team increment to users' },
                    { op: 'merge', fromBranch: 'release/PI-1', toBranch: 'develop', label: 'Merge back', key: '9', description: 'Merge release fixes back into develop — QA defect fixes preserved for the next PI cycle' },
                    { op: 'delete-branch', branch: 'release/PI-1', label: 'Cleanup', key: '11', description: 'Delete release/PI-1 branch — PI shipped successfully, release branch no longer needed' }
                ]
            }
        },

        details: { team: details, program: details, release: details }
    });
})();
