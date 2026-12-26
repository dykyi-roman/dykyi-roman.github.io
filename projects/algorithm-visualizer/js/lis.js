/* ===== Longest Increasing Subsequence ===== */

AV['lis'] = { name: 'LIS' };

AV['lis'].modes = [
    { id: 'tabulation', label: 'Tabulation', desc: 'Longest Increasing Subsequence, bottom-up: dp[i] is the length of the longest increasing subsequence that ends at arr[i]. Every element looks back at all the smaller ones before it and extends the longest of their subsequences by itself.' }
];

AV['lis'].depRules = [
    { name: 'Time', role: 'O(n²) — every element is compared with all the elements before it', type: 'bad' },
    { name: 'Faster Version', role: 'O(n log n) — binary search over the smallest last elements', type: 'good' },
    { name: 'Space', role: 'O(n) — a length and the previous element for every element', type: 'good' },
    { name: 'Order of the Elements', role: 'Kept — but they need not stand side by side', type: 'info' },
    { name: 'Equal Elements', role: 'Cannot follow each other: the subsequence increases strictly', type: 'info' },
    { name: 'Unique Answer', role: 'No — there can be several subsequences of the same length', type: 'info' }
];

AV['lis'].details = {
    tabulation: {
        principles: [
            'An element alone is a subsequence of length 1: start with dp[i] = 1',
            'Look at every element arr[j] before arr[i]',
            'If arr[j] < arr[i], then arr[i] can follow it: dp[i] = max(dp[i], dp[j] + 1)',
            'Remember the j that gave the best length: it is the previous element of the subsequence',
            'The answer is the largest dp[i], which is not always the last one',
            'Follow the previous elements back to read the subsequence'
        ],
        concepts: [
            { term: 'Increasing Subsequence', definition: 'Elements taken from left to right, each larger than the one before. Gaps are allowed: 2, 5, 9 is an increasing subsequence of 2, 8, 5, 3, 9.' },
            { term: 'Ends at i', definition: 'The key to the solution. Knowing only the best length so far is not enough: to extend a subsequence, one has to know its last element.' },
            { term: 'Previous Element', definition: 'For every i, the j that gave dp[i] its value. These links lead from the end of the subsequence to its beginning.' },
            { term: 'The O(n log n) Version', definition: 'For every length keep the smallest possible last element. This list is always sorted, so binary search finds the place of each new element. The idea is known as patience sorting.' },
            { term: 'LIS and LCS', definition: 'The longest increasing subsequence is the longest common subsequence of the array and its sorted copy without repetitions.' }
        ],
        tradeoffs: {
            pros: [
                'Simple: two nested loops over the array',
                'Restores the subsequence itself, not just its length',
                'Easy to adapt: non-decreasing order, the largest sum, pairs of numbers (nested envelopes)',
                'Needs little memory'
            ],
            cons: [
                'O(n²) is slow for arrays of more than about ten thousand elements',
                'The O(n log n) version is faster, but harder to adapt to other conditions',
                'Finds one of the possible answers, not all of them',
                'Compares every pair even when the array is already sorted'
            ],
            whenToUse: 'Use the O(n²) version for short arrays and for variations of the problem with extra conditions. For long arrays use the O(n log n) version with binary search. Typical applications: diff of lists with few moves, analysis of trends, nesting boxes.'
        }
    }
};

(function() {
    'use strict';

    /* ===== Steps ===== */
    /* i is the element whose length is being found, a — its value; j is an element before it, b — its value */
    AV.defineSteps({
        LIS_BASE: {
            label: 'BASE', stat: 'cells_filled', pace: 0.5,
            say: ['av.log.lis_base', 'arr[{i}]={a} alone is a subsequence of length 1: dp[{i}] = 1'],
            apply: function(frame, step) {
                frame.dp.values[step.i] = 1;
                frame.now.state = AV.mark([step.i], 'computing');
                frame.now.dp = AV.mark([step.i], 'comparing');
            }
        },

        /* length: dp[j] + 1, known: dp[i] so far */
        LIS_COMPARE: {
            label: 'COMPARE', stat: 'comparisons', pace: 0.7,
            say: function(step) {
                if (step.b >= step.a) return ['av.log.lis_not_less', 'arr[{j}]={b} ≥ arr[{i}]={a}: {a} cannot follow it'];
                return step.length > step.known
                    ? ['av.log.lis_better', 'arr[{j}]={b} < arr[{i}]={a}: dp[{j}] + 1 = {length} > {known} — a longer one']
                    : ['av.log.lis_no_better', 'arr[{j}]={b} < arr[{i}]={a}: dp[{j}] + 1 = {length} ≤ {known} — no longer than the known one'];
            },
            apply: function(frame, step) {
                frame.now.state = AV.mark([step.j], 'reading');
                frame.now.state[step.i] = 'computing';
                frame.now.dp = AV.mark([step.j], 'reading');
                frame.now.dp[step.i] = 'comparing';
            }
        },

        LIS_EXTEND: {
            label: 'FILL', pace: 0.7,
            say: ['av.log.lis_extend', 'dp[{i}] = {length}: arr[{i}]={a} follows arr[{j}]={b}'],
            apply: function(frame, step) {
                frame.dp.values[step.i] = step.length;
                frame.now.state = AV.mark([step.i], 'computing');
                frame.now.dp = AV.mark([step.i], 'writing');
            }
        },

        LIS_RESULT: {
            label: 'RESULT',
            say: ['av.log.lis_result', 'The largest length is dp[{i}] = {length}: the subsequence ends at arr[{i}]={a}'],
            apply: function(frame, step) {
                frame.now.state = AV.mark([step.i], 'result');
                frame.now.dp = AV.mark([step.i], 'result');
            }
        },

        /* j: the previous element of the subsequence, undefined for its first one */
        LIS_TRACE: {
            label: 'PATH', pace: 0.8,
            say: function(step) {
                return step.j === undefined
                    ? ['av.log.lis_first', 'arr[{i}]={a} is the first element of the subsequence']
                    : ['av.log.lis_trace', 'arr[{i}]={a} is in the subsequence, arr[{j}]={b} stands before it'];
            },
            apply: function(frame, step) {
                frame.state[step.i] = 'found';
            }
        },

        LIS_LIST: {
            label: 'RESULT',
            say: ['av.log.lis_list', 'One of the longest increasing subsequences: {list}']
        }
    });

    AV['lis'].tabulation = {
        view: [
            AV.parts.bars,
            AV.parts.cells('dp', 'av.lis.dp', 'dp[i]: length of the longest increasing subsequence that ends at arr[i]')
        ],
        stats: ['comparisons', 'cells_filled'],
        legend: [
            { swatch: 'default', key: 'default', text: 'Default' },
            { swatch: 'computing', key: 'dp_computing', text: 'Computing' },
            { swatch: 'reading', key: 'reading', text: 'Reading' },
            { swatch: 'writing', key: 'writing', text: 'Writing' },
            { swatch: 'result', key: 'dp_result', text: 'Result' },
            { swatch: 'found', key: 'lis_member', text: 'In the Subsequence' }
        ],

        data: function() { return { arr: AV.randomArray(10, 5, 99) }; },

        frame: function(data) {
            return Object.assign(AV.arrayFrame(data.arr), {
                dp: { values: data.arr.map(function() { return null; }) }
            });
        },

        steps: function(data) {
            var arr = data.arr;
            var dp = [];
            var previous = [];
            var steps = [];

            arr.forEach(function(a, i) {
                dp[i] = 1;
                steps.push({ type: 'LIS_BASE', i: i, a: a });
                AV.range(0, i - 1).forEach(function(j) {
                    var pair = { i: i, j: j, a: a, b: arr[j], length: dp[j] + 1, known: dp[i] };
                    steps.push(Object.assign({ type: 'LIS_COMPARE' }, pair));
                    if (pair.b >= pair.a || pair.length <= pair.known) return;
                    dp[i] = pair.length;
                    previous[i] = j;
                    steps.push(Object.assign({ type: 'LIS_EXTEND' }, pair));
                });
            });

            var end = dp.indexOf(Math.max.apply(null, dp));
            var list = [];
            steps.push({ type: 'LIS_RESULT', i: end, a: arr[end], length: dp[end] });
            for (var i = end; i !== undefined; i = previous[i]) {
                list.unshift(arr[i]);
                steps.push({ type: 'LIS_TRACE', i: i, a: arr[i], j: previous[i], b: arr[previous[i]] });
            }
            steps.push({ type: 'LIS_LIST', list: list }, { type: 'DONE' });
            return steps;
        }
    };
})();
