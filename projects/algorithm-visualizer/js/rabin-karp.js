/* ===== Rabin-Karp ===== */

AV['rabin-karp'] = { name: 'Rabin-Karp' };

AV['rabin-karp'].modes = [
    { id: 'standard', label: 'Standard (Rolling Hash)', desc: 'Rabin-Karp algorithm: precomputes a polynomial hash of the pattern, then slides a window of length m across the text. The window hash is updated in O(1) using rolling-hash arithmetic. Character comparison happens only when window hash equals pattern hash, dramatically reducing average-case work.' }
];

AV['rabin-karp'].depRules = [
    { name: 'Time (Average)', role: 'O(n + m) — hashes filter out most windows', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n·m) — many hash hits, spurious or not', type: 'bad' },
    { name: 'Time (Preprocessing)', role: 'O(m) — hash of pattern + first window', type: 'good' },
    { name: 'Space', role: 'O(1) — only hash values, no LPS table', type: 'good' },
    { name: 'Multiple Matches', role: 'Yes — finds all occurrences', type: 'good' },
    { name: 'Multi-pattern', role: 'Yes — store a set of pattern hashes', type: 'good' },
    { name: 'Backtracking', role: 'No on hash mismatch — immediate window slide', type: 'good' }
];

AV['rabin-karp'].details = {
    standard: {
        principles: [
            'Precompute the polynomial hash H(P) of the pattern in O(m)',
            'Compute the hash H(window) of the first text window of length m in O(m)',
            'Compare H(window) with H(P) — if different, slide the window without inspecting characters',
            'If hashes match, verify character-by-character to rule out a spurious hit',
            'Slide the window: roll the hash in O(1) by removing the leftmost char and adding the next char',
            'Repeat until the window passes the end of the text'
        ],
        concepts: [
            { term: 'Rabin-Karp Algorithm', definition: 'Published by Michael Rabin and Richard Karp (1987). A randomized string-matching algorithm whose strength is O(1) hash updates between consecutive text windows. Average runtime is O(n + m); worst case degrades to O(n·m) when many windows hash to the same value as the pattern, no matter whether they match it.' },
            { term: 'Polynomial Hash', definition: 'H(s) = (s[0]·d^(m−1) + s[1]·d^(m−2) + … + s[m−1]) mod q, where d is the alphabet size (256 for ASCII) and q is a prime (101 in this visualization). Treats the string as a number in base d.' },
            { term: 'Rolling Hash', definition: 'Given the hash of T[i..i+m−1], the hash of the next window T[i+1..i+m] is computed in O(1): H_new = (d · (H_old − T[i]·d^(m−1)) + T[i+m]) mod q. The leftmost contribution is subtracted, the rest is shifted by one position, and the new char is added.' },
            { term: 'Spurious Hit', definition: 'A window whose hash matches the pattern hash but whose characters differ. Caused by hash collisions (different strings sharing the same hash mod q). Rabin-Karp must verify every hash hit with a full character comparison.' },
            { term: 'Modular Arithmetic', definition: 'All operations are taken mod q to keep hash values bounded. Subtraction can become negative, so the implementation adjusts the result back into [0, q−1] after the modulo.' },
            { term: 'Choice of Base & Prime', definition: 'A larger prime reduces collision probability but produces larger intermediate values. The pair d=256, q=101 is small enough for visualization while preserving the rolling-hash mechanics. Production code uses much larger primes (often 10^9 + 7) and sometimes random primes for adversarial robustness.' }
        ],
        tradeoffs: {
            pros: [
                'Average O(n + m) — each window is filtered by a single integer comparison',
                'Trivial extension to multi-pattern search: keep a set of hashes of equally long patterns and probe each window once',
                'Constant extra space — no preprocessing tables (unlike KMP’s LPS array)',
                'Great fit for plagiarism detection, Rabin fingerprints, content-defined chunking',
                'Hash function and prime can be chosen randomly to defeat adversarial inputs'
            ],
            cons: [
                'Worst case O(n·m) when many windows share the pattern hash: AAA in AAAAAAAA, for example',
                'Requires a verification step on every hash hit — not purely linear',
                'Quality depends entirely on the hash function and prime choice',
                'Modular arithmetic and rolling formula are subtler to implement correctly than naive matching',
                'Single small prime (as in this visualization) is unsafe in production: choose a large prime or double hashing'
            ],
            whenToUse: 'Choose Rabin-Karp when searching for many patterns at once (signature matching, plagiarism detection, file deduplication) or when a hash-based fingerprint is already part of the data flow. For a single short pattern with worst-case guarantees, prefer KMP or Boyer-Moore.'
        }
    }
};

(function() {
    'use strict';

    var BASE = 256;
    var PRIME = 101;

    /* Two of the samples have a spurious hit: 182 against 590, and shell against "he se" */
    var SAMPLES = [
        { text: 'AABAACAADAABAABA', pattern: 'AABA' },
        { text: 'abracadabra', pattern: 'abra' },
        { text: 'mississippi', pattern: 'issi' },
        { text: 'GEEKS FOR GEEKS', pattern: 'GEEK' },
        { text: '2718281828459045', pattern: '182' },
        { text: 'she sells sea shells', pattern: 'shell' },
        { text: 'banana banana band', pattern: 'ban' }
    ];

    /* ===== Hashes ===== */
    function hashOf(string) {
        var hash = 0;
        for (var i = 0; i < string.length; i++) hash = (BASE * hash + string.charCodeAt(i)) % PRIME;
        return hash;
    }

    /* BASE^(length - 1) mod PRIME: the weight of the first char of a window */
    function firstWeight(length) {
        var weight = 1;
        for (var i = 1; i < length; i++) weight = weight * BASE % PRIME;
        return weight;
    }

    /* The formula, H(pattern), H(window) and how the last window was rolled */
    function hashPanel(host) {
        var cells = {
            pattern: AV.el('b'),
            window: AV.el('b')
        };
        var roll = AV.el('span');
        host.append(AV.el('div', { 'class': 'av-rk' }, [
            AV.el('div', { 'class': 'av-formula' }, [
                AV.caption('av.hash.formula_label', 'Hash function:'),
                AV.el('span', null, ['H(s) = (Σ s[i]·' + BASE, AV.el('sup', null, 'm−1−i'), ') mod ' + PRIME])
            ]),
            AV.el('div', { 'class': 'av-rk-hashes' }, [
                AV.el('span', null, [AV.caption('av.rk.pattern_hash_label', 'H(pattern):'), cells.pattern]),
                AV.el('span', null, [AV.caption('av.rk.window_hash_label', 'H(window):'), cells.window])
            ]),
            AV.el('div', { 'class': 'av-formula av-rk-roll' }, [AV.caption('av.rk.roll_label', 'Roll:'), roll])
        ]));

        return function(frame) {
            Object.keys(cells).forEach(function(name) {
                var hash = frame.hashes[name];
                var state = (frame.now.hashes || {})[name] || frame.verdict;
                cells[name].textContent = hash === null ? '—' : hash;
                cells[name].className = 'av-rk-hash' + (state ? ' is-' + state : '');
            });
            roll.textContent = frame.roll || '—';
        };
    }

    /* ===== Steps ===== */
    function markWindow(offset, data, state) {
        return AV.mark(AV.range(offset, offset + data.pattern.length - 1), state);
    }

    AV.defineSteps({
        RK_HASH_PATTERN: {
            label: 'HASH',
            say: ['av.log.rk_hash_pattern', 'H(pattern “{p}”) = {hash} (mod {q})'],
            apply: function(frame, step, data) {
                frame.hashes.pattern = step.hash;
                frame.now.hashes = { pattern: 'active' };
                frame.now.pattern = markWindow(0, data, 'hashed');
            }
        },

        RK_HASH_INIT: {
            label: 'HASH',
            say: ['av.log.rk_hash_init', 'H(initial window “{w}”) = {hash} (mod {q})'],
            apply: function(frame, step, data) {
                frame.hashes.window = step.hash;
                frame.now.hashes = { window: 'active' };
                frame.now.text = markWindow(0, data, 'hashed');
            }
        },

        RK_COMPARE: {
            label: 'COMPARE', stat: 'hash_compares',
            say: ['av.log.rk_compare_hash', 'Compare the hash of “{w}” at offset {offset} with the hash of the pattern: {hw} vs {hp}'],
            apply: function(frame, step, data) {
                frame.now.hashes = { pattern: 'active', window: 'active' };
                frame.now.text = markWindow(step.offset, data, 'hashed');
            }
        },

        RK_MISMATCH: {
            label: 'MISMATCH', pace: 0.6,
            say: ['av.log.rk_hash_mismatch', 'Hashes differ at offset {offset} ({hw}≠{hp}) — skip without char compare'],
            apply: function(frame) { frame.verdict = 'different'; }
        },

        RK_HIT: {
            label: 'HASH_HIT', pace: 0.6,
            say: ['av.log.rk_hash_hit', 'Hashes match at offset {offset} (H={hp}) — verify chars'],
            apply: function(frame) { frame.verdict = 'equal'; }
        },

        RK_SPURIOUS: {
            label: 'SPURIOUS',
            say: ['av.log.rk_spurious', 'Spurious hit at {offset}: hash matched (H={hp}) but “{w}” ≠ “{p}”'],
            apply: function(frame, step, data) {
                frame.now.text = markWindow(step.offset, data, 'spurious');
            }
        },

        /* The window leaves text[from] and takes in the char after its end */
        RK_ROLL: {
            label: 'ROLL', pace: 0.7,
            say: ['av.log.rk_roll', 'Roll [{from}→{to}]: H_new = {formula} = {hash}'],
            apply: function(frame, step, data) {
                AV.stepTypes.STR_SHIFT.apply(frame, step);
                frame.hashes.window = step.hash;
                frame.verdict = '';
                frame.roll = step.formula + ' = ' + step.hash;
                frame.now.hashes = { window: 'active' };
                frame.now.text = AV.mark([step.from, step.from + data.pattern.length], 'hashed');
            }
        }
    });

    /* ===== Rabin-Karp ===== */
    AV['rabin-karp'].standard = AV.matching(SAMPLES, {
        view: [hashPanel, AV.parts.strings([])],
        stats: ['hash_compares', 'char_compares', 'matches_found'],
        legend: [
            { swatch: 'str-default', key: 'default', text: 'Default' },
            { swatch: 'str-hashed', key: 'rk_hash_compare', text: 'Hash Compare' },
            { swatch: 'str-comparing', key: 'comparing', text: 'Comparing' },
            { swatch: 'str-match', key: 'str_match', text: 'Matched' },
            { swatch: 'str-mismatch', key: 'str_mismatch', text: 'Mismatch' },
            { swatch: 'str-spurious', key: 'rk_spurious', text: 'Spurious Hit' },
            { swatch: 'str-found', key: 'str_found', text: 'Pattern Found' }
        ],
        say: {
            STR_MISMATCH: ['av.log.rk_char_mismatch', 'Mismatch at text[{ti}]: “{tc}”≠“{pc}” — different strings with the same hash']
        },

        frame: function() {
            return AV.stringFrame({ hashes: { pattern: null, window: null }, verdict: '', roll: '' });
        },

        steps: function(data) {
            var text = data.text, pattern = data.pattern;
            var m = pattern.length;
            var weight = firstWeight(m);
            var patternHash = hashOf(pattern);
            var hash = hashOf(text.slice(0, m));
            var steps = [
                { type: 'RK_HASH_PATTERN', p: pattern, hash: patternHash, q: PRIME },
                { type: 'RK_HASH_INIT', w: text.slice(0, m), hash: hash, q: PRIME }
            ];

            /* Char by char, only after the hashes have matched */
            function verify(offset) {
                for (var j = 0; j < m; j++) {
                    var compare = AV.compareChars(data, offset + j, j);
                    steps.push(compare);
                    if (compare.tc !== compare.pc) {
                        steps.push(Object.assign({}, compare, { type: 'STR_MISMATCH' }));
                        return false;
                    }
                    steps.push(Object.assign({}, compare, { type: 'STR_MATCH', matched: j + 1, total: m }));
                }
                return true;
            }

            for (var offset = 0; offset + m <= text.length; offset++) {
                var place = { offset: offset, w: text.slice(offset, offset + m), p: pattern, hw: hash, hp: patternHash };
                steps.push(Object.assign({ type: 'RK_COMPARE' }, place));
                if (hash !== patternHash) {
                    steps.push(Object.assign({ type: 'RK_MISMATCH' }, place));
                } else {
                    steps.push(Object.assign({ type: 'RK_HIT' }, place));
                    steps.push(verify(offset) ? AV.patternFound(data, offset) : Object.assign({ type: 'RK_SPURIOUS' }, place));
                }

                var shift = AV.shiftPattern(data, offset, 1);
                if (shift.type === 'STR_SHIFT') {
                    var out = text.charCodeAt(offset), into = text.charCodeAt(offset + m);
                    shift.type = 'RK_ROLL';
                    shift.formula = '(' + BASE + '·(' + hash + '−' + out + '·' + weight + ')+' + into + ') mod ' + PRIME;
                    hash = (BASE * (hash - out * weight) + into) % PRIME;
                    if (hash < 0) hash += PRIME;    /* the remainder of a negative number is negative in JavaScript */
                    shift.hash = hash;
                }
                steps.push(shift);
            }

            steps.push({ type: 'DONE' });
            return steps;
        }
    });
})();
