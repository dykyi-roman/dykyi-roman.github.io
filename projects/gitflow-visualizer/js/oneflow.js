/* ===== OneFlow (Adam Ruka): https://www.endoflineblog.com/oneflow-a-git-branching-model-and-workflow ===== */

GFV.defineFlow('oneflow', {
    modes: [
        { id: 'release', label: 'Release Branch', desc: 'A release branch is cut from main and stabilized while main moves on. The tip of the branch is tagged, then merged back into main, and the branch is deleted. The tag, not a second long-lived branch, records what was released.' },
        { id: 'hotfix', label: 'Hotfix from Tag', desc: 'A hotfix branch is cut from the latest release tag, so unreleased work on main stays out of the patch. The fix is tagged on the branch, merged back into main, and the branch is deleted.' },
        { id: 'feature', label: 'Feature Rebase', desc: 'A feature branch is created from main, developed in isolation, then rebased onto main and fast-forward merged. This keeps the commit history linear and avoids merge commits.' }
    ],

    branchRules: [
        { from: 'feature/*', to: 'main', allowed: true, key: 'rebase_ff', note: 'rebase, then fast-forward' },
        { from: 'release/*', to: 'main', allowed: true, key: 'tag_then_merge', note: 'tag the tip, then merge' },
        { from: 'hotfix/*', to: 'main', allowed: true, key: 'tag_then_merge', note: 'tag the tip, then merge' },
        { from: 'Release tag', to: 'hotfix/*', allowed: true, key: 'cut_from_tag', note: 'cut from the latest tag' },
        { from: 'feature/*', to: 'release/*', allowed: false, key: 'fixes_only', note: 'a release takes fixes only' }
    ],

    scenarios: {
        release: {
            request: 'OneFlow — Release Branch',
            lanes: ['main', 'release/1.0'],
            steps: [
                { op: 'branch', fromBranch: 'main', branch: 'release/1.0', key: 'branch', description: 'Create release/1.0 from main — entering the stabilization phase for the upcoming release' },
                { op: 'commit', branch: 'release/1.0', label: 'fix: typo', key: 'typo', description: 'Fix typo in API documentation on release branch — minor correction found during final review' },
                { op: 'commit', branch: 'main', label: 'feat: next', key: 'main_moves', description: 'Meanwhile, new feature work lands on main — it belongs to the next release, not to 1.0' },
                { op: 'commit', branch: 'release/1.0', label: 'docs: changelog', key: 'changelog', description: 'Update CHANGELOG.md with v1.0 release notes — documenting all features and fixes included' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0', key: 'tag', description: 'Tag v1.0 on the tip of release/1.0 — exactly the code that was tested, without the new work from main' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'main', label: 'merge', key: 'merge', description: 'Merge release/1.0 into main — stabilization fixes and the tag become part of the main history' },
                { op: 'delete-branch', branch: 'release/1.0', key: 'cleanup', description: 'Delete release/1.0 branch — the tag keeps the release, only main remains as the long-lived branch' }
            ]
        },

        hotfix: {
            request: 'OneFlow — Hotfix from Tag',
            lanes: ['main', 'hotfix/1.0.1'],
            steps: [
                { op: 'tag', branch: 'main', tagName: 'v1.0', key: 'tag_release', description: 'Tag v1.0 marks the release that is running in production' },
                { op: 'commit', branch: 'main', label: 'feat: next', key: 'main_moves', description: 'New feature development continues on main — it is not ready to ship' },
                { op: 'branch', fromBranch: 'main', fromTag: 'v1.0', branch: 'hotfix/1.0.1', key: 'branch', description: 'Create hotfix/1.0.1 from the v1.0 tag, not from the tip of main — the patch must not carry unreleased work' },
                { op: 'commit', branch: 'hotfix/1.0.1', label: 'fix: payment', key: 'fix', description: 'Fix the null pointer exception in the payment module' },
                { op: 'tag', branch: 'hotfix/1.0.1', tagName: 'v1.0.1', key: 'tag_patch', description: 'Tag v1.0.1 on the tip of the hotfix branch — v1.0 plus the fix and nothing else' },
                { op: 'merge', fromBranch: 'hotfix/1.0.1', toBranch: 'main', label: 'merge', key: 'merge', description: 'Merge hotfix/1.0.1 into main — the next release will contain the fix too' },
                { op: 'delete-branch', branch: 'hotfix/1.0.1', key: 'cleanup', description: 'Delete hotfix/1.0.1 branch — the v1.0.1 tag keeps the patch reachable' }
            ]
        },

        feature: {
            request: 'OneFlow — Feature Rebase',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['main', '{branch}'],
            steps: [
                { op: 'branch', fromBranch: 'main', branch: '{branch}', key: '0', description: 'Create {branch} from main — starting isolated feature development' },
                { op: 'commit', branch: '{branch}', label: 'feat: endpoint', key: '1', description: 'Add REST API endpoint for user preferences — GET/PUT /api/v1/users/:id/preferences' },
                { op: 'commit', branch: '{branch}', label: 'test: api', key: '2', description: 'Add API tests covering validation, authorization, and edge cases for the preferences endpoint' },
                { op: 'commit', branch: 'main', label: 'feat: other', key: '3', description: 'Meanwhile, another developer\'s work lands on main — main has moved ahead since we branched' },
                { op: 'rebase', branch: '{branch}', onto: 'main', count: 2, key: '4', description: 'Rebase {branch} onto latest main — our 2 commits are replayed on top of the updated main tip as new commits' },
                { op: 'ff', fromBranch: '{branch}', toBranch: 'main', label: 'ff-merge', key: '5', description: 'Fast-forward main to the tip of {branch} — no merge commit needed thanks to the rebase' },
                { op: 'delete-branch', branch: '{branch}', key: '6', description: 'Delete {branch} branch — feature integrated, keeping a clean linear history on main' }
            ]
        }
    },

    details: {
        release: {
            principles: [
                'Single main branch — the only long-lived branch',
                'No develop branch — simplicity over ceremony',
                'A release branch starts from a commit on main, and main stays open for new work',
                'The release tag is put on the tip of the release branch, before the merge',
                'After the merge the release branch is deleted — the tag remains'
            ],
            concepts: [
                { term: 'main', definition: 'The only long-lived branch; features, releases and hotfixes all end up here' },
                { term: 'release/*', definition: 'Short-lived branch for stabilization; takes only fixes and is merged into main after tagging' },
                { term: 'version tag', definition: 'Names the exact released commit; becomes part of the main history through the merge' },
                { term: 'merge back', definition: 'The merge after the tag that brings the stabilization fixes to main' }
            ],
            tradeoffs: {
                pros: [
                    'Simpler than Classic GitFlow — one long-lived branch instead of two',
                    'New work on main neither blocks a release nor slips into it',
                    'Fewer branches to manage and reason about'
                ],
                cons: [
                    'The latest release is found by its tag, not at the tip of a branch',
                    'The merge back into main may bring conflicts',
                    'Confusing for teams that expect main to hold released code only'
                ],
                whenToUse: 'Teams that ship versioned releases one after another and do not need a separate develop branch.'
            }
        },
        hotfix: {
            principles: [
                'Single main branch — the only long-lived branch',
                'A hotfix branch is cut from the latest release tag, not from the tip of main',
                'The patch is the release plus the fix — nothing unreleased',
                'The patch tag is put on the tip of the hotfix branch, before the merge',
                'The fix is merged into main, so the next release has it too'
            ],
            concepts: [
                { term: 'main', definition: 'The only long-lived branch; may already contain unreleased work' },
                { term: 'hotfix/*', definition: 'Short-lived branch cut from a release tag for one urgent fix' },
                { term: 'release tag', definition: 'The starting point of the hotfix — exactly the code that runs in production' },
                { term: 'patch tag', definition: 'Marks the tip of the hotfix branch as the new version, for example v1.0.1' }
            ],
            tradeoffs: {
                pros: [
                    'A patch can ship while main contains unfinished work',
                    'Production receives the fix and nothing else',
                    'The fix returns to main with a merge and cannot be lost'
                ],
                cons: [
                    'The merge into main may conflict if the same code has changed there',
                    'Built around the latest release — supporting several versions needs extra branches',
                    'Every release must be tagged, or there is nothing to branch from'
                ],
                whenToUse: 'Teams that keep one version in production and must patch it without releasing everything that has landed on main since.'
            }
        },
        feature: {
            principles: [
                'Single main branch — the only long-lived branch',
                'No develop branch — simplicity over ceremony',
                'Feature branches rebase onto main before fast-forward merge',
                'Rebase instead of merge commits — keep history linear',
                'Linear history is the primary goal'
            ],
            concepts: [
                { term: 'main',              definition: 'The only long-lived branch; always deployable' },
                { term: 'feature/*',         definition: 'Short-lived branch for isolated feature development; rebased onto main when complete' },
                { term: 'rebase',            definition: 'Replay commits on top of another branch tip to maintain linear history' },
                { term: 'fast-forward merge', definition: 'Moves branch pointer forward without a merge commit — preserves linear history' }
            ],
            tradeoffs: {
                pros: [
                    'Clean, linear commit history with no merge commits',
                    'Simple mental model — only main and short-lived feature branches',
                    'Easy to bisect and review history'
                ],
                cons: [
                    'Rebase requires discipline and understanding',
                    'Force-push needed after rebase if feature branch was shared',
                    'Harder for beginners compared to merge-based flows'
                ],
                whenToUse: 'Small to medium teams that value a linear commit history and are comfortable with interactive rebase workflows.'
            }
        }
    }
});
