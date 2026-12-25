/* ===== Bubble Sort ===== */

AV['bubble-sort'] = { name: 'Bubble Sort' };

AV['bubble-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Bubble Sort: repeatedly steps through the array, compares adjacent elements, and swaps them if they are in the wrong order. Each pass bubbles the largest unsorted element to its correct position.' }
];

AV['bubble-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n) — already sorted array', type: 'good' },
    { name: 'Time (Average)', role: 'O(n²) — quadratic', type: 'bad' },
    { name: 'Time (Worst)', role: 'O(n²) — reverse sorted', type: 'bad' },
    { name: 'Space', role: 'O(1) — in-place sorting', type: 'good' },
    { name: 'Stable', role: 'Yes — equal elements maintain relative order', type: 'good' },
    { name: 'Adaptive', role: 'Yes — faster on nearly sorted data', type: 'good' }
];

AV['bubble-sort'].details = {
    standard: {
        principles: [
            'Compare adjacent elements pairwise from left to right',
            'Swap if the left element is greater than the right element',
            'After each pass, the largest unsorted element "bubbles up" to its final position',
            'Optimization: if no swaps occur during a pass, the array is already sorted — stop early',
            'Each pass reduces the unsorted portion by one element'
        ],
        concepts: [
            { term: 'Pass', definition: 'One complete traversal of the unsorted portion of the array. After pass k, the k-th largest element is in its correct position.' },
            { term: 'Adjacent Swap', definition: 'The fundamental operation: compare arr[j] with arr[j+1] and swap if arr[j] > arr[j+1]. This moves larger values toward the end.' },
            { term: 'Early Termination', definition: 'If a complete pass produces no swaps, the array is sorted. This optimization gives O(n) best-case time for already-sorted input.' },
            { term: 'Stable Sort', definition: 'Bubble Sort never swaps equal elements (only swaps when strictly greater), preserving the relative order of equal values.' }
        ],
        tradeoffs: {
            pros: [
                'Extremely simple to understand and implement',
                'Stable sorting algorithm — preserves order of equal elements',
                'In-place — requires only O(1) extra memory',
                'Adaptive — performs well on nearly sorted data with early termination',
                'Good for educational purposes and small datasets'
            ],
            cons: [
                'O(n²) average and worst case — very slow for large arrays',
                'Significantly slower than O(n log n) algorithms like Merge Sort or Quick Sort',
                'Many unnecessary comparisons even when elements are far from their target position',
                'Moves the elements slowly — a swap costs two writes and shifts an element by only one position'
            ],
            whenToUse: 'Best for educational purposes, very small arrays (< 50 elements), or nearly sorted data where early termination provides a real benefit. For production use with large datasets, prefer Quick Sort, Merge Sort, or Tim Sort.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    /* A pass without swaps: everything it went through is in order */
    NO_SWAPS: {
        label: 'SORTED',
        say: ['av.log.no_swaps', 'No swaps in this pass: arr[0..{to}] is already sorted, stop early'],
        apply: function(frame, step) {
            Object.assign(frame.state, AV.mark(AV.range(0, step.to), 'sorted'));
        }
    }
});

AV['bubble-sort'].standard = AV.sorting({
    say: {
        PASS: ['av.log.pass_bubble', 'Pass {pass}: compare the neighbors in arr[0..{to}]']
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var steps = [];

        for (var end = arr.length - 1; end > 0; end--) {
            var swapped = false;
            steps.push({ type: 'PASS', pass: arr.length - end, to: end });

            for (var j = 0; j < end; j++) {
                steps.push(AV.compare(arr, j, j + 1));
                if (arr[j] > arr[j + 1]) {
                    steps.push(AV.swap(arr, j, j + 1));
                    swapped = true;
                }
            }

            if (!swapped) {
                steps.push({ type: 'NO_SWAPS', to: end }, { type: 'DONE' });
                return steps;
            }
            steps.push(AV.sorted(arr, end, end));
        }

        steps.push(AV.sorted(arr, 0, 0), { type: 'DONE' });
        return steps;
    }
});
