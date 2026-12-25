/* ===== Binary Search ===== */

AV['binary-search'] = { name: 'Binary Search' };

AV['binary-search'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Binary Search: repeatedly divides a sorted array in half, comparing the middle element with the target. Eliminates half the remaining elements with each comparison, achieving O(log n) time.' }
];

AV['binary-search'].depRules = [
    { name: 'Time (Best)', role: 'O(1) — target is the middle element', type: 'good' },
    { name: 'Time (Average)', role: 'O(log n) — logarithmic', type: 'good' },
    { name: 'Time (Worst)', role: 'O(log n) — target absent or found by the last comparison', type: 'info' },
    { name: 'Space', role: 'O(1) — iterative, no extra memory', type: 'good' },
    { name: 'Sorted Input Required', role: 'Yes — array must be pre-sorted', type: 'bad' },
    { name: 'Duplicates', role: 'Returns any of the equal elements, not always the first', type: 'info' }
];

AV['binary-search'].details = {
    standard: {
        principles: [
            'The array must be sorted before binary search can be applied',
            'Compare the target with the middle element of the current range',
            'If the target equals the middle element, the search is complete',
            'If the target is smaller, discard the right half and search the left',
            'If the target is larger, discard the left half and search the right'
        ],
        concepts: [
            { term: 'Divide and Conquer', definition: 'A strategy that splits a problem into smaller subproblems. Binary Search halves the search space with each comparison, reducing the problem size exponentially.' },
            { term: 'Search Space', definition: 'The range of indices [low..high] where the target may exist. Initially the entire array; shrinks by half after each comparison.' },
            { term: 'Mid-Point Calculation', definition: 'mid = ⌊(low + high) / 2⌋ picks the center of the current range. Where integers have a fixed size, low + high can overflow, so it is written as low + ⌊(high − low) / 2⌋.' },
            { term: 'Logarithmic Elimination', definition: 'Each comparison eliminates at least half of the remaining elements. For n elements, at most ⌊log₂ n⌋ + 1 comparisons are needed.' }
        ],
        tradeoffs: {
            pros: [
                'O(log n) time — extremely fast for large datasets',
                'O(1) extra space — no auxiliary data structures needed',
                'Simple and predictable — easy to analyze and implement',
                'Shows where an absent value would be inserted — the basis of range queries',
                'Optimal for sorted static data with frequent lookups'
            ],
            cons: [
                'Requires sorted input — sorting costs O(n log n) if not already sorted',
                'Not efficient for small arrays — linear search has lower overhead',
                'Poor for dynamic data — insertions/deletions break sorted order',
                'Only works with random-access data structures (arrays, not linked lists)'
            ],
            whenToUse: 'Best for large, sorted, static datasets with frequent search queries. If the data changes often, consider balanced BSTs or hash tables. For small arrays (n < 16), linear search may be faster due to lower overhead.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    /* Three-way: less, equal or greater */
    CHECK: {
        stat: 'comparisons',
        say: ['av.log.bs_check', 'Check arr[{mid}]={value} vs target={target} (range [{low}..{high}])'],
        apply: function(frame, step) {
            frame.now.state = AV.mark([step.mid], 'comparing');
            frame.pointers = { L: step.low, M: step.mid, H: step.high };
        }
    }
});

AV['binary-search'].standard = AV.searching({
    view: [AV.parts.target, AV.parts.bars, AV.parts.pointers],

    steps: function(data) {
        var arr = data.arr, target = data.target;
        var low = 0, high = arr.length - 1;
        var steps = [];

        while (low <= high) {
            var mid = Math.floor((low + high) / 2);
            steps.push({ type: 'CHECK', mid: mid, value: arr[mid], target: target, low: low, high: high });

            if (arr[mid] === target) return steps.concat(AV.found(arr, mid));
            if (arr[mid] < target) {
                steps.push(AV.eliminate(arr, mid, target, [low, mid], [mid + 1, high]));
                low = mid + 1;
            } else {
                steps.push(AV.eliminate(arr, mid, target, [mid, high], [low, mid - 1]));
                high = mid - 1;
            }
        }

        return steps.concat(AV.notFound(target));
    }
});
