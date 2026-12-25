/* ===== Cherry-pick Flow ===== */

GFV.defineFlow('cherrypick', {
    modes: [
        { id: 'backport', label: 'Backport Fix', desc: 'A bug fix is committed on main and cherry-picked to older release branches. Each release receives a patch tag. This keeps all supported versions in sync without merging entire branches.' },
        { id: 'forward', label: 'Forward Port', desc: 'A fix is committed on an older release branch and cherry-picked forward to main. This ensures urgent fixes land in the current release while preserving the fix in the older version.' },
        { id: 'multi', label: 'Multi-version', desc: 'A security fix is committed on main and cherry-picked to all supported release branches. Each release is tagged independently, enabling parallel version maintenance.' }
    ],

    branchRules: [
        { from: 'main', to: 'release/*', allowed: true, key: 'pick_backport', note: 'cherry-pick (backport)' },
        { from: 'release/*', to: 'main', allowed: true, key: 'pick_forward', note: 'cherry-pick (forward port)' },
        { from: 'release/*', to: 'release/*', allowed: true, key: 'pick_only', note: 'cherry-pick only' },
        { from: 'release/*', to: 'release/*', allowed: false, key: 'no_merge', note: 'never a merge of the whole branch' }
    ],

    scenarios: {
        backport: {
            request: 'Cherry-pick Flow: Backport Fix',
            lanes: ['main', 'release/2.0', 'release/1.0'],
            steps: [
                { op: 'commit', branch: 'main', label: 'v3.0-dev', key: '0', description: 'Active development on main targeting v3.0 — new features being built for the next major release' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0', key: '1', description: 'Release/2.0 is in production — enterprise customers are running this version' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0', key: '2', description: 'Release/1.0 is still supported — legacy customers on LTS contracts depend on this version' },
                { op: 'commit', branch: 'main', label: 'Bug fix', key: '3', description: 'Fix critical memory leak in the connection pool — affects all versions, fixed on main first' },
                { op: 'cherry-pick', fromBranch: 'main', commit: 'Bug fix', toBranch: 'release/2.0', label: 'Bug fix', key: '4', description: 'Cherry-pick the connection pool fix from main to release/2.0 — backporting to currently deployed version' },
                { op: 'cherry-pick', fromBranch: 'main', commit: 'Bug fix', toBranch: 'release/1.0', label: 'Bug fix', key: '5', description: 'Cherry-pick the same fix to release/1.0 — LTS customers also need the memory leak resolved' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0.1', key: '6', description: 'Tag patch release v2.0.1 on release/2.0 — enterprise customers can now upgrade to the patched version' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0.1', key: '7', description: 'Tag patch release v1.0.1 on release/1.0 — LTS customers receive the fix without upgrading major version' },
                { op: 'commit', branch: 'main', label: 'Continue', key: '8', description: 'Development resumes on main — the fix is already integrated here, no additional action needed' }
            ]
        },

        forward: {
            request: 'Cherry-pick Flow: Forward Port',
            lanes: ['main', 'release/2.0'],
            steps: [
                { op: 'commit', branch: 'main', label: 'v3.0-dev', key: '0', description: 'Active v3.0 development on main — new microservices architecture being implemented' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0', key: '1', description: 'Release/2.0 is running in production — serving live customer traffic' },
                { op: 'commit', branch: 'release/2.0', label: 'Fix', key: '2', description: 'URGENT: Fix authentication bypass vulnerability discovered in production — patched directly on release/2.0 for fastest response' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0.1', key: '3', description: 'Tag patch release v2.0.1 — security fix immediately available for production deployment' },
                { op: 'cherry-pick', fromBranch: 'release/2.0', commit: 'Fix', toBranch: 'main', label: 'Fix', key: '4', description: 'Forward-port: cherry-pick the security fix from release/2.0 to main — ensuring v3.0 is not vulnerable' },
                { op: 'commit', branch: 'main', label: 'Continue', key: '5', description: 'Development resumes on main with the security fix included — no regression in the v3.0 codebase' },
                { op: 'tag', branch: 'main', tagName: 'v3.0', key: '6', description: 'Tag next major release v3.0 — includes the forward-ported security fix plus all new v3.0 features' }
            ]
        },

        multi: {
            request: 'Cherry-pick Flow: Multi-version',
            lanes: ['main', 'release/3.0', 'release/2.0', 'release/1.0'],
            steps: [
                { op: 'commit', branch: 'main', label: 'v4.0-dev', key: '0', description: 'Active v4.0 development on main — next-generation platform features in progress' },
                { op: 'tag', branch: 'release/3.0', tagName: 'v3.0', key: '3', description: 'Release/3.0 is the latest major version — enterprise customers are running it in production' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0', key: '1', description: 'Release/2.0 is in production for standard-tier customers — actively supported' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0', key: '2', description: 'Release/1.0 is in LTS mode — critical patches only, legacy customers still on contract' },
                { op: 'commit', branch: 'main', label: 'Security fix', key: '4', description: 'CRITICAL: Fix XSS vulnerability in user-generated content renderer — affects ALL supported versions' },
                { op: 'cherry-pick', fromBranch: 'main', commit: 'Security fix', toBranch: 'release/3.0', label: 'Security fix', key: '5', description: 'Cherry-pick XSS fix to release/3.0 — patching the newest supported version first' },
                { op: 'cherry-pick', fromBranch: 'main', commit: 'Security fix', toBranch: 'release/2.0', label: 'Security fix', key: '6', description: 'Cherry-pick XSS fix to release/2.0 — standard-tier customers need the security patch' },
                { op: 'cherry-pick', fromBranch: 'main', commit: 'Security fix', toBranch: 'release/1.0', label: 'Security fix', key: '7', description: 'Cherry-pick XSS fix to release/1.0 — even LTS versions must receive critical security patches' },
                { op: 'tag', branch: 'release/3.0', tagName: 'v3.0.1', key: '8', description: 'Tag v3.0.1 — enterprise customers can upgrade to the patched version immediately' },
                { op: 'tag', branch: 'release/2.0', tagName: 'v2.0.1', key: '9', description: 'Tag v2.0.1 — standard-tier patch release with the XSS vulnerability resolved' },
                { op: 'tag', branch: 'release/1.0', tagName: 'v1.0.1', key: '10', description: 'Tag v1.0.1 — LTS patch release, maintaining security compliance for legacy deployments' },
                { op: 'commit', branch: 'main', label: 'Continue', key: '11', description: 'Development resumes on main — all 3 supported versions are now patched against the vulnerability' }
            ]
        }
    },

    details: {
        backport: {
            principles: [
                'Fix once in main, cherry-pick to all supported release branches',
                'Backport critical fixes to older versions still in production',
                'Maintain multiple release versions independently',
                'Each release branch receives its own patch tag after cherry-pick'
            ],
            concepts: [
                { term: 'Cherry-pick', definition: 'Apply a specific commit from one branch to another without merging the entire branch history. Creates a new commit with the same changes.' },
                { term: 'Backport', definition: 'Porting a fix from a newer version (main) to an older supported release branch. Ensures older versions receive critical patches.' },
                { term: 'Patch Tag', definition: 'A version tag (e.g., v1.0.1) applied to a release branch after a cherry-picked fix. Marks a point-release for that version.' }
            ],
            tradeoffs: {
                pros: [
                    'Targeted fixes with minimal risk to each release',
                    'Each version stays isolated — no unintended changes leak across',
                    'Clear patch history per release via tags',
                    'Fix is authored and tested once on main'
                ],
                cons: [
                    'Easy to miss a cherry-pick to one of several release branches',
                    'Cherry-picked commits create divergent history across branches',
                    'Manual tracking required to know which fixes reached which releases'
                ],
                whenToUse: 'Libraries and frameworks with multiple supported versions, long-term support (LTS) releases, and products running different versions in production simultaneously.'
            }
        },
        forward: {
            principles: [
                'Fix urgent issues directly on the affected release branch',
                'Forward port the fix to main so it is included in future releases',
                'Tag the release branch immediately for rapid deployment',
                'Keep main up to date with all production fixes'
            ],
            concepts: [
                { term: 'Forward Port', definition: 'Cherry-picking a fix from an older release branch into main or a newer branch. Ensures the fix is not lost in future versions.' },
                { term: 'Release Tag', definition: 'A tag applied to the release branch after the fix, enabling immediate deployment of the patched version.' },
                { term: 'Cherry-pick to main', definition: 'Applying the release fix commit to main so that the next major version includes the same fix.' }
            ],
            tradeoffs: {
                pros: [
                    'Urgent fix lands on the affected version immediately',
                    'Main stays synchronized with production fixes',
                    'No need to wait for a full release cycle to fix older versions',
                    'Version isolation — fix does not pull in unreleased features'
                ],
                cons: [
                    'Risk of forgetting to forward port the fix',
                    'Cherry-pick may conflict with newer code on main',
                    'Divergent commit history between release and main'
                ],
                whenToUse: 'When a critical bug is found in a deployed release and the fix must ship immediately, while also ensuring main does not regress in future releases.'
            }
        },
        multi: {
            principles: [
                'Fix security issues once on main, propagate to all supported versions',
                'Cherry-pick to every active release branch systematically',
                'Tag each release independently after applying the fix',
                'Maintain a clear record of which versions received the patch'
            ],
            concepts: [
                { term: 'Multi-version Support', definition: 'Maintaining multiple release branches in parallel, each receiving critical fixes independently via cherry-pick.' },
                { term: 'Security Fix Propagation', definition: 'Systematically cherry-picking a security patch from main to all supported release branches to close vulnerabilities across versions.' },
                { term: 'Release Matrix', definition: 'The set of currently supported release branches. Each must be evaluated for cherry-pick applicability when a fix lands on main.' }
            ],
            tradeoffs: {
                pros: [
                    'All supported versions patched consistently',
                    'Each version tagged and deployable independently',
                    'Minimal risk — only the specific fix is applied',
                    'Clear audit trail of security patches per version'
                ],
                cons: [
                    'Scales poorly as the number of supported versions grows',
                    'Cherry-pick conflicts increase with version divergence',
                    'Requires tooling or discipline to track propagation status'
                ],
                whenToUse: 'Open-source libraries with multiple active major versions, enterprise software with contractual LTS obligations, and any system where multiple production versions must be patched simultaneously.'
            }
        }
    }
});
