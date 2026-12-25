/* ===== Levenshtein Distance (Edit Distance) ===== */

AV['levenshtein'] = { name: 'Levenshtein' };

AV['levenshtein'].modes = [
    { id: 'tabulation', label: 'Tabulation', desc: 'Bottom-up dynamic programming: builds an (m+1)×(n+1) table where dp[i][j] is the minimum number of single-character insert / delete / replace operations to transform s1[0..i−1] into s2[0..j−1]. After filling the table, a traceback from dp[m][n] reconstructs one optimal edit sequence.' }
];

AV['levenshtein'].depRules = [
    { name: 'Time', role: 'O(m · n) — every cell computed exactly once', type: 'info' },
    { name: 'Space', role: 'O(m · n) — full DP table; two rows, O(min(m, n)), are enough for the distance alone', type: 'info' },
    { name: 'Best Case', role: 'O(m · n) — same as worst (no early exit)', type: 'bad' },
    { name: 'Worst Case', role: 'O(m · n) — the whole table is always filled', type: 'info' },
    { name: 'Operations', role: 'Insert, Delete, Replace (each unit cost)', type: 'info' },
    { name: 'Traceback', role: 'O(m + n) — reconstructs the optimal alignment', type: 'good' }
];

AV['levenshtein'].details = {
    tabulation: {
        principles: [
            'Base cases: dp[0][j] = j (insert j chars), dp[i][0] = i (delete i chars)',
            'For each pair (i, j): if s1[i−1] == s2[j−1] then dp[i][j] = dp[i−1][j−1]',
            'Otherwise dp[i][j] = 1 + min(dp[i−1][j], dp[i][j−1], dp[i−1][j−1])',
            'The three neighbors correspond to delete, insert, replace operations',
            'Final answer dp[m][n] is the minimum edit distance',
            'Traceback from dp[m][n] toward dp[0][0] reconstructs one optimal sequence of edits'
        ],
        concepts: [
            { term: 'Edit Distance', definition: 'The minimum number of single-character operations (insertion, deletion, substitution) required to transform one string into another. Introduced by Vladimir Levenshtein in 1965.' },
            { term: 'Optimal Substructure', definition: 'The distance between s1[0..i−1] and s2[0..j−1] depends only on distances of three smaller subproblems: dp[i−1][j−1], dp[i−1][j], dp[i][j−1]. This recursive structure is what makes DP applicable.' },
            { term: 'Three Neighbors', definition: 'dp[i−1][j] (delete from s1), dp[i][j−1] (insert into s1), and dp[i−1][j−1] (replace or match). If the characters match, the diagonal alone is enough; otherwise the smallest of the three is taken, plus one.' },
            { term: 'Match vs Replace', definition: 'When s1[i−1] equals s2[j−1], the diagonal value is taken without adding a cost (match). Otherwise dp[i−1][j−1] + 1 represents a substitution.' },
            { term: 'Traceback', definition: 'Starting from dp[m][n], at each cell pick a predecessor that produced the current value. The chosen direction reveals which operation was applied: ↖ match/replace, ↑ delete, ← insert.' },
            { term: 'Applications', definition: 'Spell-checkers, fuzzy text search, DNA/protein sequence alignment, diff utilities, OCR error correction, autocomplete suggestions.' }
        ],
        tradeoffs: {
            pros: [
                'Guaranteed optimal — always returns the minimum edit distance',
                'Handles arbitrary alphabets and string lengths',
                'Easy to extend with custom operation costs (weighted Levenshtein)',
                'Traceback recovers the actual edit sequence, not just the distance',
                'Predictable O(m · n) time — no worst-case blow-up'
            ],
            cons: [
                'O(m · n) memory — prohibitive for very long strings',
                'No early termination — entire table is filled even for distant strings',
                'Quadratic time is too slow for strings of length > 10⁴ each',
                'Does not exploit the structure of small distances (e.g., bounded edit distance can use O(k · min(m, n)))',
                'Standard variant ignores transposition (swap of adjacent chars) — see Damerau–Levenshtein'
            ],
            whenToUse: 'Suitable when both strings are short to moderate (typically each up to a few thousand characters), the exact distance is required, and the edit operations themselves are useful (alignment, diff). For threshold-based fuzzy matching prefer bit-parallel methods or bounded variants; for very long sequences prefer Hirschberg’s linear-space algorithm or specialized aligners.'
        }
    }
};

(function() {
    'use strict';

    var SAMPLES = [
        { s1: 'kitten', s2: 'sitting' },
        { s1: 'flaw', s2: 'lawn' },
        { s1: 'gumbo', s2: 'gambol' },
        { s1: 'sunday', s2: 'saturday' },
        { s1: 'horse', s2: 'ros' },
        { s1: 'intention', s2: 'execution' }
    ];

    /* Where the value of a cell comes from */
    var ARROWS = { match: '↖', replace: '↖', delete: '↑', insert: '←' };

    /* ===== Parts of the Picture ===== */
    var FIELDS = [
        { name: 's1', key: 'av.lev.s1_label', text: 'String 1:', type: 'text', max: 20 },
        { name: 's2', key: 'av.lev.s2_label', text: 'String 2:', type: 'text', max: 20 }
    ];

    function readStrings(values) {
        var s1 = values.s1.trim(), s2 = values.s2.trim();
        return s1 && s2 ? { s1: s1, s2: s2, typed: true } : null;
    }

    function cellId(i, j) {
        return i + ',' + j;
    }

    /* dp[i][j] in the row of s1[i - 1] and the column of s2[j - 1]; ε is the empty string before both */
    function matrix(host, data) {
        var grid = AV.el('div', { 'class': 'av-lev-table' });
        var box = AV.el('div', { 'class': 'av-lev', style: '--av-columns: ' + (data.s2.length + 2) }, [grid]);
        host.append(box);

        function add(className, text) {
            var cell = AV.el('span', { 'class': className }, text);
            grid.append(cell);
            return cell;
        }

        function addHead(char) {
            return char === '' ? add('av-lev-head is-empty', 'ε') : add('av-lev-head', char === ' ' ? '␣' : char);
        }

        add('av-lev-head is-empty', '');
        var columns = [''].concat(data.s2.split('')).map(addHead);
        var rows = [''].concat(data.s1.split('')).map(function(char) {
            var head = addHead(char);
            return { head: head, cells: columns.map(function() { return add('av-lev-cell'); }) };
        });

        return function(frame) {
            var now = frame.now.cells || {}, chars = frame.now.chars || {};
            columns.forEach(function(head, j) { head.classList.toggle('is-active', chars.s2 === j - 1); });
            rows.forEach(function(row, i) {
                row.head.classList.toggle('is-active', chars.s1 === i - 1);
                row.cells.forEach(function(cell, j) {
                    var id = cellId(i, j), state = now[id] || frame.states[id];
                    cell.className = 'av-lev-cell' + (state ? ' av-lev-' + state : '');
                    cell.textContent = frame.dp[i][j] === null ? '' : frame.dp[i][j];
                    cell.dataset.arrow = frame.arrows[id] || '';
                });
            });
            var current = rows[frame.at.i].cells[frame.at.j];
            AV.reveal(box, current, current, rows[0].head.offsetWidth);
        };
    }

    /* ===== Steps ===== */
    /* A step has the cell (i, j) and, if it is not a base case, the chars it compares, the values of the
       three neighbors and the operation that gives the smallest value */
    function setCell(frame, step, state) {
        frame.dp[step.i][step.j] = step.value;
        frame.states[cellId(step.i, step.j)] = state;
        frame.at = step;
    }

    AV.defineSteps({
        LEV_BASE: {
            label: 'BASE', stat: 'cells_filled', pace: 0.25,
            say: ['av.log.lev_base', 'dp[{i}][{j}] = {value} (base case)'],
            apply: function(frame, step) { setCell(frame, step, 'base'); }
        },

        LEV_COMPARE: {
            label: 'COMPARE', stat: 'char_compares', pace: 0.5,
            say: function(step) {
                var chars = { i: step.i - 1, j: step.j - 1, c1: step.c1, c2: step.c2 };
                return step.op === 'match'
                    ? ['av.log.lev_compare_match', 'Compare s1[{i}]=“{c1}” vs s2[{j}]=“{c2}” — match', chars]
                    : ['av.log.lev_compare_diff', 'Compare s1[{i}]=“{c1}” vs s2[{j}]=“{c2}” — differ', chars];
            },
            apply: function(frame, step) {
                frame.at = step;
                frame.now.chars = { s1: step.i - 1, s2: step.j - 1 };
                frame.now.cells = AV.mark([cellId(step.i, step.j)], 'computing');
            }
        },

        LEV_READ: {
            label: 'READ', pace: 0.7,
            say: function(step) {
                return step.op === 'match'
                    ? ['av.log.lev_read_match', 'dp[{i}][{j}]: the chars match, read ↖={diag} only']
                    : ['av.log.lev_read', 'dp[{i}][{j}]: read ↑={up}, ←={left}, ↖={diag}'];
            },
            apply: function(frame, step) {
                var diag = cellId(step.i - 1, step.j - 1);
                var sources = step.op === 'match' ? [diag] : [diag, cellId(step.i - 1, step.j), cellId(step.i, step.j - 1)];
                frame.now.cells = AV.mark(sources, 'reading');
                frame.now.cells[cellId(step.i, step.j)] = 'computing';
            }
        },

        LEV_FILL: {
            label: 'FILL', stat: 'cells_filled', pace: 0.7,
            say: function(step) {
                return {
                    match: ['av.log.lev_fill_match', 'dp[{i}][{j}] = ↖ = {value} (match)'],
                    replace: ['av.log.lev_fill_replace', 'dp[{i}][{j}] = 1 + min({up}, {left}, {diag}) = {value} (↖ replace)'],
                    delete: ['av.log.lev_fill_delete', 'dp[{i}][{j}] = 1 + min({up}, {left}, {diag}) = {value} (↑ delete)'],
                    insert: ['av.log.lev_fill_insert', 'dp[{i}][{j}] = 1 + min({up}, {left}, {diag}) = {value} (← insert)']
                }[step.op];
            },
            apply: function(frame, step) { setCell(frame, step, 'computed'); }
        },

        LEV_RESULT: {
            label: 'RESULT',
            say: ['av.log.lev_result', 'Edit distance = {value}'],
            apply: function(frame, step) { setCell(frame, step, 'result'); }
        },

        /* From (i, j) to the cell that its value was made of */
        LEV_TRACE: {
            label: 'PATH', pace: 0.6,
            say: function(step) {
                return {
                    match: ['av.log.lev_trace_match', '({i},{j}) ↖ keep “{c1}”'],
                    replace: ['av.log.lev_trace_replace', '({i},{j}) ↖ replace “{c1}” with “{c2}”'],
                    delete: ['av.log.lev_trace_delete', '({i},{j}) ↑ delete “{c1}”'],
                    insert: ['av.log.lev_trace_insert', '({i},{j}) ← insert “{c2}”']
                }[step.op];
            },
            apply: function(frame, step) {
                var id = cellId(step.i, step.j);
                frame.at = step;
                frame.arrows[id] = ARROWS[step.op];
                if (frame.states[id] !== 'result') frame.states[id] = 'path';
                frame.now.chars = {};
                if (step.op !== 'insert') frame.now.chars.s1 = step.i - 1;
                if (step.op !== 'delete') frame.now.chars.s2 = step.j - 1;
            }
        },

        LEV_EDITS: {
            label: 'RESULT',
            say: function(step) {
                return step.edits.length
                    ? ['av.log.lev_edits', 'One of the shortest edit sequences: {edits}']
                    : ['av.log.lev_no_edits', 'The strings are equal, there is nothing to edit'];
            },
            apply: function(frame) {
                frame.at = { i: 0, j: 0 };
                if (frame.states['0,0'] !== 'result') frame.states['0,0'] = 'path';
            }
        }
    });

    /* ===== Levenshtein Distance ===== */
    AV['levenshtein'].tabulation = {
        view: [AV.parts.input(FIELDS, readStrings), matrix],
        stats: ['cells_filled', 'char_compares'],
        legend: [
            { swatch: 'lev-base', key: 'lev_base', text: 'Base case' },
            { swatch: 'lev-reading', key: 'lev_reading', text: 'Reading neighbors' },
            { swatch: 'lev-computing', key: 'lev_computing', text: 'Computing' },
            { swatch: 'lev-computed', key: 'lev_computed', text: 'Computed' },
            { swatch: 'lev-result', key: 'lev_result', text: 'Edit distance' },
            { swatch: 'lev-path', key: 'lev_path', text: 'Optimal alignment' }
        ],

        data: function(old) { return AV.sample(SAMPLES, old, 's1'); },

        frame: function(data) {
            return {
                dp: AV.range(0, data.s1.length).map(function() {
                    return AV.range(0, data.s2.length).map(function() { return null; });
                }),
                states: {},
                arrows: {},
                at: { i: 0, j: 0 }
            };
        },

        steps: function(data) {
            var s1 = data.s1, s2 = data.s2;
            var rows = AV.range(0, s1.length), columns = AV.range(0, s2.length);
            var dp = rows.map(function() { return []; });
            var ops = rows.map(function() { return []; });
            var steps = [];

            /* The empty string turns into s2[0..j-1] by inserts, s1[0..i-1] turns into the empty one by deletes */
            function base(i, j, op) {
                dp[i][j] = i + j;
                ops[i][j] = op;
                steps.push({ type: 'LEV_BASE', i: i, j: j, value: i + j });
            }

            function fill(i, j) {
                var up = dp[i - 1][j], left = dp[i][j - 1], diag = dp[i - 1][j - 1];
                var least = Math.min(up, left, diag);
                var op = s1[i - 1] === s2[j - 1] ? 'match'
                    : least === diag ? 'replace'
                    : least === up ? 'delete' : 'insert';
                var cell = {
                    i: i, j: j, c1: s1[i - 1], c2: s2[j - 1],
                    up: up, left: left, diag: diag,
                    op: op, value: op === 'match' ? diag : 1 + least
                };
                dp[i][j] = cell.value;
                ops[i][j] = op;
                ['LEV_COMPARE', 'LEV_READ', 'LEV_FILL'].forEach(function(type) {
                    steps.push(Object.assign({ type: type }, cell));
                });
            }

            columns.forEach(function(j) { base(0, j, 'insert'); });
            rows.slice(1).forEach(function(i) { base(i, 0, 'delete'); });
            rows.slice(1).forEach(function(i) {
                columns.slice(1).forEach(function(j) { fill(i, j); });
            });

            var i = s1.length, j = s2.length;
            var edits = [];    /* in the order of the string, the traceback finds the last one first */
            steps.push({ type: 'LEV_RESULT', i: i, j: j, value: dp[i][j] });
            while (i > 0 || j > 0) {
                var step = { type: 'LEV_TRACE', i: i, j: j, op: ops[i][j], c1: s1[i - 1], c2: s2[j - 1] };
                steps.push(step);
                if (step.op === 'replace') edits.unshift(step.c1 + '→' + step.c2);
                if (step.op === 'delete') edits.unshift('−' + step.c1);
                if (step.op === 'insert') edits.unshift('+' + step.c2);
                if (step.op !== 'insert') i--;
                if (step.op !== 'delete') j--;
            }
            steps.push({ type: 'LEV_EDITS', edits: edits }, { type: 'DONE' });
            return steps;
        }
    };
})();
