/* ===== GitHub Flow ===== */

(function() {
    /* A quick fix goes the same way as a feature, so both modes share one description */
    var details = {
        principles: [
            'Anything in <code>main</code> is always deployable',
            'Branch off <code>main</code> for every piece of work',
            'Open a Pull Request for code review before merging',
            'Deploy immediately after merge to <code>main</code>'
        ],
        concepts: [
            { term: 'main', definition: 'Single long-lived branch, always in a deployable state' },
            { term: 'Feature branches', definition: 'Short-lived branches created from main for each task' },
            { term: 'Pull Request', definition: 'Code review gate before merging into main' },
            { term: 'Continuous Deployment', definition: 'Every merge to main triggers an automatic deploy' }
        ],
        tradeoffs: {
            pros: [
                'Simple and easy to understand',
                'Fast iteration with minimal overhead',
                'CI/CD friendly — deploy on every merge',
                'Encourages small, frequent pull requests'
            ],
            cons: [
                'No dedicated staging or release branches',
                'Risky for complex releases requiring coordination',
                'Rollback relies on reverting commits or re-deploying'
            ],
            whenToUse: 'Small teams, web applications, SaaS products, and projects practicing continuous deployment where main should always be production-ready.'
        }
    };

    GFV.defineFlow('github', {
        modes: [
            { id: 'feature', label: 'Feature + PR', desc: 'Branch from main, open a Pull Request, merge and deploy — the standard GitHub Flow cycle' },
            { id: 'deploy', label: 'Deploy from Main', desc: 'Merge to main triggers CI/CD pipeline — tests run, build completes, auto-deploy to production' },
            { id: 'hotfix', label: 'Quick Fix', desc: 'Create a short-lived fix branch, patch the issue via PR, merge and deploy immediately' }
        ],

        branchRules: [
            { from: 'feature/*', to: 'main', allowed: true, key: 'via_pr', note: 'via Pull Request' },
            { from: 'fix/*', to: 'main', allowed: true, key: 'via_pr', note: 'via Pull Request' },
            { from: 'main', to: 'production', allowed: true, key: 'auto_deploy', note: 'automatic deploy' },
            { from: 'feature/*', to: 'feature/*', allowed: false, key: 'through_main', note: 'integrate through main' },
            { from: 'Direct push', to: 'main', allowed: false, key: 'only_pr', note: 'only through a Pull Request' }
        ],

        scenarios: {
            feature: {
                request: 'GitHub Flow: Feature + PR',
                vars: function() { return { branch: 'feature/' + GFV.jira() }; },
                lanes: ['main', '{branch}'],
                steps: [
                    { op: 'branch', fromBranch: 'main', branch: '{branch}', key: 'branch', description: 'Create {branch} from main — starting isolated work on user authentication feature' },
                    { op: 'commit', branch: '{branch}', label: 'auth-1', key: 'auth_ui', description: 'Add login form with email/password fields, client-side validation, and accessible error messages' },
                    { op: 'commit', branch: '{branch}', label: 'auth-2', key: 'auth_api', description: 'Add server-side validation logic — sanitize inputs, verify credentials against the user store, return JWT token' },
                    { op: 'pr', fromBranch: '{branch}', toBranch: 'main', label: 'PR #1', key: 'pr', description: 'Open Pull Request: {branch} → main — requesting team review before merging to the deployable branch' },
                    { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'merge', key: 'merge', description: 'PR approved and merged into main — CI pipeline passes, feature is now part of the deployable codebase' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: 'deploy', description: 'Automatically deploy main to production — every merge triggers a deploy in GitHub Flow' },
                    { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: 'cleanup', description: 'Delete {branch} branch — feature shipped, branch no longer needed' }
                ]
            },

            deploy: {
                request: 'GitHub Flow: Deploy from Main',
                vars: function() { return { branch: 'feature/' + GFV.jira() }; },
                lanes: ['main', '{branch}'],
                steps: [
                    { op: 'branch', fromBranch: 'main', branch: '{branch}', key: 'branch', description: 'Create {branch} from main — starting work on new search feature' },
                    { op: 'commit', branch: '{branch}', label: 'search-1', key: 'search_api', description: 'Implement search API endpoint with Elasticsearch integration and pagination support' },
                    { op: 'pr', fromBranch: '{branch}', toBranch: 'main', label: 'PR #3', key: 'pr', description: 'Open Pull Request: {branch} → main — CI runs automated tests on the PR branch' },
                    { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'merge', key: 'merge', description: 'PR approved and merged — CI/CD pipeline triggers automatically on main' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: 'autodeploy', description: 'Auto-deploy main to production — every merge to main goes live immediately, no staging gate' },
                    { op: 'tag', branch: 'main', tagName: 'v1.0.0', key: 'tag', description: 'Tag release v1.0.0 — marking the deployed commit as a versioned release' },
                    { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: 'cleanup', description: 'Delete {branch} — feature deployed, branch no longer needed' }
                ]
            },

            hotfix: {
                request: 'GitHub Flow: Quick Fix',
                vars: function() { return { branch: 'fix/' + GFV.jira() }; },
                lanes: ['main', '{branch}'],
                steps: [
                    { op: 'branch', fromBranch: 'main', branch: '{branch}', key: 'branch', description: 'Create {branch} from main — small fix, but still using a branch for traceability' },
                    { op: 'commit', branch: '{branch}', label: 'fix-1', key: 'fix', description: 'Fix broken pricing link on the landing page — incorrect href causing 404 for potential customers' },
                    { op: 'pr', fromBranch: '{branch}', toBranch: 'main', label: 'PR #2', key: 'pr', description: 'Open PR: {branch} → main — quick review requested for the one-line URL fix' },
                    { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'merge', key: 'merge', description: 'PR merged into main — fix verified, CI green, ready for immediate deployment' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: 'deploy', description: 'Deploy main to production — landing page fix is now live, broken link resolved' },
                    { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: 'cleanup', description: 'Delete {branch} branch — fix shipped, cleaning up to keep repo tidy' }
                ]
            }
        },

        details: {
            feature: details,
            deploy: {
                principles: [
                    'Every merge to <code>main</code> triggers an automatic deploy to production',
                    'No staging branch gate — CI/CD pipeline is the quality gate',
                    'Tests, builds, and deploys are automated pipeline steps, not manual processes',
                    'Tag releases after successful production deployment'
                ],
                concepts: [
                    { term: 'main', definition: 'Single long-lived branch, always in a deployable state' },
                    { term: 'CI/CD Pipeline', definition: 'Automated gate that runs tests, builds, and deploys on every merge to main' },
                    { term: 'Auto-deploy', definition: 'Production deployment triggered automatically — no manual promotion or staging branch' },
                    { term: 'Release tagging', definition: 'Git tags mark specific deployments as versioned releases' }
                ],
                tradeoffs: {
                    pros: [
                        'Zero manual deployment steps — fully automated pipeline',
                        'Fast feedback loop — code reaches production within minutes',
                        'No environment branch drift — main is always production',
                        'Simple rollback via revert commit + automatic redeploy'
                    ],
                    cons: [
                        'Requires robust test suite — no staging safety net',
                        'Pipeline failures block all deployments',
                        'Feature flags needed for partially-complete work'
                    ],
                    whenToUse: 'Teams with strong CI/CD culture, comprehensive automated tests, and applications where every merge should go live immediately without manual gates.'
                }
            },
            hotfix: details
        }
    });
})();
