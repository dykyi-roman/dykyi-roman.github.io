/* ===== Insertion Sort ===== */

AV['insertion-sort'] = { name: 'Insertion Sort' };

AV['insertion-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Insertion Sort: builds a sorted portion from left to right by taking each element and inserting it into its correct position among the already-sorted elements by shifting larger elements one position to the right.' }
];

AV['insertion-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n) — already sorted array', type: 'good' },
    { name: 'Time (Average)', role: 'O(n²) — quadratic', type: 'bad' },
    { name: 'Time (Worst)', role: 'O(n²) — reverse sorted', type: 'bad' },
    { name: 'Space', role: 'O(1) — in-place sorting', type: 'good' },
    { name: 'Stable', role: 'Yes — equal elements maintain relative order', type: 'good' },
    { name: 'Adaptive', role: 'Yes — faster on nearly sorted data', type: 'good' }
];

AV['insertion-sort'].details = {
    standard: {
        principles: [
            'Start with the first element as a sorted portion of size one',
            'Take the next unsorted element (key) and compare it leftward with sorted elements',
            'Shift each sorted element that is greater than the key one position to the right',
            'Insert the key into the vacated position',
            'Repeat until all elements are in the sorted portion'
        ],
        concepts: [
            { term: 'Key', definition: 'The current element being inserted into the sorted portion. In pass i, the key is arr[i], compared against arr[i−1], arr[i−2], … until its correct position is found.' },
            { term: 'Shifting', definition: 'Moving sorted elements one position to the right to make room for the key. Equivalent to a series of adjacent swaps moving the key leftward.' },
            { term: 'Stable Sort', definition: 'Insertion Sort only swaps when strictly greater (not equal), so equal elements preserve their original relative order.' },
            { term: 'Adaptive', definition: 'On nearly sorted input, the inner loop terminates early for most elements, giving O(n) best-case time. The fewer inversions, the faster it runs.' }
        ],
        tradeoffs: {
            pros: [
                'Simple to understand and implement',
                'Stable sorting algorithm — preserves order of equal elements',
                'In-place — requires only O(1) extra memory',
                'Adaptive — very efficient on nearly sorted or small datasets',
                'Online — can sort elements as they are received'
            ],
            cons: [
                'O(n²) average and worst case — slow for large arrays',
                'Significantly slower than O(n log n) algorithms like Merge Sort or Quick Sort',
                'Many shifts required when elements are far from their target position',
                'Performance degrades significantly on reverse-sorted data'
            ],
            whenToUse: 'Best for small arrays (< 50 elements), nearly sorted data, or as the base case in hybrid algorithms like Tim Sort. Preferred over Selection Sort when stability is required. For large datasets, prefer Quick Sort, Merge Sort, or Tim Sort.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    /* The key joins the sorted part at once: until it finds its place it is one of the highlighted pair */
    TAKE_KEY: {
        label: 'PASS', silent: true, pace: 0.5,
        say: ['av.log.take_key', 'Take the key arr[{i}]={value} and insert it into the sorted arr[0..{to}]'],
        apply: function(frame, step) {
            frame.state[step.i] = 'sorted';
            frame.now.state = AV.mark([step.i], 'comparing');
        }
    }
});

AV['insertion-sort'].standard = AV.sorting({
    say: {
        SORTED: ['av.log.sorted_range', 'arr[{from}..{to}] is sorted']
    },

    /* One element is a sorted part already */
    frame: function(data) {
        var frame = AV.arrayFrame(data.arr);
        frame.state[0] = 'sorted';
        return frame;
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var steps = [];

        for (var i = 1; i < arr.length; i++) {
            steps.push({ type: 'TAKE_KEY', i: i, value: arr[i], to: i - 1 });

            for (var j = i; j > 0; j--) {
                steps.push(AV.compare(arr, j - 1, j));
                if (arr[j - 1] <= arr[j]) break;
                steps.push(AV.swap(arr, j - 1, j));
            }

            steps.push(AV.sorted(arr, 0, i));
        }

        steps.push({ type: 'DONE' });
        return steps;
    }
});
