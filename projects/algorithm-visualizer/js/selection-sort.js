/* ===== Selection Sort ===== */

AV['selection-sort'] = { name: 'Selection Sort' };

AV['selection-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Selection Sort: finds the minimum element in the unsorted portion and swaps it with the first unsorted element. Each pass places one element in its final position with at most one swap.' }
];

AV['selection-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n²) — always scans entire unsorted portion', type: 'bad' },
    { name: 'Time (Average)', role: 'O(n²) — quadratic', type: 'bad' },
    { name: 'Time (Worst)', role: 'O(n²) — quadratic', type: 'bad' },
    { name: 'Space', role: 'O(1) — in-place sorting', type: 'good' },
    { name: 'Stable', role: 'No — swaps can change relative order of equal elements', type: 'bad' },
    { name: 'Swaps', role: 'O(n) — at most n−1 swaps (fewer than Bubble Sort)', type: 'good' }
];

AV['selection-sort'].details = {
    standard: {
        principles: [
            'Divide the array into sorted (left) and unsorted (right) portions',
            'Find the minimum element in the unsorted portion by scanning left to right',
            'Swap the minimum with the first unsorted element',
            'Move the sorted boundary one position to the right',
            'Repeat until the entire array is sorted'
        ],
        concepts: [
            { term: 'Selection', definition: 'The core operation: scan the unsorted portion to find the minimum element. This requires n−i−1 comparisons in pass i.' },
            { term: 'In-place', definition: 'Selection Sort uses only O(1) extra memory — a single variable to track the minimum index. No auxiliary arrays needed.' },
            { term: 'Unstable', definition: 'Swapping the minimum to the front can jump over equal elements, changing their relative order. For example, [2a, 2b, 1] becomes [1, 2b, 2a].' },
            { term: 'Minimum Swaps', definition: 'Each pass performs at most one swap, so there are at most n−1 of them. For distinct values no other sort needs fewer swaps, and Bubble Sort needs far more.' }
        ],
        tradeoffs: {
            pros: [
                'Simple to understand and implement',
                'Minimizes the number of swaps — O(n) swaps vs O(n²) for Bubble Sort',
                'In-place — requires only O(1) extra memory',
                'Performance is predictable — always O(n²) regardless of input order',
                'Good when writes/swaps are expensive (e.g., flash memory)'
            ],
            cons: [
                'O(n²) in all cases — no best-case improvement for sorted input',
                'Not stable — equal elements may change relative order',
                'Not adaptive — does not benefit from partially sorted data',
                'Significantly slower than O(n log n) algorithms for large datasets'
            ],
            whenToUse: 'Best when swap cost is high and comparison cost is low, for small datasets, or when simplicity is valued over performance. When stability matters, prefer Insertion Sort. For large datasets, prefer Quick Sort, Merge Sort, or Tim Sort.'
        }
    }
};

/* ===== Steps ===== */
AV['selection-sort'].standard = AV.sorting({
    say: {
        PASS: ['av.log.pass_selection', 'Pass {pass}: find the minimum of arr[{from}..{to}]']
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var last = arr.length - 1;
        var steps = [];

        for (var i = 0; i < last; i++) {
            var min = i;
            steps.push({ type: 'PASS', pass: i + 1, from: i, to: last });

            for (var j = i + 1; j <= last; j++) {
                steps.push(AV.compare(arr, j, min));
                if (arr[j] < arr[min]) min = j;
            }

            if (min !== i) steps.push(AV.swap(arr, i, min));
            steps.push(AV.sorted(arr, i, i));
        }

        steps.push(AV.sorted(arr, last, last), { type: 'DONE' });
        return steps;
    }
});
