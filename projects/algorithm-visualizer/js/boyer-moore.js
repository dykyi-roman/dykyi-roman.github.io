/* ===== Boyer-Moore ===== */

AV['boyer-moore'] = { name: 'Boyer-Moore' };

AV['boyer-moore'].modes = [
    { id: 'standard', label: 'Standard (BC + GS)', desc: 'Classic Boyer-Moore string matching using both Bad Character and Good Suffix heuristics. Compares the pattern against the current text window from right to left and shifts the pattern by max(BC shift, GS shift) on mismatch — typically several positions at a time, achieving sublinear average case.' }
];

AV['boyer-moore'].depRules = [
    { name: 'Time (Preprocessing)', role: 'O(m + |Σ|) — build BC and GS tables', type: 'good' },
    { name: 'Time (Best)', role: 'O(n / m) — sublinear when pattern is rare', type: 'good' },
    { name: 'Time (Average)', role: 'O(n / m) — large jumps from heuristics', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n·m) — pathological inputs (Galil variant gives O(n))', type: 'info' },
    { name: 'Space', role: 'O(m + |Σ|) — GS table + BC table', type: 'info' },
    { name: 'Multiple Matches', role: 'Yes — finds all occurrences', type: 'good' },
    { name: 'Comparison Direction', role: 'Right-to-left within each window', type: 'info' }
];

AV['boyer-moore'].details = {
    standard: {
        principles: [
            'Preprocess the pattern into two tables: Bad Character (BC) and Good Suffix (GS)',
            'For each window, compare characters from right to left starting at pattern[m−1]',
            'On mismatch at pattern[j] vs c = text[i+j], compute BC shift = j − BC[c], where BC[c] is the last index of c in the pattern',
            'Compute GS shift from the Good Suffix table for the matched suffix pattern[j+1..m−1]',
            'Advance the window by max(BC shift, GS shift) — often skipping many positions at once',
            'On full match, shift by GS[0] (period of the pattern) and continue searching for further occurrences'
        ],
        concepts: [
            { term: 'Boyer-Moore Algorithm', definition: 'Robert S. Boyer and J Strother Moore (1977) — a fast string-matching algorithm that scans the pattern right-to-left within each text window. By combining the Bad Character and Good Suffix heuristics, it often shifts the pattern by several positions per attempt, achieving sublinear average runtime.' },
            { term: 'Bad Character Rule', definition: 'BC[c] is the last index of c in the pattern, −1 if c is not there. On a mismatch with text character c at pattern position j, the pattern moves so that its last c stands under it: shift = j − BC[c]. If c is not in the pattern, the shift is j+1, right past it. If the last c is to the right of j, the shift is negative and useless — the Good Suffix rule always gives at least 1.' },
            { term: 'Good Suffix Rule', definition: 'When a mismatch occurs at pattern[j] but pattern[j+1..m−1] already matched, look for another occurrence of that suffix elsewhere in the pattern (preceded by a different character). If none, find the longest prefix of the pattern that is also a suffix of the matched portion. The shift is the resulting alignment distance.' },
            { term: 'Right-to-Left Comparison', definition: 'Unlike KMP (left-to-right), Boyer-Moore inspects the rightmost character of the pattern first. This is essential for the heuristics to work — a mismatch deep in the window provides much more information about how far to skip than a left-side mismatch would.' },
            { term: 'Sublinear Average Case', definition: 'Because the heuristics frequently advance the window by a value close to m, Boyer-Moore reads only a fraction of the text on typical inputs. Average runtime is O(n/m), making it the practical fastest single-pattern matcher for natural-language text.' },
            { term: 'Galil Variant', definition: 'A modification by Zvi Galil (1979) caches information about previously matched portions of the text to avoid redundant comparisons. This brings the worst case from O(n·m) down to a guaranteed O(n) with no degradation of the average case.' }
        ],
        tradeoffs: {
            pros: [
                'Sublinear average case — fastest single-pattern algorithm in practice for long patterns and large alphabets',
                'Two complementary heuristics — either one alone is decent, together they dominate naive matching',
                'Used in GNU grep, in many text editors and IDEs',
                'Many characters of the text are never read at all',
                'Great fit for long patterns over rich alphabets (English text, source code)'
            ],
            cons: [
                'Worst case O(n·m) without the Galil modification',
                'More complex preprocessing than KMP — the Good Suffix table is non-trivial to implement correctly',
                'Bad Character rule is weak on small alphabets (DNA: |Σ|=4) — Good Suffix dominates there',
                'Requires O(|Σ|) extra space for the Bad Character table when implemented over a bounded alphabet',
                'Not adaptive to streaming text — the window must move backward inside the text region currently being inspected'
            ],
            whenToUse: 'Choose Boyer-Moore when searching for a single pattern in a long text and average-case speed matters more than worst-case guarantees — grep-like utilities, code search, document scanning. For DNA or other tiny alphabets, prefer the Good-Suffix-only variant or KMP. When worst-case linear time is a hard requirement, use the Galil variant or KMP.'
        }
    }
};

(function() {
    'use strict';

    var SAMPLES = [
        { text: 'HERE IS A SIMPLE EXAMPLE', pattern: 'EXAMPLE' },
        { text: 'ABAAABCDABABCDABCDABDE', pattern: 'ABCDABD' },
        { text: 'GCATCGCAGAGAGTATACAGTACG', pattern: 'GCAGAGAG' },
        { text: 'AABAACAADAABAABA', pattern: 'AABA' },
        { text: 'WHICH FINALLY HALTS AT THAT POINT', pattern: 'AT THAT' },
        { text: 'abracadabra', pattern: 'abra' }
    ];

    /* The cell of BC for all the characters that are not in the pattern */
    var OTHERS = '*';

    /* ===== Preprocessing ===== */
    function charsOf(pattern) {
        return pattern.split('').filter(function(char, i) { return pattern.indexOf(char) === i; });
    }

    /* GS[j]: how far the pattern moves when pattern[j] mismatches and everything after it has matched.
       GS[0] is also the shift after a whole match, the period of the pattern */
    function goodSuffixShifts(pattern) {
        var m = pattern.length;
        var shift = new Array(m + 1).fill(0);    /* shift[i] belongs to the matched suffix pattern[i..] */
        var border = new Array(m + 1);           /* where the widest border of pattern[i..] starts */
        var i = m, j = m + 1;

        /* The same suffix stands somewhere else in the pattern, after another char */
        border[i] = j;
        while (i > 0) {
            while (j <= m && pattern[i - 1] !== pattern[j - 1]) {
                if (!shift[j]) shift[j] = j - i;
                j = border[j];
            }
            border[--i] = --j;
        }

        /* It does not: only its end can match, the start of the pattern */
        j = border[0];
        for (i = 0; i <= m; i++) {
            if (!shift[i]) shift[i] = j;
            if (i === j) j = border[j];
        }
        return shift.slice(1);
    }

    /* ===== Steps ===== */
    AV.defineSteps({
        BC_SET: {
            label: 'BC', pace: 0.5,
            say: function(step) {
                return step.char === OTHERS && step.value === -1
                    ? ['av.log.bm_bc_others', 'BC[*]=−1: all the characters that are not in the pattern']
                    : ['av.log.bm_bc_set', 'BC[“{char}”]={value}: the last “{char}” so far is pattern[{value}]'];
            },
            apply: function(frame, step) {
                frame.bc.values[step.cell] = step.value;
                frame.now.bc = AV.mark([step.cell], 'active');
                if (step.value !== -1) frame.now.pattern = AV.mark([step.value], 'active');
            }
        },

        GS_SET: {
            label: 'GS', pace: 0.5,
            say: function(step) {
                return step.suffix
                    ? ['av.log.bm_gs_set', 'GS[{index}]={value}: shift {value} if “{suffix}” has matched and pattern[{index}] has not']
                    : ['av.log.bm_gs_first', 'GS[{index}]={value}: shift {value} if the very first comparison fails'];
            },
            apply: function(frame, step, data) {
                frame.gs.values[step.index] = step.value;
                frame.now.gs = AV.mark([step.index], 'suffix');
                frame.now.pattern = AV.mark(AV.range(step.index + 1, data.pattern.length - 1), 'suffix');
            }
        }
    });

    /* ===== Boyer-Moore ===== */
    AV['boyer-moore'].standard = AV.matching(SAMPLES, {
        view: [AV.parts.strings([
            { name: 'bc', key: 'av.str.bc_label', text: 'BC:' },
            { name: 'gs', key: 'av.str.gs_label', text: 'GS:' }
        ])],
        legend: [
            { swatch: 'str-default', key: 'default', text: 'Default' },
            { swatch: 'str-comparing', key: 'comparing', text: 'Comparing' },
            { swatch: 'str-match', key: 'str_match', text: 'Matched' },
            { swatch: 'str-mismatch', key: 'str_mismatch', text: 'Mismatch' },
            { swatch: 'str-found', key: 'str_found', text: 'Pattern Found' },
            { swatch: 'str-active', key: 'str_bc', text: 'Bad Character' },
            { swatch: 'str-suffix', key: 'str_gs', text: 'Good Suffix' }
        ],
        say: {
            STR_MISMATCH: ['av.log.bm_mismatch', 'Mismatch at text[{ti}]: “{tc}”≠“{pc}” — BC shift: {pi} − {last} = {bc}, GS shift: GS[{pi}] = {gs}'],
            STR_SHIFT: function(step) {
                return step.bc === undefined
                    ? ['av.log.bm_shift_found', 'Shift +{by} ({from}→{to}): GS[0], the period of the pattern']
                    : ['av.log.bm_shift', 'Shift +{by} ({from}→{to}): max(BC={bc}, GS={gs})'];
            }
        },

        frame: function(data) {
            return AV.stringFrame({
                bc: AV.stringTable(charsOf(data.pattern).concat(OTHERS)),
                gs: AV.stringTable(AV.range(0, data.pattern.length - 1))
            });
        },

        steps: function(data) {
            var text = data.text, pattern = data.pattern;
            var m = pattern.length;
            var chars = charsOf(pattern);
            var gs = goodSuffixShifts(pattern);

            var steps = [{ type: 'BC_SET', char: OTHERS, cell: chars.length, value: -1 }];
            pattern.split('').forEach(function(char, i) {
                steps.push({ type: 'BC_SET', char: char, cell: chars.indexOf(char), value: i });
            });
            AV.range(0, m - 1).reverse().forEach(function(j) {
                steps.push({ type: 'GS_SET', index: j, value: gs[j], suffix: pattern.slice(j + 1) });
            });
            steps.push({ type: 'STR_SCAN' });

            var offset = 0;
            while (offset + m <= text.length) {
                var by = gs[0], shifts = {};
                for (var j = m - 1; j >= 0; j--) {
                    var compare = AV.compareChars(data, offset + j, j);
                    steps.push(compare);
                    if (compare.tc !== compare.pc) {
                        var last = pattern.lastIndexOf(compare.tc);
                        shifts = { last: last < 0 ? '(−1)' : last, bc: j - last, gs: gs[j] };
                        by = Math.max(shifts.bc, shifts.gs);
                        steps.push(Object.assign({}, compare, shifts, {
                            type: 'STR_MISMATCH',
                            tables: {
                                bc: AV.mark([last < 0 ? chars.length : chars.indexOf(compare.tc)], 'active'),
                                gs: AV.mark([j], 'suffix')
                            }
                        }));
                        break;
                    }
                    steps.push(Object.assign({}, compare, { type: 'STR_MATCH', matched: m - j, total: m }));
                }
                if (j < 0) steps.push(AV.patternFound(data, offset, { gs: AV.mark([0], 'suffix') }));
                steps.push(AV.shiftPattern(data, offset, by, shifts));
                offset += by;
            }

            steps.push({ type: 'DONE' });
            return steps;
        }
    });
})();
