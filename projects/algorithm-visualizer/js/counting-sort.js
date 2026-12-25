/* ===== Counting Sort ===== */

AV['counting-sort'] = { name: 'Counting Sort' };

AV['counting-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Counts occurrences of each value, computes a cumulative (prefix) sum, then places each element into its final output position — O(n+k), non-comparison-based and stable.' }
];

AV['counting-sort'].depRules = [
    { name: 'Time (Best/Avg/Worst)', role: 'O(n + k) — linear in input size and value range', type: 'good' },
    { name: 'Space', role: 'O(n + k) — count array + output array', type: 'bad' },
    { name: 'Stable', role: 'Yes — right-to-left placement preserves relative order', type: 'good' },
    { name: 'Adaptive', role: 'No — always O(n+k) regardless of input order', type: 'info' },
    { name: 'Input Constraint', role: 'Integer keys with bounded range k', type: 'bad' },
    { name: 'In-Place', role: 'No — requires auxiliary count and output arrays', type: 'bad' }
];

AV['counting-sort'].details = {
    standard: {
        principles: [
            'Identify the range of values k in the input (e.g., 1..9)',
            'Phase 1 — Count: iterate input; increment count[value] for each element',
            'Phase 2 — Cumulative Sum: convert count[] to prefix sums so count[v] is the number of values ≤ v — one past the last output position of v',
            'Phase 3 — Place: scan input right-to-left; for each element v, place it at output[count[v]-1] and decrement count[v]',
            'Right-to-left scan is essential for stability — equal keys keep their original relative order'
        ],
        concepts: [
            { term: 'Count Array', definition: 'Auxiliary array of size k+1 that records the frequency of each distinct value. After the counting phase, count[v] = number of occurrences of v.' },
            { term: 'Cumulative Sum (Prefix)', definition: 'Transforms count[] so that count[v] equals the number of elements less-than-or-equal-to v. This gives the one-past-last output position for each value.' },
            { term: 'Stable Placement', definition: 'Scanning input right-to-left and decrementing count[v] after each placement ensures equal keys keep their original order — a prerequisite for using Counting Sort inside Radix Sort.' },
            { term: 'Non-Comparison Sort', definition: 'No element-to-element comparisons are performed — Counting Sort uses value identity as an index, bypassing the Ω(n log n) comparison-sort lower bound.' }
        ],
        tradeoffs: {
            pros: [
                'O(n + k) time — linear when k is bounded',
                'Stable sorting — preserves relative order of equal keys',
                'Simple to implement — three clean phases',
                'Acts as the stable inner sort for Radix Sort',
                'Predictable: performance independent of input order'
            ],
            cons: [
                'Only works on integer keys (or keys mappable to integers)',
                'O(n + k) extra space — impractical if k ≫ n',
                'Not in-place — requires a separate output array',
                'Not useful for general comparable data (strings, custom objects without ordering keys)'
            ],
            whenToUse: 'Use Counting Sort when keys are small integers within a bounded range (k = O(n)), when stability is required, or as the inner sort in Radix Sort. Avoid when the value range k is much larger than the input size n.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    COUNT_VALUE: {
        label: 'COUNT', stat: 'reads',
        say: ['av.log.cs_count', 'Read arr[{i}]={value}: count[{value}] becomes {count}'],
        apply: function(frame, step) {
            frame.count.values[step.value] = step.count;
            frame.now.state = AV.mark([step.i], 'reading');
            frame.now.count = AV.mark([step.value], 'writing');
        }
    },

    COUNT_SUM: {
        label: 'SUM', pace: 0.7,
        say: ['av.log.cs_sum', 'count[{v}] = {own} + count[{prev}] = {sum} — the number of values ≤ {v}'],
        apply: function(frame, step) {
            frame.count.values[step.v] = step.sum;
            frame.now.count = AV.mark([step.prev], 'reading');
            frame.now.count[step.v] = 'writing';
        }
    },

    COUNT_PLACE: {
        label: 'PLACE',
        say: ['av.log.cs_place', 'arr[{i}]={value} goes to output[{out}], count[{value}] becomes {out}'],
        apply: function(frame, step) {
            frame.stats.reads++;
            frame.stats.writes++;
            frame.output.values[step.out] = step.value;
            frame.count.values[step.value] = step.out;
            frame.now.state = AV.mark([step.i], 'reading');
            frame.now.count = AV.mark([step.value], 'writing');
            frame.now.output = AV.mark([step.out], 'writing');
        }
    },

    COPY_BACK: {
        label: 'WRITE',
        say: ['av.log.cs_copy', 'Copy output[ ] back to the array'],
        apply: function(frame) {
            frame.arr = frame.output.values.slice();
            frame.stats.writes += frame.arr.length;
            frame.now.state = AV.mark(AV.range(0, frame.arr.length - 1), 'writing');
        }
    }
});

AV['counting-sort'].standard = AV.sorting({
    view: [
        AV.parts.bars,
        AV.parts.cells('count', 'av.cs.count', 'count[ ]'),
        AV.parts.cells('output', 'av.cs.output', 'output[ ]')
    ],
    stats: ['reads', 'writes'],
    legend: [
        { swatch: 'default', key: 'default', text: 'Default' },
        { swatch: 'reading', key: 'reading', text: 'Reading' },
        { swatch: 'writing', key: 'writing', text: 'Writing' },
        { swatch: 'sorted', key: 'sorted', text: 'Sorted' }
    ],
    say: {
        PASS: function(step) {
            return {
                count: ['av.log.cs_phase_count', 'Phase 1: count how many times each value occurs'],
                sum: ['av.log.cs_phase_sum', 'Phase 2: add up the counts from left to right'],
                place: ['av.log.cs_phase_place', 'Phase 3: put the values in their places, from right to left']
            }[step.phase];
        }
    },

    /* k is the largest value that may occur */
    data: function() {
        return { arr: AV.randomArray(15, 1, 9), k: 9 };
    },

    frame: function(data) {
        var frame = AV.arrayFrame(data.arr);
        frame.count = { values: new Array(data.k + 1).fill(0) };
        frame.output = { values: new Array(data.arr.length).fill(null) };
        return frame;
    },

    steps: function(data) {
        var arr = data.arr;
        var count = new Array(data.k + 1).fill(0);
        var output = [];
        var steps = [];

        steps.push({ type: 'PASS', phase: 'count' });
        arr.forEach(function(value, i) {
            count[value]++;
            steps.push({ type: 'COUNT_VALUE', i: i, value: value, count: count[value] });
        });

        steps.push({ type: 'PASS', phase: 'sum' });
        for (var v = 1; v <= data.k; v++) {
            var own = count[v];
            count[v] += count[v - 1];
            steps.push({ type: 'COUNT_SUM', v: v, prev: v - 1, own: own, sum: count[v] });
        }

        steps.push({ type: 'PASS', phase: 'place' });
        for (var i = arr.length - 1; i >= 0; i--) {
            count[arr[i]]--;
            output[count[arr[i]]] = arr[i];
            steps.push({ type: 'COUNT_PLACE', i: i, value: arr[i], out: count[arr[i]] });
        }

        steps.push({ type: 'COPY_BACK' }, AV.sorted(output, 0, arr.length - 1), { type: 'DONE' });
        return steps;
    }
});
