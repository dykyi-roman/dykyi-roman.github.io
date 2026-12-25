/* ===== Merge Sort ===== */

AV['merge-sort'] = { name: 'Merge Sort' };

AV['merge-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic top-down Merge Sort: recursively divides the array in half until sub-arrays have one element, then merges pairs of sorted sub-arrays back together by comparing and placing elements in order. Guarantees O(n log n) time in all cases.' }
];

AV['merge-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n log n) — always divides and merges', type: 'good' },
    { name: 'Time (Average)', role: 'O(n log n) — guaranteed', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n log n) — no degradation', type: 'good' },
    { name: 'Space', role: 'O(n) — auxiliary array for merging', type: 'bad' },
    { name: 'Stable', role: 'Yes — equal elements maintain relative order', type: 'good' },
    { name: 'Adaptive', role: 'No — always O(n log n) regardless of input', type: 'info' }
];

AV['merge-sort'].details = {
    standard: {
        principles: [
            'Recursively divide the array into two halves until each sub-array has one element',
            'A single-element sub-array is inherently sorted (base case)',
            'Merge two sorted sub-arrays by comparing their front elements and placing the smaller one first',
            'Continue merging until all elements are combined into one fully sorted array',
            'The divide step takes O(log n) levels; each level does O(n) work during merges'
        ],
        concepts: [
            { term: 'Divide', definition: 'Split the array at the midpoint into left and right halves. This continues recursively until sub-arrays have one element each.' },
            { term: 'Conquer (Merge)', definition: 'Combine two sorted sub-arrays into one sorted array by repeatedly picking the smaller front element. Requires O(n) auxiliary space for temporary storage.' },
            { term: 'Stable Sort', definition: 'When left and right elements are equal, the left element is placed first, preserving the original relative order of equal values.' },
            { term: 'Guaranteed O(n log n)', definition: 'Unlike Quick Sort, Merge Sort always divides evenly and always does O(n) work per level. There is no worst-case degradation.' }
        ],
        tradeoffs: {
            pros: [
                'Guaranteed O(n log n) time in all cases — no worst-case degradation',
                'Stable sorting algorithm — preserves order of equal elements',
                'Excellent for sorting linked lists — no random access needed',
                'Predictable performance — not sensitive to input order',
                'Natural choice for external sorting (sorting data too large for memory)'
            ],
            cons: [
                'Requires O(n) auxiliary space for merging — not in-place',
                'Slower than Quick Sort in practice due to higher constant factors and cache misses',
                'Overhead of recursive function calls for small sub-arrays',
                'Memory allocation for temporary arrays can be expensive'
            ],
            whenToUse: 'Use Merge Sort when stability is required, when guaranteed O(n log n) worst-case is needed, for linked lists, or for external sorting. For in-memory arrays where space is a concern, prefer Quick Sort.'
        }
    }
};

/* ===== Steps ===== */

/* The halves are read from the copies, not from the array: the columns under them are being overwritten */
AV.defineSteps({
    MERGE: {
        say: ['av.log.merge', 'Merge arr[{left}..{mid}] with arr[{next}..{right}]: copy both halves to the buffer'],
        apply: function(frame, step) {
            frame.left = { from: step.left, values: frame.arr.slice(step.left, step.next), state: {} };
            frame.right = { from: step.next, values: frame.arr.slice(step.next, step.right + 1), state: {} };
            frame.state = AV.mark(AV.range(step.left, step.right), 'merging');
        }
    },

    MERGE_COMPARE: {
        label: 'COMPARE', stat: 'comparisons',
        say: ['av.log.merge_compare', 'Compare {a} from the left half with {b} from the right half'],
        apply: function(frame, step) {
            frame.now.left = AV.mark([step.i], 'comparing');
            frame.now.right = AV.mark([step.j], 'comparing');
        }
    },

    /* from — the half the value comes from, at — its place there, k — where it goes */
    MERGE_WRITE: {
        label: 'WRITE', stat: 'writes', pace: 0.5,
        say: ['av.log.write', 'Write {value} to arr[{k}]'],
        apply: function(frame, step) {
            frame.arr[step.k] = step.value;
            delete frame.state[step.k];
            frame.now.state = AV.mark([step.k], 'writing');
            frame.now[step.from] = AV.mark([step.at], 'writing');
            frame[step.from].state[step.at] = 'used';
        }
    }
});

AV['merge-sort'].standard = AV.sorting({
    view: [
        AV.parts.bars,
        AV.parts.row([
            AV.parts.cells('left', 'av.merge.left', 'copy of the left half'),
            AV.parts.cells('right', 'av.merge.right', 'copy of the right half')
        ])
    ],
    stats: ['comparisons', 'writes'],
    legend: [
        { swatch: 'default', key: 'default', text: 'Default' },
        { swatch: 'merging', key: 'merging', text: 'Being Merged' },
        { swatch: 'comparing', key: 'comparing', text: 'Comparing' },
        { swatch: 'writing', key: 'writing', text: 'Writing' },
        { swatch: 'sorted', key: 'sorted', text: 'Sorted' }
    ],

    frame: function(data) {
        var frame = AV.arrayFrame(data.arr);
        frame.left = { values: [] };
        frame.right = { values: [] };
        return frame;
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var steps = [];

        function merge(left, mid, right) {
            var a = arr.slice(left, mid + 1);
            var b = arr.slice(mid + 1, right + 1);
            var i = 0, j = 0;
            steps.push({ type: 'MERGE', left: left, mid: mid, next: mid + 1, right: right });

            for (var k = left; k <= right; k++) {
                var fromLeft = j === b.length;
                if (i < a.length && j < b.length) {
                    steps.push({ type: 'MERGE_COMPARE', i: i, j: j, a: a[i], b: b[j] });
                    fromLeft = a[i] <= b[j];   /* the left one goes first when they are equal: the sort is stable */
                }
                arr[k] = fromLeft ? a[i] : b[j];
                steps.push({ type: 'MERGE_WRITE', from: fromLeft ? 'left' : 'right', at: fromLeft ? i++ : j++, k: k, value: arr[k] });
            }
        }

        function sort(left, right) {
            if (left >= right) return;
            var mid = Math.floor((left + right) / 2);
            sort(left, mid);
            sort(mid + 1, right);
            merge(left, mid, right);
        }

        sort(0, arr.length - 1);
        steps.push(AV.sorted(arr, 0, arr.length - 1), { type: 'DONE' });
        return steps;
    }
});
