/* ===== Classic GitFlow (Driessen Model) ===== */

GFV.defineFlow('classic', {
    modes: [
        { id: 'feature', label: 'Feature Flow', desc: 'A feature branch is created from develop, work is done in isolation, then merged back into develop via pull request. Feature branches never touch main directly.' },
        { id: 'release', label: 'Release Flow', desc: 'A release branch is cut from develop for stabilization. Bug fixes go into the release branch, which is then merged into both main (with a version tag) and back into develop.' },
        { id: 'hotfix', label: 'Hotfix Flow', desc: 'A hotfix branch is created directly from main to address a critical production bug. After the fix, it is merged into both main (with a patch tag) and develop.' }
    ],

    branchRules: [
        { from: 'feature/*', to: 'develop', allowed: true },
        { from: 'develop', to: 'release/*', allowed: true },
        { from: 'release/*', to: 'main', allowed: true },
        { from: 'release/*', to: 'develop', allowed: true },
        { from: 'hotfix/*', to: 'main', allowed: true },
        { from: 'hotfix/*', to: 'develop', allowed: true },
        { from: 'feature/*', to: 'main', allowed: false },
        { from: 'develop', to: 'main', allowed: false }
    ],

    scenarios: {
        feature: {
            request: 'Feature Flow: {branch}',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['main', 'develop', '{branch}'],
            steps: [
                { op: 'branch', fromBranch: 'develop', branch: '{branch}', key: 'branch', description: 'Create feature branch {branch} from develop to isolate new work from the integration branch' },
                { op: 'commit', branch: '{branch}', label: 'Auth UI', key: 'auth_ui', description: 'Implement login form UI components — input fields, validation messages, and submit button with responsive layout' },
                { op: 'commit', branch: '{branch}', label: 'Auth API', key: 'auth_api', description: 'Wire up authentication API call with JWT token handling, error responses, and session management' },
                { op: 'commit', branch: '{branch}', label: 'Tests', key: 'tests', description: 'Add unit and integration tests for the login flow — covering valid credentials, invalid input, and API failure scenarios' },
                { op: 'pr', fromBranch: '{branch}', toBranch: 'develop', label: 'PR #1', key: 'pr', description: 'Open pull request from {branch} to develop — requesting code review before integration' },
                { op: 'merge', fromBranch: '{branch}', toBranch: 'develop', label: 'Merge PR', key: 'merge', description: 'PR approved and merged — {branch} changes are now integrated into the develop branch' },
                { op: 'delete-branch', branch: '{branch}', label: 'Cleanup', key: 'cleanup', description: 'Delete {branch} branch — feature is fully merged, keeping the repository clean' }
            ]
        },

        release: {
            request: 'Release Flow: release/1.0',
            vars: function() { return { issue1: GFV.jira(), issue2: GFV.jira() }; },
            lanes: ['main', 'develop', 'release/1.0'],
            steps: [
                { op: 'commit', branch: 'develop', label: '{issue1}', key: 'feature1', description: 'Feature {issue1} (user profile page) merged to develop after code review and testing' },
                { op: 'commit', branch: 'develop', label: '{issue2}', key: 'feature2', description: 'Feature {issue2} (notification system) merged to develop — enough features accumulated for a release' },
                { op: 'branch', fromBranch: 'develop', branch: 'release/1.0', key: 'cut', description: 'Cut release/1.0 from develop — freezing feature scope, only stabilization work allowed from here' },
                { op: 'commit', branch: 'release/1.0', label: 'Bump ver', key: 'bump', description: 'Bump version number to 1.0 in package.json, update changelog with release notes' },
                { op: 'commit', branch: 'release/1.0', label: 'Fix typo', key: 'typo', description: 'Fix documentation typo found during release review — minor copy correction in README' },
                { op: 'commit', branch: 'release/1.0', label: 'Fix bug', key: 'bug', description: 'Fix regression found during QA testing — edge case in notification delivery timing' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'main', label: 'Release', key: 'merge_main', description: 'Merge release/1.0 into main — all stabilization complete, release is production-ready' },
                { op: 'tag', branch: 'main', tagName: 'v1.0', key: 'tag', description: 'Tag v1.0 on main — marking the exact commit that represents the production release' },
                { op: 'deploy', branch: 'main', envName: 'production', key: 'deploy', description: 'Deploy v1.0 to production environment — release is now live for all users' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'develop', label: 'Merge back', key: 'merge_back', description: 'Merge release/1.0 fixes back into develop — ensuring bug fixes are not lost in future development' },
                { op: 'delete-branch', branch: 'release/1.0', label: 'Cleanup', key: 'cleanup', description: 'Delete release/1.0 branch — release cycle complete, branch no longer needed' }
            ]
        },

        hotfix: {
            request: 'Hotfix Flow: {branch}',
            vars: function() { return { branch: 'hotfix/' + GFV.jira() }; },
            lanes: ['main', 'develop', '{branch}'],
            steps: [
                { op: 'commit', branch: 'develop', label: 'WIP', key: 'develop_wip', description: 'Normal development continues on develop — team is working on the next release features' },
                { op: 'branch', fromBranch: 'main', branch: '{branch}', key: 'branch', description: 'URGENT: Branch {branch} directly from main — critical payment processing bug reported in production' },
                { op: 'commit', branch: '{branch}', label: 'Fix', key: 'fix', description: 'Apply critical fix — resolve race condition in payment callback handler causing duplicate charges' },
                { op: 'commit', branch: '{branch}', label: 'Test fix', key: 'test', description: 'Add regression test covering the concurrent payment scenario to prevent future recurrence' },
                { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'Hotfix', key: 'merge_main', description: 'Merge {branch} into main — fix verified, fast-tracking to production' },
                { op: 'tag', branch: 'main', tagName: 'v1.0.1', key: 'tag', description: 'Tag v1.0.1 patch release on main — marking the hotfix deployment point' },
                { op: 'deploy', branch: 'main', envName: 'production', key: 'deploy', description: 'Deploy hotfix v1.0.1 to production — payment issue resolved for all users' },
                { op: 'merge', fromBranch: '{branch}', toBranch: 'develop', label: 'Merge back', key: 'merge_back', description: 'Merge {branch} back into develop — ensuring the fix is included in the next release cycle' },
                { op: 'delete-branch', branch: '{branch}', label: 'Cleanup', key: 'cleanup', description: 'Delete {branch} branch — hotfix complete, branch served its emergency purpose' }
            ]
        }
    },

    details: {
        feature: {
            principles: [
                'Strict branch hierarchy: main > develop > feature branches',
                'Develop is the integration branch where all features converge',
                'Feature branches are short-lived and isolated from other work',
                'Merges to develop happen via pull request with code review',
                'Feature branches never merge directly into main'
            ],
            concepts: [
                { term: 'main', definition: 'Production-ready branch. Only receives merges from release and hotfix branches. Every commit on main is a release.' },
                { term: 'develop', definition: 'Integration branch for the next release. All feature branches are merged here. Serves as the base for release branches.' },
                { term: 'feature/*', definition: 'Short-lived branch for isolated feature development. Created from develop, merged back into develop when complete.' }
            ],
            tradeoffs: {
                pros: [
                    'Clear structure with well-defined branch purposes',
                    'Parallel feature development without interference',
                    'Code review enforced through pull requests',
                    'Easy to track what is in progress vs. completed'
                ],
                cons: [
                    'Can be complex for small teams or simple projects',
                    'Merge conflicts accumulate if feature branches live too long',
                    'Overhead of branch management for minor changes'
                ],
                whenToUse: 'Teams with multiple developers working on features in parallel, projects that require code review before integration, and codebases where isolation of in-progress work is important.'
            }
        },
        release: {
            principles: [
                'Release branches allow stabilization without blocking new feature work on develop',
                'Only bug fixes and release preparation go into a release branch',
                'Release branch merges into main for production and back into develop to preserve fixes',
                'Version tags on main mark each production release',
                'No new features are added to a release branch after it is cut'
            ],
            concepts: [
                { term: 'release/*', definition: 'Stabilization branch cut from develop. Receives only bug fixes and version bumps. Merged into main and develop when ready.' },
                { term: 'Version Tag', definition: 'A git tag (e.g., v1.0) applied to main after a release merge. Marks the exact commit deployed to production.' },
                { term: 'Merge Back', definition: 'After merging release into main, the release branch is also merged back into develop to ensure fixes are not lost.' }
            ],
            tradeoffs: {
                pros: [
                    'Develop remains open for new features while release stabilizes',
                    'Clear separation between feature work and release preparation',
                    'Version history is explicit through tags on main',
                    'Bug fixes during stabilization propagate to both main and develop'
                ],
                cons: [
                    'Two merges required for every release (main + develop)',
                    'Merge conflicts possible when merging back to develop',
                    'Extra branch management overhead for frequent releases'
                ],
                whenToUse: 'Projects with scheduled release cycles, teams that need a stabilization period before production, and systems where release preparation (version bumps, changelog) is a distinct phase.'
            }
        },
        hotfix: {
            principles: [
                'Hotfix branches are created directly from main to fix critical production issues',
                'Hotfixes bypass the normal develop-release cycle for speed',
                'After fixing, hotfix merges into both main (with a patch tag) and develop',
                'Hotfix branches are deleted immediately after merging',
                'Only emergency fixes go through the hotfix flow — not planned work'
            ],
            concepts: [
                { term: 'hotfix/*', definition: 'Emergency branch created from main. Contains only the critical fix. Merged into main and develop, then deleted.' },
                { term: 'Patch Tag', definition: 'A version tag (e.g., v1.0.1) applied to main after a hotfix merge. Indicates a patch release.' },
                { term: 'Dual Merge', definition: 'Hotfix merges into both main (for immediate deployment) and develop (so the fix is included in future releases).' }
            ],
            tradeoffs: {
                pros: [
                    'Fast path to production for critical fixes',
                    'Does not disrupt ongoing feature or release work',
                    'Fix automatically propagates to develop branch',
                    'Clear audit trail with patch version tags'
                ],
                cons: [
                    'Risk of conflicts when merging hotfix back into develop',
                    'Can be abused for non-emergency changes, eroding process discipline',
                    'Requires discipline to keep hotfix scope minimal'
                ],
                whenToUse: 'Critical production bugs that cannot wait for the next release cycle. Security vulnerabilities, data corruption issues, or service outages requiring immediate patch deployment.'
            }
        }
    }
});
