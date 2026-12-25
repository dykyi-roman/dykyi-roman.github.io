/* ===== Release Branching =====
 * Main keeps moving while a release stabilizes, so a version is tagged on its release branch:
 * a tag on main after the merge would also cover the unreleased work. */

GFV.defineFlow('release', {
    modes: [
        { id: 'create', label: 'Create Release', desc: 'Develop on main, branch release/1.0 for stabilization, fix bugs, tag the release, merge back, and clean up. The release branch isolates stabilization from ongoing feature work.' },
        { id: 'patch', label: 'Patch Release', desc: 'Start from a tagged release, create a release branch for a targeted patch fix, tag the patch version, merge back into main, and clean up.' },
        { id: 'parallel', label: 'Parallel Releases', desc: 'Maintain two release branches simultaneously from main. Each release stabilizes independently, merges and tags on its own schedule.' }
    ],

    branchRules: [
        { from: 'main', to: 'release/*', allowed: true, key: 'stabilization', note: 'branch off for stabilization' },
        { from: 'release/*', to: 'main', allowed: true, key: 'merge_after_release', note: 'merge back after release' },
        { from: 'release/*', to: 'release/*', allowed: false, key: 'fixes_through_main', note: 'fixes go through main' },
        { from: 'Direct commit', to: 'main', allowed: true, key: 'development', note: 'new features and development' }
    ],

    scenarios: {
        create: {
            request: 'Release Branching: Create Release',
            lanes: ['main', 'release/1.0'],
            steps: [
                { op: 'commit', branch: 'main', label: 'feat-1', key: '0', description: 'User dashboard feature merged to main — includes widgets, charts, and real-time notifications' },
                { op: 'commit', branch: 'main', label: 'feat-2', key: '1', description: 'API rate limiting feature merged to main — enough features accumulated, time to prepare a release' },
                { op: 'branch', fromBranch: 'main', branch: 'release/1.0', key: '2', description: 'Create release/1.0 from main — entering feature freeze, only bug fixes and stabilization from here' },
                { op: 'commit', branch: 'release/1.0', label: 'stabilize', key: '3', description: 'Stabilize release candidate — update dependencies, run performance benchmarks, verify database migrations' },
                { op: 'commit', branch: 'main', label: 'feat-3', key: 'main_moves', description: 'The next feature lands on main — it waits for the following release and does not get into 1.0' },
                { op: 'commit', branch: 'release/1.0', label: 'fix', key: '4', description: 'Fix edge case found during QA — dashboard widget crashes when user has no historical data' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0', key: '6', description: 'Tag v1.0 on the release branch — this exact commit is the official production-ready release, without feat-3' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'main', label: 'merge', key: '5', description: 'Merge release/1.0 back into main — stabilization fixes are now part of the mainline codebase' },
                { op: 'delete-branch', branch: 'release/1.0', label: 'cleanup', key: '7', description: 'Delete release/1.0 branch — release shipped, branch served its stabilization purpose' }
            ]
        },

        patch: {
            request: 'Release Branching: Patch Release',
            lanes: ['main', 'release/1.0'],
            steps: [
                { op: 'tag', branch: 'main', tagName: 'v1.0', key: '1', description: 'Tag v1.0 marks the version running in production — customers have reported a bug in it' },
                { op: 'commit', branch: 'main', label: 'feat-next', key: 'main_moves', description: 'Main has already moved on — unreleased work must not get into the patch' },
                { op: 'branch', fromBranch: 'main', fromTag: 'v1.0', branch: 'release/1.0', key: '2', description: 'Create release/1.0 from the v1.0 tag — isolating the patch work from any new development on main' },
                { op: 'commit', branch: 'release/1.0', label: 'patch-fix', key: '3', description: 'Apply targeted patch fix — correct currency rounding error causing incorrect invoice totals for EUR transactions' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0.1', key: '5', description: 'Tag patch release v1.0.1 on the release branch — v1.0 plus the targeted fix, a semantic versioning patch increment' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'main', label: 'merge', key: '4', description: 'Merge patch back into main — ensuring the fix is included in all future releases' },
                { op: 'delete-branch', branch: 'release/1.0', label: 'cleanup', key: '6', description: 'Delete release/1.0 branch — patch delivered, branch no longer needed' }
            ]
        },

        parallel: {
            request: 'Release Branching: Parallel Releases',
            lanes: ['main', 'release/1.0', 'release/2.0'],
            steps: [
                { op: 'commit', branch: 'main', label: 'feat-1', key: '0', description: 'Core API refactoring committed to main — laying groundwork for both v1.0 and v2.0 releases' },
                { op: 'commit', branch: 'main', label: 'feat-2', key: '1', description: 'Authentication module committed to main — shared across both upcoming release versions' },
                { op: 'branch', fromBranch: 'main', branch: 'release/1.0', key: '2', description: 'Create release/1.0 from main — v1.0 enters stabilization while v2.0 features continue on main' },
                { op: 'commit', branch: 'release/1.0', label: 'stabilize', key: '3', description: 'Stabilize release/1.0 — fix flaky tests, update documentation, finalize configuration defaults' },
                { op: 'commit', branch: 'main', label: 'feat-3', key: '4', description: 'Advanced analytics feature committed to main — this is v2.0-only functionality, not part of v1.0' },
                { op: 'branch', fromBranch: 'main', branch: 'release/2.0', key: '5', description: 'Create release/2.0 from main — now two releases stabilize in parallel on independent schedules' },
                { op: 'commit', branch: 'release/2.0', label: 'stabilize', key: '6', description: 'Stabilize release/2.0 — performance tuning for analytics queries, load testing under production data volume' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0', key: '8', description: 'Tag v1.0 on release/1.0 — first version shipped to customers on the standard tier, without analytics' },
                { op: 'merge', fromBranch: 'release/1.0', toBranch: 'main', label: 'merge', key: '7', description: 'Merge release/1.0 into main — v1.0 stabilization fixes are now part of the mainline' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0', key: '10', description: 'Tag v2.0 on release/2.0 — premium version with analytics shipped to enterprise tier' },
                { op: 'merge', fromBranch: 'release/2.0', toBranch: 'main', label: 'merge', key: '9', description: 'Merge release/2.0 into main — may require conflict resolution if v1.0 stabilization touched the same files' }
            ]
        }
    },

    details: {
        create: {
            principles: [
                'Release branches isolate stabilization work from ongoing development',
                '<code>main</code> continues to receive new features while a release stabilizes',
                'Bug fixes during stabilization go to the release branch, not directly to <code>main</code>',
                'After merge, the release branch is deleted to keep the repository clean'
            ],
            concepts: [
                { term: 'Release branch', definition: 'A branch created from main to stabilize a specific version before shipping. Only bug fixes and stabilization commits are allowed.' },
                { term: 'Stabilization', definition: 'The process of hardening a release candidate by fixing bugs and running final QA, without new feature work.' },
                { term: 'Version tag', definition: 'A git tag (e.g., v1.0) on the tip of the release branch, set before the merge into main. Marks the exact production-ready commit.' },
                { term: 'Merge back', definition: 'After release, the release branch is merged into main so that stabilization fixes are included in future development.' }
            ],
            tradeoffs: {
                pros: [
                    'Isolates stabilization without blocking new development on main',
                    'Clear release lifecycle: branch, stabilize, tag, delete',
                    'Easy to identify which commits belong to a specific release',
                    'Supports standard semantic versioning workflow'
                ],
                cons: [
                    'Merge conflicts can occur when merging release back into main',
                    'Requires discipline to avoid adding features to the release branch',
                    'Short-lived but adds branching overhead compared to trunk-based development'
                ],
                whenToUse: 'Projects that ship distinct releases with a stabilization phase — mobile apps, libraries, desktop software, and any team that needs a dedicated pre-release hardening period.'
            }
        },
        patch: {
            principles: [
                'Patches are applied to a release branch created from the tagged version',
                'Only targeted bug fixes go into the patch — no new features',
                'The patch version tag (e.g., v1.0.1) is set on the release branch, then the patch is merged back into main',
                'The release branch is deleted after the patch is tagged and merged'
            ],
            concepts: [
                { term: 'Patch', definition: 'A bug fix applied to an existing release after the initial version has shipped. Results in a new patch version tag.' },
                { term: 'Cherry-pick', definition: 'Selectively applying specific commits from one branch to another, often used to port fixes between release branches.' },
                { term: 'Patch tag', definition: 'A version tag (e.g., v1.0.1) applied after a patch fix. Follows semantic versioning for the patch segment.' },
                { term: 'Release branch (patch)', definition: 'A branch recreated from the original release tag specifically to apply and test a patch fix in isolation.' }
            ],
            tradeoffs: {
                pros: [
                    'Targeted fixes without disrupting ongoing development',
                    'Clear audit trail of what changed in each patch',
                    'Semantic versioning makes patch releases easy to track',
                    'Minimal risk — only the specific fix is applied'
                ],
                cons: [
                    'Requires careful cherry-picking or selective merging',
                    'Older releases may diverge significantly from current main',
                    'Multiple patches can create complex merge histories'
                ],
                whenToUse: 'Any versioned software that needs to ship urgent bug fixes for already-released versions — security patches, critical bug fixes, compliance updates.'
            }
        },
        parallel: {
            principles: [
                'Multiple release branches can coexist for parallel version support',
                'Each release branch stabilizes and ships independently',
                'Main continues to receive new features while releases are maintained',
                'Cross-merging between release branches is not allowed — fixes flow through main'
            ],
            concepts: [
                { term: 'Parallel releases', definition: 'Multiple release branches maintained simultaneously for different versions, each with its own stabilization and release cycle.' },
                { term: 'Version isolation', definition: 'Each release branch is isolated from others, ensuring changes in one version do not affect another.' },
                { term: 'Independent tagging', definition: 'Each release branch merges and tags independently — v1.0 and v2.0 can ship on different schedules.' },
                { term: 'Long-term support (LTS)', definition: 'A release branch kept alive for extended maintenance, receiving only critical fixes while newer versions are developed.' }
            ],
            tradeoffs: {
                pros: [
                    'Supports parallel version maintenance for different customers or platforms',
                    'Each release has its own stabilization timeline',
                    'Well-suited for libraries and frameworks with multiple supported versions',
                    'Clear separation between major version lines'
                ],
                cons: [
                    'Increased merge complexity with multiple long-lived branches',
                    'Risk of divergent branches over time',
                    'Requires discipline and tooling to keep releases in sync with main',
                    'Higher maintenance burden for the team'
                ],
                whenToUse: 'Libraries, frameworks, and enterprise software that must maintain multiple major versions simultaneously — e.g., supporting v1.x and v2.x customers in parallel.'
            }
        }
    }
});
