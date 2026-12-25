/* ===== Forking Workflow ===== */

GFV.defineFlow('forking', {
    modes: [
        { id: 'contribute', label: 'Fork + PR', desc: 'Fork upstream, sync origin, create feature branch, commit, open PR to upstream, merge, sync back, clean up.' },
        { id: 'sync', label: 'Sync Fork', desc: 'Upstream advances while fork is outdated, then contributor syncs fork with upstream.' },
        { id: 'review', label: 'Maintainer Review', desc: 'Contributor opens PR from fork, maintainer reviews with comments, contributor updates, maintainer merges, contributor syncs.' }
    ],

    branchRules: [
        { from: 'feature/*', to: 'origin/feature/*', allowed: true, key: 'push_to_fork', note: 'push to your own fork' },
        { from: 'origin/feature/*', to: 'upstream/main', allowed: true, key: 'via_pr', note: 'via Pull Request' },
        { from: 'upstream/main', to: 'origin/main', allowed: true, key: 'sync_fork', note: 'sync the fork' },
        { from: 'Direct push', to: 'upstream/main', allowed: false, key: 'contributors', note: 'forbidden for contributors' }
    ],

    scenarios: {
        contribute: {
            request: 'Forking Workflow: Fork + PR',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['upstream/main', 'origin/main', 'origin/{branch}', '{branch}'],
            zones: {
                separators: [{ below: 'upstream/main', label: 'Fork boundary' }],
                labels: [
                    { branch: 'upstream/main', label: 'GitHub (upstream)' },
                    { branch: 'origin/main', label: 'GitHub (fork)' },
                    { branch: 'origin/{branch}', label: 'GitHub (fork)' },
                    { branch: '{branch}', label: 'Local' }
                ]
            },
            steps: [
                { op: 'tag', branch: 'upstream/main', tagName: 'v1.0', key: '0', description: 'Upstream repository has existing commits — this is the original project owned by maintainers' },
                { op: 'fork', fromBranch: 'upstream/main', toBranch: 'origin/main', label: 'Fork', key: '1', description: 'Fork the upstream repo on GitHub — creating a personal copy under the contributor\'s account' },
                { op: 'commit', branch: 'upstream/main', label: 'feat-A', key: 'upstream_moves', description: 'Another contribution is merged into upstream — the fork is now one commit behind' },
                { op: 'ff', fromBranch: 'upstream/main', toBranch: 'origin/main', label: 'sync', key: '2', description: 'Sync personal fork with upstream (git fetch upstream && git merge upstream/main) — a fast-forward, ensuring fork is up to date before starting work' },
                { op: 'branch', fromBranch: 'origin/main', branch: '{branch}', key: '3', description: 'Create {branch} from origin/main — working in the contributor\'s own fork, not the upstream repo' },
                { op: 'commit', branch: '{branch}', label: 'impl-1', key: '4', description: 'First commit: add input validation for the search query parameter — preventing SQL injection' },
                { op: 'commit', branch: '{branch}', label: 'impl-2', key: '5', description: 'Second commit: add unit tests for the new validation logic and update API documentation' },
                { op: 'push', branch: '{branch}', toBranch: 'origin/{branch}', label: 'push', key: '6', description: 'Push feature branch to the fork (git push origin {branch}) — making commits available for PR, origin/main stays untouched' },
                { op: 'pr', fromBranch: 'origin/{branch}', toBranch: 'upstream/main', label: 'PR #1', key: '7', description: 'Open cross-repo PR: {branch} → upstream/main — proposing the contribution for maintainer review' },
                { op: 'merge', fromBranch: 'origin/{branch}', toBranch: 'upstream/main', label: 'merge', note: { text: '\uD83D\uDD11 Maintainer', branch: 'upstream/main' }, key: '8', description: 'Maintainer reviews, approves, and merges the PR into upstream/main — contribution accepted' },
                { op: 'ff', fromBranch: 'upstream/main', toBranch: 'origin/main', label: 'sync', key: '9', description: 'Sync origin/main with upstream (git pull upstream main) — pulling back the merged contribution plus any other new commits' },
                { op: 'delete-branch', branch: 'origin/{branch}', label: 'cleanup', key: '10', description: 'Delete {branch} from the fork (git push origin --delete) — contribution merged, keeping the fork clean for the next task' },
                { op: 'delete-branch', branch: '{branch}', label: 'cleanup', key: 'cleanup_local', description: 'Delete the local {branch} (git branch -d) — a remote deletion does not touch it' }
            ]
        },

        sync: {
            request: 'Forking Workflow: Sync Fork',
            lanes: ['upstream/main', 'origin/main'],
            zones: { separators: [{ below: 'upstream/main', label: 'Fork boundary' }] },
            steps: [
                { op: 'commit', branch: 'upstream/main', label: 'feat-A', key: '0', description: 'New feature merged to upstream by another contributor — upstream advances' },
                { op: 'commit', branch: 'upstream/main', label: 'fix-B', note: { text: '2 commits behind', branch: 'origin/main' }, key: '1', description: 'Bug fix merged to upstream — fork is now 2 commits behind' },
                { op: 'ff', fromBranch: 'upstream/main', toBranch: 'origin/main', label: 'sync', key: '2', description: 'Fetch upstream and merge into fork (git fetch upstream && git merge upstream/main) — or use GitHub "Sync fork" button. The fork has no commits of its own on main, so this is a fast-forward' },
                { op: 'badge', branch: 'origin/main', label: 'up to date', color: '#a6e3a1', key: '3', description: 'Origin/main is now in sync with upstream — safe to create new feature branches' }
            ]
        },

        review: {
            request: 'Forking Workflow: Maintainer Review',
            vars: function() { return { branch: 'feature/' + GFV.jira() }; },
            lanes: ['upstream/main', 'origin/main', 'origin/{branch}'],
            zones: { separators: [{ below: 'upstream/main', label: 'Fork boundary' }] },
            steps: [
                { op: 'branch', fromBranch: 'origin/main', branch: 'origin/{branch}', key: 'branch', description: 'Contributor creates {branch} in the fork — origin/main stays a clean copy of upstream' },
                { op: 'commit', branch: 'origin/{branch}', label: 'contrib', key: '0', description: 'Contributor implements a new CSV export feature on their fork — ready for upstream review' },
                { op: 'pr', fromBranch: 'origin/{branch}', toBranch: 'upstream/main', label: 'PR #1', key: '1', description: 'Open PR: {branch} → upstream/main — proposing the CSV export feature for inclusion in the project' },
                { op: 'badge', branch: 'upstream/main', label: 'changes requested', color: '#f38ba8', key: '2', description: 'Maintainer requests changes: add error handling for large files and improve column header naming' },
                { op: 'commit', branch: 'origin/{branch}', label: 'review-fix', key: '3', description: 'Push review fixes to the same branch — added file size limit check and renamed headers to match project conventions' },
                { op: 'pr', update: true, fromBranch: 'origin/{branch}', toBranch: 'upstream/main', label: 'PR #1 (updated)', key: '4', description: 'PR automatically updated with the new commit — maintainer can see the addressed feedback' },
                { op: 'merge', fromBranch: 'origin/{branch}', toBranch: 'upstream/main', label: 'merge', key: '5', description: 'Maintainer approves the updated PR and merges into upstream — contribution accepted after review cycle' },
                { op: 'ff', fromBranch: 'upstream/main', toBranch: 'origin/main', label: 'sync', key: '6', description: 'Contributor syncs fork with upstream after merge — pulling back the merged contribution and any other recent changes' },
                { op: 'delete-branch', branch: 'origin/{branch}', label: 'cleanup', key: 'cleanup', description: 'Delete {branch} from the fork — the contribution now lives in upstream' }
            ]
        }
    },

    details: {
        contribute: {
            principles: [
                'Contributors don\'t have write access to the upstream repository',
                'All changes are proposed via fork + Pull Request',
                'Maintainers review and merge contributions into upstream',
                'Contributors must keep their fork in sync with upstream'
            ],
            concepts: [
                { term: 'upstream', definition: 'The original repository owned by the project maintainers' },
                { term: 'origin', definition: 'The contributor\'s personal fork (full copy of the repo)' },
                { term: 'fork', definition: 'A complete copy of a repository under a different owner' },
                { term: 'Pull Request', definition: 'A cross-repo merge request from fork to upstream' },
                { term: 'sync', definition: 'Fetching upstream changes into the fork to stay up to date' }
            ],
            tradeoffs: {
                pros: [
                    'No write access needed to the upstream repo',
                    'Safe for open-source — contributors work in isolation',
                    'Clear ownership and authorship of changes'
                ],
                cons: [
                    'Sync overhead — fork can drift out of date',
                    'PR review bottleneck for maintainers',
                    'More complex workflow compared to shared-repo models'
                ],
                whenToUse: 'Open-source projects, external contributors, environments with untrusted contributors where upstream write access must be restricted.'
            }
        },
        sync: {
            principles: [
                'Forks must be regularly synced with upstream to avoid drift',
                'Use git fetch upstream + merge or rebase to incorporate changes',
                'Resolve conflicts locally before pushing to origin',
                'Sync before starting any new feature branch'
            ],
            concepts: [
                { term: 'upstream remote', definition: 'A git remote pointing to the original repository' },
                { term: 'fetch', definition: 'Download commits from upstream without merging them' },
                { term: 'merge upstream', definition: 'Integrate upstream changes into the local fork branch' },
                { term: 'drift', definition: 'Divergence between fork and upstream over time' }
            ],
            tradeoffs: {
                pros: [
                    'Keeps fork up to date and reduces merge conflicts',
                    'Ensures feature branches start from latest upstream state',
                    'Prevents large, painful merges later'
                ],
                cons: [
                    'Requires manual effort to sync regularly',
                    'Merge conflicts may arise during sync',
                    'Contributors must understand multiple remotes'
                ],
                whenToUse: 'Whenever contributing to an active upstream repository where new commits land frequently.'
            }
        },
        review: {
            principles: [
                'Maintainers gate all changes via code review before merging',
                'Contributors address review feedback by pushing new commits to the PR',
                'PRs are the single entry point for changes into upstream',
                'After merge, contributors sync their fork to stay current'
            ],
            concepts: [
                { term: 'code review', definition: 'Maintainer inspection of proposed changes before merge' },
                { term: 'review comments', definition: 'Feedback left on specific lines or overall PR by reviewers' },
                { term: 'PR update', definition: 'Pushing additional commits to an open PR to address feedback' },
                { term: 'approval', definition: 'Maintainer sign-off indicating the PR is ready to merge' }
            ],
            tradeoffs: {
                pros: [
                    'Ensures code quality through maintainer oversight',
                    'Knowledge sharing between contributor and maintainer',
                    'Catches bugs and design issues before they reach upstream'
                ],
                cons: [
                    'Review turnaround can slow down contribution velocity',
                    'Maintainer bandwidth becomes a bottleneck',
                    'Back-and-forth cycles can be frustrating for contributors'
                ],
                whenToUse: 'All open-source projects and any team where code quality gates and maintainer approval are required before merging.'
            }
        }
    }
});
