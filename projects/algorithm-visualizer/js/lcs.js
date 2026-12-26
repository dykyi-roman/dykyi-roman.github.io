/* ===== Longest Common Subsequence ===== */

AV['lcs'] = { name: 'LCS' };

AV['lcs'].modes = [
    { id: 'tabulation', label: 'Tabulation', desc: 'Longest Common Subsequence, bottom-up: dp[i][j] is the length of the longest sequence of chars that the first i chars of s1 and the first j chars of s2 have in common, in the same order but not necessarily side by side. A traceback from the last cell reads the subsequence itself.' }
];

AV['lcs'].depRules = [
    { name: 'Time', role: 'O(m · n) — every cell is computed once', type: 'info' },
    { name: 'Space', role: 'O(m · n) — the full table; two rows are enough for the length alone', type: 'info' },
    { name: 'Order of the Chars', role: 'Kept — but they need not stand side by side', type: 'info' },
    { name: 'Unique Answer', role: 'No — there can be several subsequences of the same length', type: 'info' },
    { name: 'Traceback', role: 'O(m + n) — restores the subsequence', type: 'good' },
    { name: 'Best Case', role: 'O(m · n) — same as worst (no early exit)', type: 'bad' }
];

AV['lcs'].details = {
    tabulation: {
        principles: [
            'Base cases: an empty string has nothing in common with any other, so row 0 and column 0 are zeros',
            'If s1[i−1] == s2[j−1], the char joins the subsequence: dp[i][j] = dp[i−1][j−1] + 1',
            'Otherwise one of the two chars is dropped: dp[i][j] = max(dp[i−1][j], dp[i][j−1])',
            'The length of the answer is in the last cell, dp[m][n]',
            'Traceback from dp[m][n]: every diagonal move ↖ gives one char of the subsequence, the last one first'
        ],
        concepts: [
            { term: 'Subsequence', definition: 'What is left of a string after some chars are removed: the order stays, gaps are allowed. “ACE” is a subsequence of “ABCDE”. A substring, by contrast, has no gaps.' },
            { term: 'Optimal Substructure', definition: 'The answer for two strings is built from the answers for the same strings without their last chars, so every cell needs only its three neighbors.' },
            { term: 'Match', definition: 'When the last chars are the same, taking both is never worse than dropping one of them. That is why the diagonal value plus one is always right.' },
            { term: 'Several Answers', definition: 'When the values above and on the left are equal, either way leads to an answer of the same length. Here the traceback goes up in such a case.' },
            { term: 'LCS and Edit Distance', definition: 'If only insertions and deletions are allowed, the edit distance is m + n − 2 · LCS. This is how diff finds the smallest set of changed lines.' }
        ],
        tradeoffs: {
            pros: [
                'Always finds the longest common subsequence',
                'The traceback gives the subsequence itself, not just its length',
                'Works for any sequences: chars, lines of a file, DNA bases',
                'Predictable time: only the lengths matter'
            ],
            cons: [
                'O(m · n) time and memory are too much for very long sequences',
                'No early exit: the whole table is filled even for equal strings',
                'Finds one of the possible answers, not all of them',
                'Two rows save memory, but then the subsequence cannot be restored directly'
            ],
            whenToUse: 'Use LCS to compare versions of a text (diff, git), to align DNA sequences and to measure how similar two sequences are. For long and nearly equal files Myers’ algorithm is much faster; to save memory use Hirschberg’s algorithm.'
        }
    }
};

(function() {
    'use strict';

    var SAMPLES = [
        { s1: 'ABCBDAB', s2: 'BDCABA' },
        { s1: 'AGGTAB', s2: 'GXTXAYB' },
        { s1: 'STONE', s2: 'LONGEST' },
        { s1: 'NATURE', s2: 'NURTURE' },
        { s1: 'GATTACA', s2: 'TAGACCA' }
    ];

    /* Where the value of a cell comes from */
    var ARROWS = { match: '↖', up: '↑', left: '←' };

    /* ===== Steps ===== */
    AV.defineSteps({
        LCS_FILL: {
            label: 'FILL', stat: 'cells_filled', pace: 0.8,
            say: function(step) {
                return step.op === 'match'
                    ? ['av.log.lcs_fill_match', 'dp[{i}][{j}] = ↖ {diag} + 1 = {value}']
                    : ['av.log.lcs_fill_max', 'dp[{i}][{j}] = max(↑ {up}, ← {left}) = {value}'];
            },
            apply: function(frame, step) {
                AV.setCell(frame, step, 'computed');
                frame.now.cells = AV.mark(step.op === 'match'
                    ? [AV.cellId(step.i - 1, step.j - 1)]
                    : [AV.cellId(step.i - 1, step.j), AV.cellId(step.i, step.j - 1)], 'reading');
            }
        },

        LCS_RESULT: {
            label: 'RESULT',
            say: ['av.log.lcs_result', 'The length of the longest common subsequence is {value}'],
            apply: function(frame, step) { AV.setCell(frame, step, 'result'); }
        },

        /* From (i, j) to the cell that its value was made of; lcs is what has been read so far */
        LCS_TRACE: {
            label: 'PATH', pace: 0.7,
            say: function(step) {
                return {
                    match: ['av.log.lcs_trace_match', '({i},{j}) ↖ “{c1}” is in both strings: take it'],
                    up: ['av.log.lcs_trace_up', '({i},{j}) ↑ drop “{c1}” of the first string'],
                    left: ['av.log.lcs_trace_left', '({i},{j}) ← drop “{c2}” of the second string']
                }[step.op];
            },
            apply: function(frame, step) {
                var id = AV.cellId(step.i, step.j);
                frame.at = { i: step.i, j: step.j };
                frame.arrows[id] = ARROWS[step.op];
                if (step.op === 'match') {
                    frame.heads.rows[step.i] = true;
                    frame.heads.columns[step.j] = true;
                }
                if (frame.states[id] !== 'result') frame.states[id] = step.op === 'match' ? 'match' : 'path';
                frame.lcs = step.lcs;
            }
        },

        LCS_STRING: {
            label: 'RESULT',
            say: function(step) {
                return step.lcs
                    ? ['av.log.lcs_string', 'One of the longest common subsequences: “{lcs}”']
                    : ['av.log.lcs_empty', 'The strings have no chars in common'];
            }
        }
    });

    AV['lcs'].tabulation = {
        view: [
            AV.parts.row([
                AV.parts.twoStrings,
                AV.parts.note('av.lcs.label', 'LCS:', function(frame) { return frame.lcs || '—'; })
            ]),
            AV.parts.table(AV.stringHeads)
        ],
        stats: ['cells_filled', 'char_compares'],
        legend: [
            { swatch: 'dp-base', key: 'lev_base', text: 'Base case' },
            { swatch: 'dp-reading', key: 'lev_reading', text: 'Reading neighbors' },
            { swatch: 'dp-computing', key: 'lev_computing', text: 'Computing' },
            { swatch: 'dp-computed', key: 'lev_computed', text: 'Computed' },
            { swatch: 'dp-result', key: 'lcs_length', text: 'Length of the LCS' },
            { swatch: 'dp-match', key: 'lcs_char', text: 'Char of the LCS' },
            { swatch: 'dp-path', key: 'way_back', text: 'Way Back' }
        ],

        say: {
            TABLE_ZERO: ['av.log.lcs_zero', 'Row 0 and column 0 are zeros: an empty string has nothing in common with any other']
        },

        data: function(old) { return AV.sample(SAMPLES, old, 's1'); },

        frame: function(data) {
            return Object.assign(AV.tableFrame(data.s1.length, data.s2.length), { lcs: '' });
        },

        steps: function(data) {
            var s1 = data.s1, s2 = data.s2;
            var dp = AV.range(0, s1.length).map(function() {
                return AV.range(0, s2.length).map(function() { return 0; });
            });
            var ops = {};
            var steps = [{ type: 'TABLE_ZERO' }];

            AV.range(1, s1.length).forEach(function(i) {
                AV.range(1, s2.length).forEach(function(j) {
                    var up = dp[i - 1][j], left = dp[i][j - 1], diag = dp[i - 1][j - 1];
                    var op = s1[i - 1] === s2[j - 1] ? 'match' : up >= left ? 'up' : 'left';
                    var cell = {
                        i: i, j: j, c1: s1[i - 1], c2: s2[j - 1], up: up, left: left, diag: diag,
                        op: op, value: op === 'match' ? diag + 1 : Math.max(up, left)
                    };
                    dp[i][j] = cell.value;
                    ops[AV.cellId(i, j)] = op;
                    steps.push(Object.assign({ type: 'TABLE_COMPARE' }, cell), Object.assign({ type: 'LCS_FILL' }, cell));
                });
            });

            var i = s1.length, j = s2.length, lcs = '';
            steps.push({ type: 'LCS_RESULT', i: i, j: j, value: dp[i][j] });
            while (i > 0 && j > 0) {
                var op = ops[AV.cellId(i, j)];
                if (op === 'match') lcs = s1[i - 1] + lcs;
                steps.push({ type: 'LCS_TRACE', i: i, j: j, op: op, c1: s1[i - 1], c2: s2[j - 1], lcs: lcs });
                if (op !== 'left') i--;
                if (op !== 'up') j--;
            }
            steps.push({ type: 'LCS_STRING', lcs: lcs }, { type: 'DONE' });
            return steps;
        }
    };
})();
