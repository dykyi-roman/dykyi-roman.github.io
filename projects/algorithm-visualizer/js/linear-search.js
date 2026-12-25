/* ===== Linear Search ===== */

AV['linear-search'] = { name: 'Linear Search' };

AV['linear-search'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Linear Search: scans the array from left to right, comparing each element with the target value. Returns the index of the first match or reports that the target is not found.' }
];

AV['linear-search'].depRules = [
    { name: 'Time (Best)', role: 'O(1) — target is the first element', type: 'good' },
    { name: 'Time (Average)', role: 'O(n) — linear', type: 'info' },
    { name: 'Time (Worst)', role: 'O(n) — target at the end or absent', type: 'bad' },
    { name: 'Space', role: 'O(1) — no extra memory', type: 'good' },
    { name: 'Sorted Input Required', role: 'No — works on any array', type: 'good' },
    { name: 'Duplicates', role: 'Returns the first of the equal elements', type: 'good' }
];

AV['linear-search'].details = {
    standard: {
        principles: [
            'Start from the first element and move sequentially to the right',
            'Compare each element with the target value',
            'If a match is found, return its index immediately',
            'If the end of the array is reached without a match, report "not found"',
            'No preprocessing or sorting of the input is required'
        ],
        concepts: [
            { term: 'Sequential Scan', definition: 'Visiting each element one by one in order. The simplest search strategy with no special data structure requirements.' },
            { term: 'Comparison', definition: 'The fundamental operation: check if arr[i] equals the target. Each comparison eliminates exactly one element.' },
            { term: 'Target', definition: 'The value being searched for. Linear Search works with any data type that supports equality comparison.' },
            { term: 'Sentinel Variant', definition: 'Place the target at the end of the array as a sentinel to eliminate the bounds check in each iteration, reducing constant factors.' }
        ],
        tradeoffs: {
            pros: [
                'Simplest search algorithm — easy to understand and implement',
                'Works on unsorted arrays — no preprocessing needed',
                'O(1) extra space — no auxiliary data structures',
                'Good for small datasets or one-time searches',
                'Works with any data type that supports equality check'
            ],
            cons: [
                'O(n) time — slow for large datasets',
                'Does not exploit sorted order — Binary Search is faster for sorted arrays',
                'Must scan the entire array when the target is absent',
                'No benefit from repeated queries on the same data'
            ],
            whenToUse: 'Best for small or unsorted collections, one-time searches, or when the cost of sorting exceeds the search benefit. For sorted data or frequent queries, prefer Binary Search or hash-based lookups.'
        }
    }
};

/* ===== Steps ===== */
AV['linear-search'].standard = AV.searching({
    data: AV.searchData,

    steps: function(data) {
        var arr = data.arr, target = data.target;
        var steps = [];

        for (var i = 0; i < arr.length; i++) {
            steps.push({ type: 'SCAN', index: i, value: arr[i], target: target });
            if (arr[i] === target) return steps.concat(AV.found(arr, i));
        }

        return steps.concat(AV.notFound(target));
    }
});
