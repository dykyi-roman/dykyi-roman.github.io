/* ===== Trunk-Based Development ===== */

(function() {
    var details = {
        principles: [
            'Everyone commits directly to trunk (main)',
            'Branches live less than one day',
            'No long-lived feature branches',
            'Feature flags hide incomplete work'
        ],
        concepts: [
            { term: 'Trunk', definition: 'Single source of truth; all code flows through main' },
            { term: 'Short-lived branches', definition: 'Hours, not days; merge early and often' },
            { term: 'Feature flags', definition: 'Decouple deployment from release; toggle features at runtime' },
            { term: 'Continuous Integration', definition: 'Commit frequently, run tests on every push' }
        ],
        tradeoffs: {
            pros: [
                'Minimal merge conflicts due to frequent integration',
                'Fast CI feedback — every commit is tested immediately',
                'Simple branching model — easy to understand and maintain'
            ],
            cons: [
                'Requires strong discipline and small, atomic commits',
                'Feature flags add complexity to codebase and configuration',
                'Risky without comprehensive test coverage and CI pipeline'
            ],
            whenToUse: 'Experienced teams with strong CI/CD pipelines, high trust, and fast automated tests. Used at Google, Facebook, and other large-scale engineering organizations.'
        }
    };

    GFV.defineFlow('trunk', {
        modes: [
            { id: 'direct', label: 'Direct to Trunk', desc: 'All developers commit directly to main. No branches, no PRs — just frequent, small commits with CI running on every push. Deploys happen continuously from trunk.' },
            { id: 'short-lived', label: 'Short-lived Branch', desc: 'A short-lived feature branch is created, worked on for a few hours, merged back to main quickly, and deleted. Branch lifetime must stay under one day.' },
            { id: 'flags', label: 'Feature Flags', desc: 'Incomplete features are committed directly to trunk behind feature flags. Flags control gradual rollout: 0% → 10% → 100%. Once fully enabled, the flag code is removed.' }
        ],

        branchRules: [
            { from: 'Direct commit', to: 'main', allowed: true },
            { from: 'Short-lived branch', to: 'main', allowed: true, key: 'under_day', note: 'lives less than a day' },
            { from: 'main', to: 'release/*', allowed: true, key: 'fixes_by_pick', note: 'fixes arrive by cherry-pick' },
            { from: 'Long-lived branch', to: 'main', allowed: false },
            { from: 'release/*', to: 'main', allowed: false, key: 'fix_trunk_first', note: 'fix on trunk first' }
        ],

        scenarios: {
            direct: {
                request: 'Trunk-Based: Direct to Trunk',
                lanes: ['main'],
                steps: [
                    { op: 'commit', branch: 'main', label: 'Add feature A', key: '0', description: 'Developer commits feature A (search autocomplete) directly to trunk — no branch, no PR, small atomic change' },
                    { op: 'commit', branch: 'main', label: 'Fix bug', key: '1', description: 'Bug fix committed directly to trunk — corrected off-by-one error in pagination, verified by existing tests' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '2', description: 'CI/CD pipeline automatically deploys trunk to production — every green commit goes live immediately' },
                    { op: 'commit', branch: 'main', label: 'Add feature B', key: '3', description: 'Another developer commits feature B (email templates) directly to trunk — independent small change' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '4', description: 'Continuous deployment triggers again — trunk deployed to production, both features now live' }
                ]
            },

            'short-lived': {
                request: 'Trunk-Based: Short-lived Branch',
                vars: function() { return { branch: 'feature/' + GFV.jira() }; },
                lanes: ['main', '{branch}'],
                steps: [
                    { op: 'branch', fromBranch: 'main', branch: '{branch}', key: '0', description: 'Create short-lived branch {branch} from main — expected to live only a few hours, not days' },
                    { op: 'commit', branch: '{branch}', label: 'Quick change', key: '1', description: 'Small, focused change — rename internal API method for clarity, update 3 call sites and their tests' },
                    { op: 'merge', fromBranch: '{branch}', toBranch: 'main', label: 'Merge to main', key: '2', description: 'Merge {branch} back to trunk within hours — branch lifetime kept under 1 day as per trunk-based rules' },
                    { op: 'delete-branch', branch: '{branch}', key: '3', description: 'Delete short-lived branch immediately after merge — no long-lived branches allowed in trunk-based development' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '4', description: 'Trunk deployed to production — change is live, continuous deployment handles the rest automatically' }
                ]
            },

            /* A flag is switched at run time: steps 4 and 5 are neither commits nor deployments */
            flags: {
                request: 'Trunk-Based: Feature Flags',
                lanes: ['main'],
                steps: [
                    { op: 'commit', branch: 'main', label: 'Add flag: dark-mode', key: '0', description: 'Feature flag added to configuration (disabled by default)' },
                    { op: 'commit', branch: 'main', label: 'Implement behind flag', key: '1', description: 'Dark-mode feature code committed, hidden behind flag' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '2', description: 'Code deployed — feature invisible to users (flag off)' },
                    { op: 'badge', branch: 'main', label: 'Flag 10%', color: '#f9e2af', key: '3', description: 'Gradual rollout — flag enabled for 10% of users at run time, no commit and no deploy' },
                    { op: 'badge', branch: 'main', label: 'Flag 100%', color: '#a6e3a1', key: '4', description: 'Full rollout — flag enabled for all users, still the same build' },
                    { op: 'commit', branch: 'main', label: 'Remove flag code', key: '5', description: 'Flag and conditional logic removed — feature is permanent' },
                    { op: 'deploy', branch: 'main', envName: 'production', key: '6', description: 'Clean codebase deployed without feature flag overhead' }
                ]
            }
        },

        details: {
            direct: details,
            'short-lived': Object.assign({}, details, {
                principles: ['Everyone commits to trunk (main)'].concat(details.principles.slice(1))
            }),
            flags: details
        }
    });
})();
