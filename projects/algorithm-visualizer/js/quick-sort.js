/* ===== Quick Sort ===== */

AV['quick-sort'] = { name: 'Quick Sort' };

AV['quick-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Quick Sort with Lomuto partition: selects the last element as pivot, partitions the array so that elements not larger than the pivot are on the left and larger ones on the right, then recursively sorts both sides.' }
];

AV['quick-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n log n) — balanced partitions', type: 'good' },
    { name: 'Time (Average)', role: 'O(n log n) — expected with random data', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n²) — already sorted or all equal elements', type: 'bad' },
    { name: 'Space', role: 'O(log n) — recursion stack on average, O(n) in the worst case', type: 'good' },
    { name: 'Stable', role: 'No — partitioning may change relative order', type: 'bad' },
    { name: 'Adaptive', role: 'No — with the last element as pivot, sorted input is the worst case', type: 'bad' }
];

AV['quick-sort'].details = {
    standard: {
        principles: [
            'Choose a pivot element (here: last element in the sub-array)',
            'Partition: rearrange so all elements ≤ pivot are on the left, all > pivot are on the right',
            'Place the pivot in its final sorted position between the two groups',
            'Recursively apply the same process to the left and right sub-arrays',
            'Base case: sub-arrays of size 0 or 1 are already sorted'
        ],
        concepts: [
            { term: 'Pivot', definition: 'The element chosen to divide the array. After partitioning, the pivot is in its final sorted position. Lomuto scheme uses the last element.' },
            { term: 'Partition (Lomuto)', definition: 'Scans left to right maintaining a boundary index i. When an element ≤ pivot is found, it is swapped to position i and i advances. After the scan, the pivot is swapped to position i.' },
            { term: 'In-place', definition: 'Quick Sort partitions within the original array using O(log n) stack space for recursion on average, unlike Merge Sort which requires O(n) auxiliary space.' },
            { term: 'Divide and Conquer', definition: 'The array is divided by the pivot into two independent sub-problems. Each sub-array is sorted recursively. No merge step is needed because partitioning places elements in the correct relative order.' }
        ],
        tradeoffs: {
            pros: [
                'Fastest general-purpose sorting in practice — excellent cache locality',
                'In-place — only O(log n) extra space on average for the recursion stack',
                'Average O(n log n) with small constant factors',
                'Behind many standard library sorts (C++ std::sort starts as Quick Sort, Java sorts primitives with a dual-pivot version)',
                'Easy to parallelize — sub-arrays are independent after partitioning'
            ],
            cons: [
                'O(n²) worst case on already sorted or nearly sorted input (Lomuto scheme)',
                'Not stable — equal elements may be reordered',
                'Performance highly dependent on pivot selection',
                'Recursion depth can reach O(n) in worst case, risking stack overflow'
            ],
            whenToUse: 'Best general-purpose sort for in-memory arrays. Prefer over Merge Sort when auxiliary space is limited. Avoid on nearly sorted data without randomized pivot. For stability, use Merge Sort. For small arrays, Insertion Sort is faster.'
        }
    }
};

/* ===== Steps ===== */
AV['quick-sort'].standard = AV.sorting({
    say: {
        PASS: ['av.log.partition', 'Partition arr[{low}..{high}] around the pivot arr[{high}]={pivot}']
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var steps = [];

        /* Lomuto: arr[low..i-1] holds what is not larger than the pivot */
        function partition(low, high) {
            var i = low;
            steps.push({ type: 'PASS', low: low, high: high, pivot: arr[high] });

            for (var j = low; j < high; j++) {
                steps.push(AV.compare(arr, j, high));
                if (arr[j] <= arr[high]) {
                    if (i !== j) steps.push(AV.swap(arr, i, j));
                    i++;
                }
            }

            if (i !== high) steps.push(AV.swap(arr, i, high));
            steps.push(AV.sorted(arr, i, i));
            return i;
        }

        function sort(low, high) {
            if (low > high) return;
            if (low === high) {
                steps.push(AV.sorted(arr, low, low));
                return;
            }
            var pivot = partition(low, high);
            sort(low, pivot - 1);
            sort(pivot + 1, high);
        }

        sort(0, arr.length - 1);
        steps.push({ type: 'DONE' });
        return steps;
    }
});
