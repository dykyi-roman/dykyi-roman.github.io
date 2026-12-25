/* ===== Jump Search ===== */

AV['jump-search'] = { name: 'Jump Search' };

AV['jump-search'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic Jump Search: jumps through a sorted array in blocks of √n elements, then performs a linear scan within the identified block. Achieves O(√n) time — faster than linear, simpler than binary.' }
];

AV['jump-search'].depRules = [
    { name: 'Time (Best)', role: 'O(1) — target is the first element', type: 'good' },
    { name: 'Time (Average)', role: 'O(√n) — sublinear', type: 'info' },
    { name: 'Time (Worst)', role: 'O(√n) — target at the end of the last block', type: 'info' },
    { name: 'Space', role: 'O(1) — no extra memory', type: 'good' },
    { name: 'Sorted Input Required', role: 'Yes — array must be pre-sorted', type: 'bad' },
    { name: 'Optimal Block', role: '√n — balances jump and scan cost', type: 'info' }
];

AV['jump-search'].details = {
    standard: {
        principles: [
            'The array must be sorted before applying Jump Search',
            'Jump ahead by a fixed block size (√n) checking the boundary element',
            'If the boundary element is less than the target, skip the entire block',
            'Once a block is found where the target may reside, perform a linear scan within it',
            'The optimal block size √n minimizes the total number of comparisons'
        ],
        concepts: [
            { term: 'Block Size √n', definition: 'The optimal jump step is the square root of the array length. This balances the number of jumps (√n) with the linear scan size (√n), yielding O(√n) total comparisons.' },
            { term: 'Jump Phase', definition: 'The first phase skips entire blocks by checking only the last element. If arr[blockEnd] < target, the target cannot be in this block, so we jump ahead.' },
            { term: 'Linear Scan Phase', definition: 'Once the correct block is identified, a sequential search within the block finds the exact position. This is at most √n comparisons.' },
            { term: 'Optimal Step Size', definition: 'The step size √n minimizes the worst case: too small means too many scans, too large means too many jumps. √n is the mathematical sweet spot.' }
        ],
        tradeoffs: {
            pros: [
                'O(√n) time — significantly faster than linear search',
                'Simpler to implement than binary search',
                'Only requires backward traversal once — good for systems where jumping back is costly',
                'O(1) extra space — no recursion or auxiliary structures',
                'Works well when binary search overhead is not justified'
            ],
            cons: [
                'Slower than binary search O(log n) for large datasets',
                'Requires sorted input — sorting costs O(n log n)',
                'The further the target is from the start, the more blocks have to be jumped over',
                'Not adaptive — does not narrow search space as aggressively as binary search'
            ],
            whenToUse: 'Best when the data is sorted and jumping forward is cheap, but going back is expensive (e.g., blocks read from slow storage). A linked list does not fit: it has no way to jump. For arrays in memory, binary search is usually better.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    /* Compares the target with the last element of the block [from..index] */
    JUMP: {
        stat: 'comparisons',
        say: ['av.log.jump', 'Jump to the end of the block [{from}..{index}]: arr[{index}]={value} vs target={target}'],
        apply: function(frame, step) {
            frame.now.state = AV.mark([step.index], 'comparing');
        }
    },

    /* No more jumps: scan the block */
    BLOCK: {
        label: 'SCAN', pace: 0.5,
        say: ['av.log.block', 'arr[{index}]={value} ≥ {target}: the target can only be in the block [{from}..{index}]'],
        apply: function(frame, step) {
            AV.excludeBars(frame, step.index + 1, frame.arr.length - 1);
        }
    }
});

AV['jump-search'].standard = AV.searching({
    view: [
        AV.parts.row([
            AV.parts.note('jump-search.jump_label', 'Jump:', function(frame, data) {
                return '⌊√' + data.arr.length + '⌋ = ' + Math.floor(Math.sqrt(data.arr.length));
            }),
            AV.parts.target
        ]),
        AV.parts.bars
    ],

    say: {
        /* The scan has gone past the place of the target */
        NOT_FOUND: function(step) {
            return step.value > step.target
                ? ['av.log.not_found_passed', '{value} > {target}, and the array is sorted: the target {target} is not in the array']
                : AV.stepTypes.NOT_FOUND.say;
        }
    },

    steps: function(data) {
        var arr = data.arr, target = data.target;
        var last = arr.length - 1;
        var size = Math.floor(Math.sqrt(arr.length));
        var steps = [];

        for (var from = 0; from <= last; from += size) {
            var end = Math.min(from + size - 1, last);
            steps.push({ type: 'JUMP', index: end, value: arr[end], target: target, from: from });
            if (arr[end] >= target) {
                steps.push({ type: 'BLOCK', index: end, value: arr[end], target: target, from: from });
                break;
            }
            steps.push(AV.eliminate(arr, end, target, [from, end], [end + 1, last]));
        }

        for (var i = from; i <= last; i++) {
            steps.push({ type: 'SCAN', index: i, value: arr[i], target: target });
            if (arr[i] >= target) break;
        }

        return steps.concat(arr[i] === target ? AV.found(arr, i) : AV.notFound(target, { value: arr[i] }));
    }
});
