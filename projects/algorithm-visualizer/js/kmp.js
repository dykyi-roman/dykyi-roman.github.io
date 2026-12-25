/* ===== KMP (Knuth-Morris-Pratt) ===== */

AV['kmp'] = { name: 'KMP' };

AV['kmp'].modes = [
    { id: 'standard', label: 'KMP', desc: 'KMP algorithm: builds the LPS (Longest Proper Prefix which is also Suffix) array for the pattern, then scans the text using the LPS array to skip redundant comparisons on mismatch.' }
];

AV['kmp'].depRules = [
    { name: 'Time (Preprocessing)', role: 'O(m) — build LPS array', type: 'good' },
    { name: 'Time (Searching)', role: 'O(n) — single scan with LPS-guided shifts', type: 'good' },
    { name: 'Time (Total)', role: 'O(n + m) — linear', type: 'good' },
    { name: 'Space', role: 'O(m) — LPS array', type: 'info' },
    { name: 'Multiple Matches', role: 'Yes — finds all occurrences', type: 'good' },
    { name: 'Backtracking', role: 'No — text pointer never moves backward', type: 'good' }
];

AV['kmp'].details = {
    standard: {
        principles: [
            'Build the LPS array for the pattern in O(m) time',
            'Scan the text left to right; the text pointer never moves backward',
            'On match: advance both text and pattern pointers',
            'On mismatch: use LPS[j−1] to shift the pattern, avoiding redundant comparisons',
            'When pattern is fully matched (j == m), record the match and continue using LPS'
        ],
        concepts: [
            { term: 'KMP Algorithm', definition: 'Knuth–Morris–Pratt (1977) — a linear-time string matching algorithm. Instead of re-scanning characters after a mismatch, it uses a precomputed LPS array to shift the pattern intelligently, achieving O(n+m) time where n is text length and m is pattern length.' },
            { term: 'LPS Array', definition: 'Longest Proper Prefix which is also Suffix. For each position i in the pattern, LPS[i] stores the length of the longest proper prefix of pattern[0..i] that is also a suffix. This is the key data structure that tells the algorithm how far to shift on mismatch.' },
            { term: 'Proper Prefix', definition: 'A prefix that is not the entire string. For "ABAB", proper prefixes are "", "A", "AB", "ABA" — not "ABAB" itself.' },
            { term: 'Pattern Shift', definition: 'On mismatch at pattern[j], the LPS tells us that pattern[0..LPS[j−1]−1] already matches the text. We set j = LPS[j−1] instead of restarting from 0.' },
            { term: 'No Backtracking', definition: 'Unlike naive string matching, the text index i never decreases. This guarantees O(n) scanning time regardless of the pattern.' }
        ],
        tradeoffs: {
            pros: [
                'O(n + m) worst-case time — optimal for single-pattern matching',
                'No backtracking on the text pointer — suitable for streaming data',
                'Finds all occurrences in a single pass',
                'Deterministic — no worst-case degradation (unlike naive O(nm))',
                'Preprocessing is simple and O(m)'
            ],
            cons: [
                'O(m) extra space for the LPS array',
                'More complex to implement than naive string matching',
                'For very short patterns, naive approach may be faster due to lower overhead',
                'Single-pattern only — for multiple patterns use Aho-Corasick'
            ],
            whenToUse: 'Use KMP when you need guaranteed linear-time string matching, especially for long texts or patterns with repeated prefixes. Ideal for streaming data where backtracking is impossible.'
        }
    }
};

(function() {
    'use strict';

    var SAMPLES = [
        { text: 'abracadabra', pattern: 'abra' },
        { text: 'mississippi', pattern: 'issi' },
        { text: 'banana', pattern: 'ana' },
        { text: 'alfalfa', pattern: 'alfa' },
        { text: 'pineapple', pattern: 'apple' },
        { text: 'programming', pattern: 'gram' }
    ];

    /* ===== Steps: the LPS array ===== */
    AV.defineSteps({
        /* pattern[a] = ac, the next char of the prefix, against pattern[b] = bc, the next char of the suffix */
        LPS_COMPARE: {
            label: 'COMPARE', stat: 'char_compares',
            say: ['av.log.lps_compare', 'Compare pattern[{a}]=“{ac}” vs pattern[{b}]=“{bc}”'],
            apply: function(frame, step) {
                frame.now.pattern = AV.mark([step.a, step.b], 'comparing');
            }
        },

        LPS_FALLBACK: {
            label: 'MISMATCH', pace: 0.7,
            say: ['av.log.lps_fallback', '“{ac}”≠“{bc}”: the prefix of length {a} does not grow, try a shorter one — LPS[{lpsIdx}]={lps}'],
            apply: function(frame, step) {
                frame.now.pattern = AV.mark([step.a, step.b], 'mismatch');
                frame.now.lps = AV.mark([step.lpsIdx], 'active');
            }
        },

        LPS_SET: {
            label: 'LPS', pace: 0.7,
            say: function(step) {
                if (step.index === 0) return ['av.log.str_lps_set_base', 'LPS[0]=0: the only proper prefix of a single char is empty'];
                return step.value === 0
                    ? ['av.log.str_lps_set_zero', 'LPS[{index}]=0: no proper prefix equals suffix']
                    : ['av.log.str_lps_set', 'LPS[{index}]={value}: “{prefix}” is prefix=suffix of pattern[0..{index}]'];
            },
            apply: function(frame, step) {
                frame.lps.values[step.index] = step.value;
                frame.now.lps = AV.mark([step.index], 'active');
                if (step.value) {
                    var prefix = AV.range(0, step.value - 1);
                    var suffix = AV.range(step.index - step.value + 1, step.index);
                    frame.now.pattern = AV.mark(prefix.concat(suffix), 'match');
                } else if (step.index) {
                    frame.now.pattern = AV.mark([0, step.index], 'mismatch');
                }
            }
        }
    });

    /* Returns the array and the steps that build it */
    function buildLps(pattern) {
        var lps = [0];
        var steps = [{ type: 'LPS_SET', index: 0, value: 0 }];
        var length = 0;    /* of the longest proper prefix that is a suffix of the part before i */
        var i = 1;

        while (i < pattern.length) {
            var pair = { a: length, ac: pattern[length], b: i, bc: pattern[i] };
            steps.push(Object.assign({ type: 'LPS_COMPARE' }, pair));
            if (pair.ac !== pair.bc && length > 0) {
                steps.push(Object.assign({ type: 'LPS_FALLBACK', lpsIdx: length - 1, lps: lps[length - 1] }, pair));
                length = lps[length - 1];
                continue;
            }
            if (pair.ac === pair.bc) length++;
            lps[i] = length;
            steps.push({ type: 'LPS_SET', index: i, value: length, prefix: pattern.slice(0, length) });
            i++;
        }
        return { lps: lps, steps: steps };
    }

    /* ===== KMP ===== */
    AV['kmp'].standard = AV.matching(SAMPLES, {
        view: [AV.parts.strings([{ name: 'lps', key: 'av.str.lps_label', text: 'LPS:' }])],
        legend: [
            { swatch: 'str-default', key: 'default', text: 'Default' },
            { swatch: 'str-comparing', key: 'comparing', text: 'Comparing' },
            { swatch: 'str-match', key: 'str_match', text: 'Matched' },
            { swatch: 'str-mismatch', key: 'str_mismatch', text: 'Mismatch' },
            { swatch: 'str-found', key: 'str_found', text: 'Pattern Found' },
            { swatch: 'str-active', key: 'str_lps_value', text: 'LPS Value' }
        ],
        say: {
            STR_MISMATCH: function(step) {
                return step.pi === 0
                    ? ['av.log.str_mismatch_start', 'Mismatch at text[{ti}]: “{tc}”≠“{pc}” — at pattern[0], advance text']
                    : ['av.log.str_mismatch', 'Mismatch text[{ti}]: “{tc}”≠“{pc}” — LPS[{lpsIdx}]={lps}, keep {lps} matched'];
            },
            STR_SHIFT: ['av.log.str_shift', 'Shift +{by} ({from}→{to}), chars that still match: {keep}']
        },

        frame: function(data) {
            return AV.stringFrame({ lps: AV.stringTable(AV.range(0, data.pattern.length - 1)) });
        },

        steps: function(data) {
            var text = data.text, pattern = data.pattern;
            var built = buildLps(pattern);
            var lps = built.lps;
            var steps = built.steps.concat({ type: 'STR_SCAN' });
            var offset = 0;
            var j = 0;    /* pattern[0..j-1] matches the text at the offset */

            while (offset + pattern.length <= text.length) {
                var i = offset + j;
                var compare = AV.compareChars(data, i, j);
                var by = 1, keep = 0;
                steps.push(compare);

                if (text[i] === pattern[j]) {
                    j++;
                    steps.push(Object.assign({}, compare, { type: 'STR_MATCH', matched: j, total: pattern.length }));
                    if (j < pattern.length) continue;
                }

                var read = { lps: AV.mark(j > 0 ? [j - 1] : [], 'active') };
                steps.push(j === pattern.length
                    ? AV.patternFound(data, offset, read)
                    : Object.assign({}, compare, { type: 'STR_MISMATCH', lpsIdx: j - 1, lps: lps[j - 1], tables: read }));

                /* The matched part ends with its own prefix of lps[j - 1] chars: they are not compared again */
                if (j > 0) {
                    keep = lps[j - 1];
                    by = j - keep;
                }
                steps.push(AV.shiftPattern(data, offset, by, { keep: keep }));
                offset += by;
                j = keep;
            }

            steps.push({ type: 'DONE' });
            return steps;
        }
    });
})();
