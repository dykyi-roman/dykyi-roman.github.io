/* ===== 0/1 Knapsack: the most valuable set of items that fits ===== */

AV['knapsack'] = { name: 'Knapsack' };

AV['knapsack'].modes = [
    { id: 'tabulation', label: 'Tabulation', desc: '0/1 Knapsack, bottom-up: dp[i][w] is the best value that the first i items give in a knapsack of capacity w. Every item is either taken once or not at all, and the better of the two goes into the table. A traceback from the last cell tells which items to take.' }
];

AV['knapsack'].depRules = [
    { name: 'Time', role: 'O(n · W) — n items, capacity W, every cell is computed once', type: 'info' },
    { name: 'Space', role: 'O(n · W) — the full table; one row, O(W), is enough for the value alone', type: 'info' },
    { name: 'Optimal', role: 'Yes — unlike the greedy choice by value per unit of weight', type: 'good' },
    { name: 'Complexity Class', role: 'Pseudo-polynomial — W is a number, not the size of the input', type: 'bad' },
    { name: 'Weights', role: 'Whole positive numbers', type: 'info' },
    { name: 'Traceback', role: 'O(n) — restores the chosen items', type: 'good' }
];

AV['knapsack'].details = {
    tabulation: {
        principles: [
            'Base cases: with no items or no capacity the value is 0',
            'Without item i the value is the one above, dp[i−1][w]',
            'With item i, if it fits: its value plus dp[i−1][w − weight], the best use of the capacity that is left',
            'dp[i][w] is the larger of the two',
            'The answer is in the last cell, dp[n][W]',
            'Traceback: where a cell differs from the one above it, the item was taken'
        ],
        concepts: [
            { term: '0/1 Choice', definition: 'An item is either taken as a whole or not taken at all; it cannot be split or taken twice. If it can be split, a greedy algorithm is enough; if it can be taken many times, this is the unbounded knapsack.' },
            { term: 'Optimal Substructure', definition: 'If item i is in the best set for capacity w, then the rest of the set is the best one for the first i−1 items and capacity w − weight.' },
            { term: 'Why Not Greedy', definition: 'The item with the best value per unit of weight can leave a gap that nothing fills. The table compares both choices at every step and never makes this mistake.' },
            { term: 'Pseudo-Polynomial Time', definition: 'The work grows with the number W itself. One more digit in W makes the table ten times wider, so huge capacities are out of reach.' },
            { term: 'Applications', definition: 'Choosing projects within a budget, loading a truck, cutting material, distributing resources, selecting ads for a limited space.' }
        ],
        tradeoffs: {
            pros: [
                'Always finds the best value',
                'Simple: two nested loops and a choice between two numbers',
                'The table gives the answers for all smaller capacities as well',
                'The traceback restores the chosen items'
            ],
            cons: [
                'Impractical for very large capacities',
                'The weights have to be whole numbers',
                'The full table takes O(n · W) memory if the items have to be restored',
                'For many items and a huge capacity, branch and bound or approximation is needed'
            ],
            whenToUse: 'Use the table when the capacity is moderate and the weights are whole numbers. If the items can be split, a greedy algorithm is enough; if the capacity is huge and the values are small, build the table over the values instead.'
        }
    }
};

(function() {
    'use strict';

    /* ===== Parts of the Picture ===== */
    /* The items with their weights and values: the current one, and the taken ones after the traceback */
    function itemList(host, data) {
        var boxes = data.items.map(function(item, n) {
            return AV.el('div', null, [
                AV.el('b', null, String(n + 1)),
                AV.tr('av.knapsack.item', { weight: item.weight, value: item.value }, 'weight {weight}, value {value}')
            ]);
        });
        host.append(AV.el('div', { 'class': 'av-panel' }, [
            AV.el('div', { 'class': 'av-panel-label' }, AV.tr('av.knapsack.table', { capacity: data.capacity },
                'Rows are items, columns are capacities from 0 to {capacity}')),
            AV.el('div', { 'class': 'av-items' }, boxes)
        ]));

        return function(frame) {
            boxes.forEach(function(box, n) {
                var isCurrent = (frame.now.heads || {}).row === n + 1;
                box.className = 'av-item' + (isCurrent ? ' is-current' : frame.heads.rows[n + 1] ? ' is-taken' : '');
            });
        };
    }

    function numbers(to) {
        return AV.range(0, to).map(String);
    }

    var capacityField = AV.parts.input(
        [{ name: 'capacity', key: 'av.knapsack.capacity', text: 'Capacity:', type: 'number', min: 1, max: 10 }],
        function(values, data) { return { items: data.items, capacity: values.capacity }; }
    );

    /* ===== Steps ===== */
    /* A step is about the cell (i, j): the item i with its weight and gain, the capacity j. skip — the value
       without the item, take — with it, null if it does not fit; above is i − 1, rest is the capacity left */
    AV.defineSteps({
        KNAP_READ: {
            label: 'READ', pace: 0.8,
            say: function(step) {
                return step.take === null
                    ? ['av.log.knap_heavy', 'Item {i} weighs {weight} and does not fit into {j}: only dp[{above}][{j}] = {skip} is left']
                    : ['av.log.knap_read', 'Without item {i}: dp[{above}][{j}] = {skip}. With it: {gain} + dp[{above}][{rest}] = {take}'];
            },
            apply: function(frame, step) {
                var sources = [AV.cellId(step.above, step.j)];
                if (step.take !== null) sources.push(AV.cellId(step.above, step.rest));
                frame.at = { i: step.i, j: step.j };
                frame.stats.reads += sources.length;
                frame.now.heads = { row: step.i, column: step.j };
                frame.now.cells = AV.mark(sources, 'reading');
                frame.now.cells[AV.cellId(step.i, step.j)] = 'computing';
            }
        },

        KNAP_FILL: {
            label: 'FILL', stat: 'cells_filled', pace: 0.6,
            say: function(step) {
                return step.value !== step.skip
                    ? ['av.log.knap_take', 'dp[{i}][{j}] = {value}: item {i} is worth taking']
                    : ['av.log.knap_skip', 'dp[{i}][{j}] = {value}: the same as without item {i}'];
            },
            apply: function(frame, step) {
                AV.setCell(frame, step, 'computed');
                frame.now.heads = { row: step.i, column: step.j };
            }
        },

        KNAP_RESULT: {
            label: 'RESULT',
            say: ['av.log.knap_result', 'The best value for the capacity {j} is {value}'],
            apply: function(frame, step) { AV.setCell(frame, step, 'result'); }
        },

        KNAP_TRACE: {
            label: 'PATH', pace: 0.8,
            say: function(step) {
                return step.taken
                    ? ['av.log.knap_taken', 'dp[{i}][{j}] ≠ dp[{above}][{j}]: item {i} is taken, the capacity left is {rest}']
                    : ['av.log.knap_left', 'dp[{i}][{j}] = dp[{above}][{j}]: item {i} is not taken'];
            },
            apply: function(frame, step) {
                var id = AV.cellId(step.i, step.j);
                frame.at = { i: step.i, j: step.j };
                frame.arrows[id] = step.taken ? '↖' : '↑';
                if (frame.states[id] !== 'result') frame.states[id] = step.taken ? 'match' : 'path';
                if (step.taken) frame.heads.rows[step.i] = true;
                frame.now.heads = { row: step.i };
            }
        },

        KNAP_ITEMS: {
            label: 'RESULT',
            say: function(step) {
                return step.items.length
                    ? ['av.log.knap_items', 'Items to take: {items}. Total weight {weight}, total value {value}']
                    : ['av.log.knap_nothing', 'No item fits into the knapsack'];
            }
        }
    });

    AV['knapsack'].tabulation = {
        view: [capacityField, itemList, AV.parts.table(function(data) {
            return { rows: numbers(data.items.length), columns: numbers(data.capacity) };
        })],
        stats: ['cells_filled', 'reads'],
        legend: [
            { swatch: 'dp-base', key: 'lev_base', text: 'Base case' },
            { swatch: 'dp-reading', key: 'reading', text: 'Reading' },
            { swatch: 'dp-computing', key: 'lev_computing', text: 'Computing' },
            { swatch: 'dp-computed', key: 'lev_computed', text: 'Computed' },
            { swatch: 'dp-result', key: 'knap_best', text: 'Best Value' },
            { swatch: 'dp-match', key: 'knap_taken', text: 'Item Taken' },
            { swatch: 'dp-path', key: 'knap_left', text: 'Item Not Taken' }
        ],

        say: {
            TABLE_ZERO: ['av.log.knap_zero', 'Row 0 and column 0 are zeros: with no items or no capacity there is no value']
        },

        /* The capacity typed by hand stays, the items are always new */
        data: function(old) {
            return {
                items: AV.range(1, 4).map(function() { return { weight: AV.random(1, 5), value: AV.random(2, 9) }; }),
                capacity: old ? old.capacity : 8
            };
        },

        frame: function(data) { return AV.tableFrame(data.items.length, data.capacity); },

        steps: function(data) {
            var items = data.items;
            var dp = AV.range(0, items.length).map(function() {
                return AV.range(0, data.capacity).map(function() { return 0; });
            });
            var steps = [{ type: 'TABLE_ZERO' }];

            items.forEach(function(item, n) {
                AV.range(1, data.capacity).forEach(function(j) {
                    var rest = j - item.weight;
                    var skip = dp[n][j];
                    var take = rest < 0 ? null : item.value + dp[n][rest];
                    var cell = {
                        i: n + 1, j: j, above: n, rest: rest, weight: item.weight, gain: item.value,
                        skip: skip, take: take, value: Math.max(skip, take)    /* null is less than any value */
                    };
                    dp[n + 1][j] = cell.value;
                    steps.push(Object.assign({ type: 'KNAP_READ' }, cell), Object.assign({ type: 'KNAP_FILL' }, cell));
                });
            });

            var best = dp[items.length][data.capacity];
            var left = data.capacity;
            var chosen = [];
            steps.push({ type: 'KNAP_RESULT', i: items.length, j: data.capacity, value: best });
            for (var i = items.length; i > 0; i--) {
                var taken = dp[i][left] !== dp[i - 1][left];
                var rest = taken ? left - items[i - 1].weight : left;
                steps.push({ type: 'KNAP_TRACE', i: i, j: left, above: i - 1, taken: taken, rest: rest });
                if (taken) chosen.unshift(i);
                left = rest;
            }
            steps.push({ type: 'KNAP_ITEMS', items: chosen, weight: data.capacity - left, value: best }, { type: 'DONE' });
            return steps;
        }
    };
})();
