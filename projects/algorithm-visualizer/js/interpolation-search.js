/* ===== Interpolation Search ===== */

AV['interpolation-search'] = { name: 'Interpolation Search' };

AV['interpolation-search'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Interpolation Search estimates the probe position using the interpolation formula, adapting to the data distribution. Achieves O(log log n) on uniform data but degrades to O(n) on skewed distributions.' }
];

AV['interpolation-search'].depRules = [
    { name: 'Time (Best)', role: 'O(1) — target at probe position', type: 'good' },
    { name: 'Time (Average)', role: 'O(log log n) — on uniform data', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n) — skewed distribution', type: 'bad' },
    { name: 'Space', role: 'O(1) — iterative, no extra memory', type: 'good' },
    { name: 'Sorted Input Required', role: 'Yes — array must be pre-sorted', type: 'bad' },
    { name: 'Uniform Data', role: 'Best with uniformly distributed values', type: 'info' }
];

AV['interpolation-search'].details = {
    standard: {
        principles: [
            'The array must be sorted before interpolation search can be applied',
            'Estimate probe position using: pos = low + ⌊((target − arr[low]) / (arr[high] − arr[low])) × (high − low)⌋',
            'If the probe element equals the target, the search is complete',
            'If the probe element is less than the target, eliminate the left portion and search right',
            'If the probe element is greater, eliminate the right portion and search left'
        ],
        concepts: [
            { term: 'Interpolation Formula', definition: 'pos = low + ⌊((target − arr[low]) / (arr[high] − arr[low])) × (high − low)⌋. Estimates where the target would fall if values are uniformly distributed between arr[low] and arr[high].' },
            { term: 'Probe Position', definition: 'Unlike binary search’s fixed midpoint, the probe adapts to the data. For uniform data it jumps closer to the target, reducing comparisons dramatically.' },
            { term: 'Uniform Distribution', definition: 'Values spaced roughly evenly. Interpolation search excels here because the formula accurately predicts the target’s location, achieving O(log log n) comparisons.' },
            { term: 'Degradation on Skew', definition: 'If values are clustered or exponentially distributed, the probe estimate is poor, causing O(n) behavior similar to linear search. Binary search is safer for unknown distributions.' }
        ],
        tradeoffs: {
            pros: [
                'O(log log n) average on uniformly distributed data — faster than binary search',
                'O(1) extra space — no auxiliary data structures needed',
                'Adaptive — adjusts probe position based on value distribution',
                'Excellent for large datasets with known uniform distribution',
                'Same worst-case as linear search but vastly better on typical data'
            ],
            cons: [
                'O(n) worst case on skewed or adversarial data',
                'Requires sorted input — sorting costs O(n log n) if not already sorted',
                'Division by zero risk when arr[low] equals arr[high]',
                'More complex formula than binary search’s simple midpoint',
                'Performance depends heavily on data distribution — not always predictable'
            ],
            whenToUse: 'Best for large, sorted datasets with roughly uniform value distribution (e.g., database keys, timestamps, sequential IDs). For non-uniform data or small arrays, binary search is safer and more predictable.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    PROBE: {
        stat: 'comparisons',
        say: ['av.log.is_probe', 'Probe arr[{probe}]={value} vs target={target} (pos={formula}, range [{low}..{high}])'],
        apply: function(frame, step) {
            frame.now.state = AV.mark([step.probe], 'comparing');
            frame.pointers = { L: step.low, P: step.probe, H: step.high };
        }
    }
});

AV['interpolation-search'].standard = AV.searching({
    view: [AV.parts.target, AV.parts.bars, AV.parts.pointers],

    say: {
        NOT_FOUND: ['av.log.not_found_outside', 'The target {target} is outside arr[{low}..{high}] = {min}..{max}: it is not in the array']
    },

    steps: function(data) {
        var arr = data.arr, target = data.target;
        var low = 0, high = arr.length - 1;
        var steps = [];

        while (low <= high && arr[low] <= target && target <= arr[high]) {
            /* No range of values (one element or equal ones): nothing to divide by */
            var values = arr[high] - arr[low];
            var pos = values === 0 ? low : low + Math.floor((target - arr[low]) * (high - low) / values);
            steps.push({
                type: 'PROBE', probe: pos, value: arr[pos], target: target, low: low, high: high,
                formula: values === 0 ? low :
                    low + '+⌊((' + target + '−' + arr[low] + ')/(' + arr[high] + '−' + arr[low] + '))×(' +
                    high + '−' + low + ')⌋=' + pos
            });

            if (arr[pos] === target) return steps.concat(AV.found(arr, pos));
            if (arr[pos] < target) {
                steps.push(AV.eliminate(arr, pos, target, [low, pos], [pos + 1, high]));
                low = pos + 1;
            } else {
                steps.push(AV.eliminate(arr, pos, target, [pos, high], [low, pos - 1]));
                high = pos - 1;
            }
        }

        /* The range never gets empty: a target between its ends is either found or leaves these ends */
        return steps.concat(AV.notFound(target, { low: low, high: high, min: arr[low], max: arr[high] }));
    }
});
