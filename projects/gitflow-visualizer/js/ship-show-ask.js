/* ===== Ship / Show / Ask (Rouan Wilsenach): https://martinfowler.com/articles/ship-show-ask.html ===== */

GFV.defineFlow('ship-show-ask', {
    modes: [
        { id: 'ship', label: 'Ship (Direct to Main)', desc: 'Low-risk change: commit straight to main (no branch, no PR), CI passes, deploy.' },
        { id: 'show', label: 'Show (PR, No Block)', desc: 'Medium-risk change: branch from main, work on feature, open non-blocking PR for visibility, merge, deploy.' },
        { id: 'ask', label: 'Ask (PR + Review)', desc: 'High-risk change: branch from main, work on feature, open blocking PR, address review, merge, deploy.' }
    ],

    branchRules: [
        { from: 'Direct commit', to: 'main', allowed: true, key: 'ship', note: 'Ship: no branch, no PR' },
        { from: 'feature/*', to: 'main', allowed: true, key: 'show', note: 'Show: PR for visibility, merge right away' },
        { from: 'feature/*', to: 'main', allowed: true, key: 'ask', note: 'Ask: PR, merge after approval' },
        { from: 'Long-lived branch', to: 'main', allowed: false }
    ],

    scenarios: {
        ship: {
            request: 'Ship/Show/Ask: Ship (Direct to Main)',
            lanes: ['main'],
            steps: [
                { op: 'badge', branch: 'main', label: 'SHIP', color: '#a6e3a1', key: '3', description: 'Categorized as SHIP — trivial documentation fix, fastest path to production with no ceremony' },
                { op: 'commit', branch: 'main', label: 'fix-typo', key: 'commit', description: 'Fix typo in README straight on main — "authentification" becomes "authentication", no branch and no PR needed' },
                { op: 'deploy', branch: 'main', envName: 'production', key: '4', description: 'Deploy main to production — typo fix is live, no review overhead for a one-word change' }
            ]
        },

        show: {
            request: 'Ship/Show/Ask: Show (PR, No Block)',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['main', '{branch}'],
            steps: [
                { op: 'branch', fromBranch: 'main', branch: '{branch}', key: '0', description: 'Create {branch} from main — starting a medium-risk refactoring task' },
                { op: 'commit', branch: '{branch}', label: 'refactor-1', key: '1', description: 'Extract date formatting logic into a shared DateHelper module — reducing duplication across 5 controllers' },
                { op: 'commit', branch: '{branch}', label: 'refactor-2', key: '2', description: 'Update all imports to use the new DateHelper module and adjust unit tests for the extracted logic' },
                { op: 'pr', fromBranch: '{branch}', toBranch: 'main', label: 'PR #1', key: '3', description: 'Open non-blocking PR for team visibility — teammates can see the refactoring, but merge is not gated on approval' },
                { op: 'badge', branch: '{branch}', label: 'SHOW', color: '#f9e2af', key: '4', description: 'Categorized as SHOW — internal refactoring with tests, team should be aware but no blocking review needed' },
                { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'merge', key: '5', description: 'Merge to main without waiting for review — developer is confident in the change, team can review async' },
                { op: 'deploy', branch: 'main', envName: 'production', key: '6', description: 'Deploy main to production — refactored date handling is now live, team notified via the PR' },
                { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: '7', description: 'Delete {branch} branch — refactoring shipped, PR remains as documentation of the change' }
            ]
        },

        ask: {
            request: 'Ship/Show/Ask: Ask (PR + Review)',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['main', '{branch}'],
            steps: [
                { op: 'branch', fromBranch: 'main', branch: '{branch}', key: '0', description: 'Create {branch} from main — starting a high-risk authentication rewrite that requires team review' },
                { op: 'commit', branch: '{branch}', label: 'auth-1', key: '1', description: 'Rewrite authentication module — replacing custom JWT handling with industry-standard OAuth2 library' },
                { op: 'commit', branch: '{branch}', label: 'auth-2', key: '2', description: 'Add OAuth2 provider support for Google, GitHub, and Microsoft — including token refresh and session management' },
                { op: 'pr', fromBranch: '{branch}', toBranch: 'main', label: 'PR #2', key: '3', description: 'Open blocking PR — security-critical change requires explicit approval from at least 2 reviewers before merge' },
                { op: 'badge', branch: '{branch}', label: 'ASK', color: '#f38ba8', key: '4', description: 'Categorized as ASK — authentication touches every user session, blocking review is mandatory' },
                { op: 'commit', branch: '{branch}', label: 'review-fix', key: '5', description: 'Address review feedback — add PKCE for public clients, fix token expiry edge case, improve error logging' },
                { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'merge', key: '6', description: 'Merge to main after 2 approvals received — security team and backend lead both signed off' },
                { op: 'deploy', branch: 'main', envName: 'production', key: '7', description: 'Deploy main to production — new OAuth2 authentication is now live for all users' },
                { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: '8', description: 'Delete {branch} branch — high-risk change safely shipped after thorough review process' }
            ]
        }
    },

    details: {
        ship: {
            principles: [
                'Low-risk, trivial changes are committed directly to main',
                'No PR required — trust the developer\'s judgment',
                'Fastest path to production for safe changes'
            ],
            concepts: [
                { term: 'Ship', definition: 'Trivial or low-risk changes committed directly to main without a PR' },
                { term: 'Direct commit', definition: 'A commit pushed to main without a branch or a pull request' },
                { term: 'Trust-based workflow', definition: 'Engineers classify their own changes; the team trusts individual judgment' }
            ],
            tradeoffs: {
                pros: [
                    'Fastest delivery — no review overhead for trivial changes',
                    'Reduces bottlenecks and keeps velocity high',
                    'Empowers developers with autonomy'
                ],
                cons: [
                    'No review safety net for shipped changes',
                    'Risky if a change is misclassified as low-risk',
                    'Less formal audit trail'
                ],
                whenToUse: 'Trivial changes like typo fixes, config tweaks, or minor documentation updates where the risk of breakage is negligible.'
            }
        },
        show: {
            principles: [
                'Medium-risk changes opened as a non-blocking PR for team visibility',
                'Merge proceeds without waiting for review approval',
                'Team stays informed without slowing down delivery'
            ],
            concepts: [
                { term: 'Show', definition: 'Informational PR opened for visibility; merge proceeds without blocking on review' },
                { term: 'Non-blocking PR', definition: 'A pull request that serves as notification, not a gate — merge is allowed without approval' },
                { term: 'Visibility', definition: 'Keeping the team aware of changes without requiring formal sign-off' }
            ],
            tradeoffs: {
                pros: [
                    'Team awareness without delivery delays',
                    'Creates a record of changes for future reference',
                    'Encourages knowledge sharing across the team'
                ],
                cons: [
                    'Reviews may never happen if not prioritized',
                    'Issues discovered post-merge require follow-up work',
                    'Requires discipline to actually review "show" PRs'
                ],
                whenToUse: 'Medium-risk refactors, internal module changes, or improvements where team awareness is valuable but blocking review would slow delivery unnecessarily.'
            }
        },
        ask: {
            principles: [
                'High-risk or complex changes require a blocking PR with review',
                'Merge is gated on explicit approval from reviewers',
                'Ensures quality and shared understanding for critical changes'
            ],
            concepts: [
                { term: 'Ask', definition: 'PR with a blocking review required before the change can be merged' },
                { term: 'Blocking review', definition: 'Merge is not permitted until one or more reviewers approve the change' },
                { term: 'Review feedback', definition: 'Reviewers may request changes that must be addressed before approval' }
            ],
            tradeoffs: {
                pros: [
                    'Catches issues before they reach production',
                    'Builds shared understanding of complex changes',
                    'Provides a strong audit trail for critical work'
                ],
                cons: [
                    'Slower delivery due to review wait times',
                    'Can become a bottleneck if reviewers are unavailable',
                    'May discourage small iterative changes'
                ],
                whenToUse: 'High-risk changes like authentication rewrites, database migrations, API contract changes, or any work that could significantly impact users or system stability.'
            }
        }
    }
});
