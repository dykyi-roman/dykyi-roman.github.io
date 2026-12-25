/* ===== Radix Sort (LSD) ===== */

AV['radix-sort'] = { name: 'Radix Sort' };

AV['radix-sort'].modes = [
    { id: 'lsd', label: 'LSD', desc: 'Least Significant Digit radix sort: performs a stable distribution sort by each digit, from the ones place upward. After d passes (d = number of digits in the maximum value), the array is fully sorted.' }
];

AV['radix-sort'].depRules = [
    { name: 'Time', role: 'O(d · (n + b)) — d digit passes over n elements, base b', type: 'good' },
    { name: 'Space', role: 'O(n + b) — buckets + output array', type: 'info' },
    { name: 'Stable', role: 'Yes — required for correctness of LSD radix sort', type: 'good' },
    { name: 'Adaptive', role: 'No — always d passes regardless of order', type: 'info' },
    { name: 'Input Constraint', role: 'Non-negative integers (or fixed-width encodable keys)', type: 'bad' },
    { name: 'In-Place', role: 'No — auxiliary buckets and output needed', type: 'bad' }
];

AV['radix-sort'].details = {
    lsd: {
        principles: [
            'Determine d — the number of digits in the largest value (for max 999: d = 3)',
            'For each digit position from least-significant to most-significant: perform a stable distribution sort by that digit',
            'Distribute: scan array left-to-right; place each element into bucket[digit] based on the current digit',
            'Collect: concatenate buckets 0..9 back into the array in order',
            'After all d passes, the array is fully sorted — stability of each pass is what makes this correct'
        ],
        concepts: [
            { term: 'LSD (Least Significant Digit)', definition: 'The rightmost digit is processed first, then tens, then hundreds, etc. This order, combined with a stable inner sort, guarantees a fully sorted array after d passes.' },
            { term: 'Stable Inner Sort', definition: 'Each digit pass must be stable — elements with the same current digit keep their relative order from the previous pass. Without stability, earlier digit information would be lost.' },
            { term: 'Buckets', definition: 'Radix b (typically 10 for decimal) auxiliary containers. Each pass distributes elements into buckets by the current digit, then collects them back to form the next intermediate array.' },
            { term: 'Digit Extraction', definition: 'For value v and position p (0 = ones): digit = floor(v / 10^p) mod 10. Each pass uses this formula to pick the current digit being sorted.' }
        ],
        tradeoffs: {
            pros: [
                'O(d · n) time — linear when d is a small constant',
                'Beats O(n log n) comparison sorts for fixed-width integer keys',
                'Stable — preserves relative order of equal keys',
                'Simple passes — no comparisons and no recursion',
                'Excellent for sorting large datasets of integers or fixed-length strings'
            ],
            cons: [
                'Only works with integer or fixed-width keys — not general comparable data',
                'Requires O(n + b) extra memory for buckets and output',
                'd passes over the data — many cache misses for large n',
                'Harder to implement than quicksort; radix choice affects performance'
            ],
            whenToUse: 'Use Radix Sort for large arrays of integers with bounded width, for fixed-length strings, or when stability is required and keys fit a digit model. Avoid when keys are truly variable-length.'
        }
    }
};

(function() {
    'use strict';

    /* ===== Steps ===== */
    AV.defineSteps({
        BUCKET_ADD: {
            label: 'BUCKET', stat: 'reads',
            say: ['av.log.rs_add', 'arr[{i}]={value} → bucket[{digit}]'],
            apply: function(frame, step) {
                frame.buckets[step.digit].push(step.value);
                frame.now.bucket = step.digit;
                frame.now.state = AV.mark([step.i], 'reading');
            }
        },

        BUCKET_COLLECT: {
            label: 'COLLECT', stat: 'writes', pace: 0.7,
            say: ['av.log.rs_collect', 'bucket[{digit}] → arr[{i}]={value}'],
            apply: function(frame, step) {
                frame.arr[step.i] = frame.buckets[step.digit].shift();
                frame.now.bucket = step.digit;
                frame.now.state = AV.mark([step.i], 'writing');
            }
        }
    });

    /* Place 0 is the ones, 1 is the tens, 2 is the hundreds */
    function digitAt(value, place) {
        return Math.floor(value / Math.pow(10, place)) % 10;
    }

    /* The oldest value of a bucket is on top: it leaves first, this keeps the pass stable */
    function radixBuckets(host, data) {
        var row = AV.el('div', { 'class': 'av-buckets' });
        var sizes = [0, 1, 2].map(function(place) {
            var digits = data.arr.map(function(value) { return digitAt(value, place); });
            return Math.max.apply(null, AV.range(0, 9).map(function(digit) {
                return digits.filter(function(other) { return other === digit; }).length;
            }));
        });
        row.style.setProperty('--av-bucket-size', Math.max.apply(null, sizes));
        host.append(AV.el('div', { 'class': 'av-panel' }, [
            AV.el('div', { 'class': 'av-panel-label' }, AV.tr('av.rs.buckets', null, 'buckets[0..9]')),
            row
        ]));
        return function(frame) {
            AV.fit(row, frame.buckets.length, function(digit) {
                return AV.el('div', { 'class': 'av-bucket' }, [
                    AV.el('div', { 'class': 'av-bucket-digit' }, String(digit)),
                    AV.el('div', { 'class': 'av-bucket-stack' })
                ]);
            }).forEach(function(bucket, digit) {
                var values = frame.buckets[digit];
                bucket.classList.toggle('av-bucket-active', frame.now.bucket === digit);
                AV.fit(bucket.lastChild, values.length, function() {
                    return AV.el('div', { 'class': 'av-bucket-item' });
                }).forEach(function(item, i) { item.textContent = values[i]; });
            });
        };
    }

    AV['radix-sort'].lsd = AV.sorting({
        view: [AV.parts.bars, radixBuckets],
        stats: ['reads', 'writes'],
        legend: [
            { swatch: 'default', key: 'default', text: 'Default' },
            { swatch: 'reading', key: 'rs_distributing', text: 'Distributing' },
            { swatch: 'bucket-active', key: 'rs_bucket_active', text: 'Active Bucket' },
            { swatch: 'writing', key: 'rs_collecting', text: 'Collecting' },
            { swatch: 'sorted', key: 'sorted', text: 'Sorted' }
        ],
        say: {
            PASS: function(step) {
                var place = [
                    ['av.rs.place_ones', 'ones'], ['av.rs.place_tens', 'tens'], ['av.rs.place_hundreds', 'hundreds']
                ][step.place];
                return ['av.log.rs_pass', 'Pass {pass}/{total}: sort by the {place} digit', {
                    pass: step.place + 1, total: step.total, place: AV.tr(place[0], null, place[1])
                }];
            }
        },

        data: function() {
            return { arr: AV.randomArray(12, 0, 999) };
        },

        frame: function(data) {
            var frame = AV.arrayFrame(data.arr);
            frame.buckets = AV.range(0, 9).map(function() { return []; });
            return frame;
        },

        steps: function(data) {
            var arr = data.arr.slice();
            var digits = String(Math.max.apply(null, arr)).length;
            var steps = [];

            for (var place = 0; place < digits; place++) {
                var buckets = AV.range(0, 9).map(function() { return []; });
                steps.push({ type: 'PASS', place: place, total: digits });

                arr.forEach(function(value, i) {
                    var digit = digitAt(value, place);
                    buckets[digit].push(value);
                    steps.push({ type: 'BUCKET_ADD', i: i, value: value, digit: digit });
                });

                arr = [];
                buckets.forEach(function(bucket, digit) {
                    bucket.forEach(function(value) {
                        steps.push({ type: 'BUCKET_COLLECT', i: arr.length, value: value, digit: digit });
                        arr.push(value);
                    });
                });
            }

            steps.push(AV.sorted(arr, 0, arr.length - 1), { type: 'DONE' });
            return steps;
        }
    });
})();
