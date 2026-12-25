/* ===== Heap Sort ===== */

AV['heap-sort'] = { name: 'Heap Sort' };

AV['heap-sort'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Max-Heap based Heap Sort: builds a max-heap from the array, then repeatedly extracts the maximum element and places it at the end. Uses sift-down to restore the heap property after each extraction. Guarantees O(n log n) in all cases with O(1) extra space.' }
];

AV['heap-sort'].depRules = [
    { name: 'Time (Best)', role: 'O(n log n) for distinct keys, O(n) if all keys are equal', type: 'good' },
    { name: 'Time (Average)', role: 'O(n log n) — guaranteed', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n log n) — no degradation', type: 'good' },
    { name: 'Space', role: 'O(1) — in-place sorting', type: 'good' },
    { name: 'Stable', role: 'No — heap operations may reorder equal elements', type: 'bad' },
    { name: 'Adaptive', role: 'No — sorted input gives no advantage', type: 'info' }
];

AV['heap-sort'].details = {
    standard: {
        principles: [
            'Build a max-heap from the unsorted array using bottom-up heapify',
            'The max-heap property ensures every parent node is greater than or equal to its children',
            'Repeatedly extract the maximum element (root) and place it at the end of the array',
            'After each extraction, restore the heap property with a sift-down operation from the root',
            'Array indices encode the tree implicitly: for node at index i, left child = 2i+1, right child = 2i+2'
        ],
        concepts: [
            { term: 'Binary Heap', definition: 'A complete binary tree stored in an array where every parent ≥ its children (max-heap). The root at index 0 always holds the maximum value.' },
            { term: 'Heapify (Sift-Down)', definition: 'Starting at a node, compare with both children and swap with the larger child if necessary. Repeat down the tree until the heap property is restored. O(log n) per call.' },
            { term: 'Build Heap', definition: 'Process all non-leaf nodes from bottom to top, calling heapify on each. Despite n/2 calls to heapify, the total work is O(n) due to decreasing tree heights at lower levels.' },
            { term: 'Extract Max', definition: 'Swap the root (maximum) with the last unsorted element, reduce the heap size by one, and sift-down the new root. Each extraction costs O(log n).' }
        ],
        tradeoffs: {
            pros: [
                'Guaranteed O(n log n) time in all cases — no worst-case degradation',
                'In-place sorting — only O(1) extra memory',
                'Needs no recursion — sift-down is a simple loop',
                'Combines best of Merge Sort (guaranteed performance) and Quick Sort (in-place)',
                'Often used as the fallback in Introsort to guarantee worst-case bounds'
            ],
            cons: [
                'Not stable — equal elements may change relative order during heap operations',
                'Poor cache locality due to non-sequential parent-child memory access patterns',
                'Typically slower than Quick Sort in practice due to higher constant factors',
                'More complex to implement correctly than simpler O(n²) algorithms'
            ],
            whenToUse: 'Use when guaranteed O(n log n) worst-case is required with O(1) space. Ideal for systems with strict memory constraints. Often part of Introsort (hybrid with Quick Sort). Prefer Quick Sort for average-case speed, Merge Sort when stability is needed.'
        }
    }
};

/* ===== Steps ===== */
AV['heap-sort'].standard = AV.sorting({
    say: {
        PASS: function(step) {
            return step.phase === 'build'
                ? ['av.log.heap_build', 'Phase 1: build a max-heap out of arr[0..{to}]']
                : ['av.log.heap_extract_phase', 'Phase 2: move the maximums behind the heap one by one'];
        },
        COMPARE: function(step) {
            return step.right
                ? ['av.log.heap_compare_right', 'Compare the largest so far arr[{i}]={a} with the right child arr[{j}]={b}']
                : ['av.log.heap_compare_left', 'Compare the parent arr[{i}]={a} with the left child arr[{j}]={b}'];
        },
        SWAP: function(step) {
            return step.extract
                ? ['av.log.heap_extract', 'Move the maximum behind the heap: swap arr[{i}]={a} ↔ arr[{j}]={b}']
                : ['av.log.heap_sift', 'Sift down: swap the parent arr[{i}]={a} ↔ the larger child arr[{j}]={b}'];
        }
    },

    steps: function(data) {
        var arr = data.arr.slice();
        var last = arr.length - 1;
        var steps = [];

        /* The heap is arr[0..end] */
        function siftDown(root, end) {
            while (2 * root + 1 <= end) {
                var left = 2 * root + 1;
                var right = left + 1;
                var largest = root;

                steps.push(AV.compare(arr, root, left));
                if (arr[left] > arr[root]) largest = left;

                if (right <= end) {
                    steps.push(Object.assign(AV.compare(arr, largest, right), { right: true }));
                    if (arr[right] > arr[largest]) largest = right;
                }

                if (largest === root) return;
                steps.push(AV.swap(arr, root, largest));
                root = largest;
            }
        }

        steps.push({ type: 'PASS', phase: 'build', to: last });
        for (var i = Math.floor(arr.length / 2) - 1; i >= 0; i--) siftDown(i, last);

        steps.push({ type: 'PASS', phase: 'extract' });
        for (var end = last; end > 0; end--) {
            steps.push(Object.assign(AV.swap(arr, 0, end), { extract: true }), AV.sorted(arr, end, end));
            siftDown(0, end - 1);
        }

        steps.push(AV.sorted(arr, 0, 0), { type: 'DONE' });
        return steps;
    }
});
