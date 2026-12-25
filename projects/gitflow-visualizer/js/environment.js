/* ===== Environment Branching ===== */

GFV.defineFlow('environment', {
    modes: [
        { id: 'promote', label: 'Full Promotion', desc: 'Code promotes forward through environment branches: develop to qa to staging to production. Each environment has its own long-lived branch. Deployments happen when code is merged into an environment branch.' },
        { id: 'hotfix', label: 'Production Hotfix', desc: 'An emergency fix is committed directly to the production branch, deployed immediately, then synced back to develop so future promotions include the fix.' },
        { id: 'rollback', label: 'Rollback', desc: 'A bad deployment to production is reverted by applying a revert commit on the production branch, redeploying the previous known-good state, and tagging the rollback.' }
    ],

    branchRules: [
        { from: 'develop', to: 'qa', allowed: true },
        { from: 'qa', to: 'staging', allowed: true },
        { from: 'staging', to: 'production', allowed: true },
        { from: 'production', to: 'develop', allowed: true, key: 'sync_only', note: 'hotfix or revert sync only' },
        { from: 'production', to: 'staging', allowed: false },
        { from: 'qa', to: 'develop', allowed: false }
    ],

    scenarios: {
        promote: {
            request: 'Full Promotion: develop → qa → staging → production',
            lanes: ['develop', 'qa', 'staging', 'production'],
            steps: [
                { op: 'commit', branch: 'develop', label: 'Feature A', key: '0', description: 'New user notifications feature committed to develop — ready to begin the promotion pipeline' },
                { op: 'commit', branch: 'develop', label: 'Feature B', key: '1', description: 'Database query optimizer committed to develop — two features batched for downstream promotion' },
                { op: 'merge', fromBranch: 'develop', toBranch: 'qa', label: 'Promote', key: '2', description: 'Promote develop to QA — merging 2 features into the QA branch for automated and manual testing' },
                { op: 'deploy', branch: 'qa', envName: 'QA', key: '3', description: 'Deploy to QA environment — running full regression suite, API contract tests, and manual exploratory testing' },
                { op: 'merge', fromBranch: 'qa', toBranch: 'staging', label: 'Promote', key: '4', description: 'Promote QA to staging — all QA tests pass, moving to pre-production for final validation with production-like data' },
                { op: 'deploy', branch: 'staging', envName: 'Staging', key: '5', description: 'Deploy to staging environment — running load tests and verifying with production database snapshot' },
                { op: 'merge', fromBranch: 'staging', toBranch: 'production', label: 'Release', key: '6', description: 'Promote staging to production — all environments validated, final approval received from release manager' },
                { op: 'tag', branch: 'production', tagName: 'v2.0', key: '7', description: 'Tag production release v2.0 — marking the auditable deployment point before going live' },
                { op: 'deploy', branch: 'production', envName: 'Production', key: '8', description: 'Deploy tagged v2.0 to production — both features are now live for all end users' }
            ]
        },

        hotfix: {
            request: 'Production Hotfix: emergency fix on production',
            lanes: ['production', 'develop'],
            steps: [
                { op: 'tag', branch: 'production', tagName: 'v2.0', key: '0', description: 'Production is running v2.0 — stable release serving live customer traffic' },
                { op: 'commit', branch: 'develop', label: 'WIP', key: '1', description: 'Normal development continues on develop — team is working on v2.1 features' },
                { op: 'commit', branch: 'production', label: 'Emergency fix', key: '2', description: 'EMERGENCY: Apply fix directly on production — critical data corruption bug causing incorrect user balances' },
                { op: 'tag', branch: 'production', tagName: 'v2.0.1', key: '3', description: 'Tag hotfix release v2.0.1 — documenting the emergency patch for audit trail and rollback reference' },
                { op: 'deploy', branch: 'production', envName: 'Production', key: '4', description: 'Deploy tagged v2.0.1 to production — bypassing QA and staging due to severity, balance corruption stopped' },
                { op: 'merge', fromBranch: 'production', toBranch: 'develop', label: 'Sync fix', key: '5', description: 'Sync hotfix back to develop (backward merge) — ensuring the fix is not lost when the next promotion happens' },
                { op: 'commit', branch: 'develop', label: 'Continue', key: '6', description: 'Development continues on develop with the hotfix included — next promotion will carry the fix forward naturally' }
            ]
        },

        rollback: {
            request: 'Rollback: revert bad deployment on production',
            lanes: ['develop', 'qa', 'staging', 'production'],
            steps: [
                { op: 'tag', branch: 'production', tagName: 'v2.0', key: 'known_good', description: 'Production is running v2.0 — the last known-good release' },
                { op: 'commit', branch: 'develop', label: 'Bad change', key: 'bad_change', description: 'A change with a hidden memory leak is committed to develop — automated tests do not catch it' },
                { op: 'merge', fromBranch: 'develop', toBranch: 'qa', label: 'Promote', key: 'to_qa', description: 'Promote develop to QA — the leak shows only under long load, so regression tests pass' },
                { op: 'merge', fromBranch: 'qa', toBranch: 'staging', label: 'Promote', key: 'to_staging', description: 'Promote QA to staging — the short pre-production check does not reveal the leak either' },
                { op: 'merge', fromBranch: 'staging', toBranch: 'production', label: 'Release', key: '1', description: 'Promote staging to production — the memory leak was not detected during pre-production validation' },
                { op: 'tag', branch: 'production', tagName: 'v2.1', key: 'tag_bad', description: 'Tag v2.1 on production — the release that will have to be rolled back' },
                { op: 'deploy', branch: 'production', envName: 'Production', key: '2', description: 'Deploy to production — within minutes, monitoring alerts fire as memory usage climbs steadily' },
                { op: 'commit', branch: 'production', label: 'Revert', key: '3', description: 'Revert the bad merge on production — git revert creates a new commit that undoes the problematic changes while preserving history' },
                { op: 'tag', branch: 'production', tagName: 'v2.1.1', key: '5', description: 'Tag rollback release v2.1.1 — marking the recovery point for incident report and audit trail' },
                { op: 'deploy', branch: 'production', envName: 'Rollback', key: '4', description: 'Redeploy production with reverted state — service restored to the previous known-good configuration' },
                { op: 'merge', fromBranch: 'production', toBranch: 'develop', label: 'Sync revert', key: '6', description: 'Sync revert commit back to develop — prevents the reverted bug from returning on the next promotion cycle' }
            ]
        }
    },

    details: {
        promote: {
            principles: [
                'Each environment has its own long-lived branch',
                'Code promotes forward only: develop \u2192 qa \u2192 staging \u2192 production',
                'All changes enter through develop \u2014 never commit directly to environment branches',
                'Never merge backward (except hotfix sync from production to develop)',
                'Deploying means merging into the target environment branch',
                'Every promotion is an auditable merge commit'
            ],
            concepts: [
                { term: 'develop', definition: 'Active development branch where new features land. Starting point of the promotion pipeline. All fixes and changes must be committed here first.' },
                { term: 'qa', definition: 'Quality assurance branch. Receives merges from develop only \u2014 never direct commits. If a QA issue is found, the fix goes through develop and is re-promoted.' },
                { term: 'staging', definition: 'Pre-production environment. Receives merges from qa only \u2014 never direct commits. Config changes must flow from develop through the pipeline.' },
                { term: 'production', definition: 'Live environment branch. Only receives merges from staging (or hotfix commits in emergencies).' },
                { term: 'Promotion', definition: 'Forward merge from one environment branch to the next. The mechanism by which code advances toward production.' }
            ],
            tradeoffs: {
                pros: [
                    'Clear mapping between branches and environments',
                    'Full audit trail of what was deployed and when',
                    'Each environment can be inspected independently',
                    'Simple deployment model: merge = deploy'
                ],
                cons: [
                    'Many long-lived branches to maintain',
                    'Complex merges as environments drift apart',
                    'Risk of environment drift if promotions are infrequent',
                    'Overhead of managing promotion pipeline'
                ],
                whenToUse: 'Regulated industries, organizations with multiple deployment environments, teams that require compliance and audit trails for every promotion.'
            }
        },
        hotfix: {
            principles: [
                'Emergency fixes go directly on the production branch',
                'Hotfix is deployed immediately after commit',
                'Production is synced back to develop to propagate the fix',
                'Hotfix sync is the only allowed backward merge',
                'Patch tags mark every hotfix deployment'
            ],
            concepts: [
                { term: 'production', definition: 'Live branch that receives the emergency fix directly, bypassing the normal promotion pipeline.' },
                { term: 'develop', definition: 'Receives a sync merge from production after the hotfix to keep future promotions consistent.' },
                { term: 'Hotfix Sync', definition: 'A backward merge from production to develop. The only exception to the forward-only rule.' }
            ],
            tradeoffs: {
                pros: [
                    'Fastest path to fix a production issue',
                    'Fix is immediately reflected in the live branch',
                    'Sync merge ensures develop stays consistent',
                    'Clear patch versioning via tags'
                ],
                cons: [
                    'Bypasses qa and staging validation',
                    'Risk of introducing regressions without full testing',
                    'Backward merge can cause conflicts on develop',
                    'Requires discipline to limit scope to true emergencies'
                ],
                whenToUse: 'Critical production outages, security vulnerabilities, or data-integrity issues that cannot wait for a full promotion cycle.'
            }
        },
        rollback: {
            principles: [
                'Rollback is a revert commit on the production branch, not a branch reset',
                'The bad deployment is recorded in history, then undone',
                'A new deployment restores the previous known-good state',
                'Rollback tags mark the recovery point',
                'No history rewriting — the audit trail is preserved'
            ],
            concepts: [
                { term: 'staging', definition: 'Source of the bad merge that was promoted to production.' },
                { term: 'production', definition: 'Live branch where the revert commit is applied to undo the bad deployment.' },
                { term: 'Revert Commit', definition: 'A commit that undoes the changes of a previous merge. Preserves full history while restoring the prior state.' }
            ],
            tradeoffs: {
                pros: [
                    'Fast recovery without history rewriting',
                    'Full audit trail of the incident and rollback',
                    'Production history is preserved: a rollback is a new commit, not a rewrite',
                    'Easy to re-promote once the issue is fixed'
                ],
                cons: [
                    'Revert commit adds noise to the git log',
                    'Re-promoting the same code later requires reverting the revert',
                    'Does not address the root cause — only restores state',
                    'Staging and qa branches may still contain the bad code'
                ],
                whenToUse: 'Failed deployments that cause user-facing issues, performance regressions detected after go-live, or any situation requiring immediate rollback to a known-good state.'
            }
        }
    }
});
