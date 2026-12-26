/* ===== Coin Change: the fewest coins that make an amount ===== */

AV['coin-change'] = { name: 'Coin Change' };

AV['coin-change'].modes = [
    { id: 'tabulation', label: 'Tabulation', desc: 'Coin Change, bottom-up: dp[a] is the fewest coins that make the amount a, and every coin can be used any number of times. For each amount every coin is tried as the last one: it needs one coin more than the amount without it. An amount that cannot be made stays ∞.' }
];

AV['coin-change'].depRules = [
    { name: 'Time', role: 'O(A · k) — amount A, k kinds of coins', type: 'info' },
    { name: 'Space', role: 'O(A) — one row', type: 'good' },
    { name: 'Optimal', role: 'Yes — for any set of coins', type: 'good' },
    { name: 'Greedy Choice', role: 'Fails on some sets: 6 out of 1, 3, 4 is 3 + 3, not 4 + 1 + 1', type: 'bad' },
    { name: 'Impossible Amounts', role: 'Detected — the cell stays ∞', type: 'good' },
    { name: 'Complexity Class', role: 'Pseudo-polynomial — A is a number, not the size of the input', type: 'bad' }
];

AV['coin-change'].details = {
    tabulation: {
        principles: [
            'Base case: the amount 0 needs no coins, dp[0] = 0',
            'Go through the amounts from 1 up to the one that is asked for',
            'Try every coin c that is not larger than the amount as the last one: dp[a − c] + 1',
            'Keep the smallest number and the coin that gave it',
            'If no coin leads to the amount, it cannot be made: dp[a] = ∞',
            'Traceback: take the last coin of the amount, subtract it and repeat until 0'
        ],
        concepts: [
            { term: 'Last Coin', definition: 'Whatever the best set of coins is, one of them is put last. Without it the rest must be the best set for a smaller amount, and that one is already in the table.' },
            { term: 'Why Not Greedy', definition: 'Taking the largest coin first works for euros and dollars, but not for every set. For the amount 6 and the coins 1, 3, 4 it gives 4 + 1 + 1 instead of 3 + 3.' },
            { term: 'Unreachable Amount', definition: 'With the coins 3 and 5 the amounts 1, 2, 4 and 7 cannot be made. Such cells hold ∞, and adding a coin to ∞ gives ∞ again.' },
            { term: 'Unbounded Knapsack', definition: 'Coin change is a relative of it: every coin can be used many times, so the same row is read and filled.' },
            { term: 'Number of Ways', definition: 'A sister problem: in how many ways can the amount be made? The table is the same, but the values are added up instead of taking the smallest one, coin by coin in the outer loop.' }
        ],
        tradeoffs: {
            pros: [
                'Finds the fewest coins for any set of coins',
                'One pass gives the answers for all smaller amounts as well',
                'Needs only one row of memory',
                'Tells when an amount cannot be made'
            ],
            cons: [
                'Impractical for very large amounts',
                'Slower than the greedy choice, which is enough for ordinary money',
                'The amounts have to be whole numbers',
                'Assumes an unlimited supply of every coin'
            ],
            whenToUse: 'Use dynamic programming when the set of coins is arbitrary: vending machines with unusual coins, packing goods in fixed quantities, splitting a job into blocks of given sizes. For ordinary money systems the greedy choice gives the same result faster.'
        }
    }
};

(function() {
    'use strict';

    /* set is the text of the coins in the list of choices */
    AV.coinData = function(coins, amount) {
        return { coins: coins, set: coins.join(', '), amount: amount };
    };

    /* The greedy choice fails on each of them; 7 cannot be made of 3 and 5 at all */
    var SAMPLES = [
        AV.coinData([1, 3, 4], 6), AV.coinData([1, 5, 7], 10), AV.coinData([2, 5], 11),
        AV.coinData([3, 5], 7), AV.coinData([1, 4, 5], 8)
    ];

    /* ===== Parts of the Picture ===== */
    var fields = AV.parts.input([
        {
            name: 'set', key: 'av.coin.set', text: 'Coins:', type: 'select',
            options: function() { return SAMPLES.map(function(sample) { return sample.set; }); }
        },
        { name: 'amount', key: 'av.coin.amount', text: 'Amount:', type: 'number', min: 1, max: 20 }
    ], function(values) {
        return AV.coinData(values.set.split(', ').map(Number), values.amount);
    });

    /* The coins, the one that is being tried is bright */
    function coinList(host, data) {
        var chips = data.coins.map(function(coin) { return AV.el('span', null, String(coin)); });
        host.append(AV.el('div', { 'class': 'av-queue-panel av-coins' }, [
            AV.el('span', { 'class': 'av-queue-label' }, AV.tr('av.coin.set', null, 'Coins:')),
            AV.el('div', { 'class': 'av-queue-items' }, chips)
        ]));
        return function(frame) {
            chips.forEach(function(chip, i) {
                chip.className = 'av-chip' + (frame.now.coin === data.coins[i] ? ' av-chip-active' : '');
            });
        };
    }

    /* ===== Steps ===== */
    /* The cells hold ∞ as a text: a frame is compared as JSON, which has no infinity */
    AV.defineSteps({
        COIN_BASE: {
            label: 'BASE', stat: 'cells_filled',
            say: ['av.log.coin_base', 'dp[0] = 0: the amount 0 needs no coins'],
            apply: function(frame) {
                frame.dp.values[0] = AV.number(0);
                frame.now.dp = AV.mark([0], 'writing');
            }
        },

        /* sum: dp[rest] + 1, best: the fewest coins for the amount so far */
        COIN_TRY: {
            label: 'READ', stat: 'reads', pace: 0.8,
            say: function(step) {
                if (step.sum === Infinity) return ['av.log.coin_unreachable', 'Amount {amount}, coin {coin}: the rest {rest} cannot be made'];
                return step.sum < step.best
                    ? ['av.log.coin_better', 'Amount {amount}, coin {coin}: dp[{rest}] + 1 = {sum} < {best} — better']
                    : ['av.log.coin_worse', 'Amount {amount}, coin {coin}: dp[{rest}] + 1 = {sum} ≥ {best} — no better'];
            },
            apply: function(frame, step) {
                frame.now.coin = step.coin;
                frame.now.dp = AV.mark([step.rest], 'reading');
                frame.now.dp[step.amount] = 'comparing';
            }
        },

        COIN_FILL: {
            label: 'FILL', stat: 'cells_filled', pace: 0.8,
            say: function(step) {
                return step.value === Infinity
                    ? ['av.log.coin_none', 'dp[{amount}] = ∞: the amount {amount} cannot be made']
                    : ['av.log.coin_fill', 'dp[{amount}] = {value}, the last coin is {coin}'];
            },
            apply: function(frame, step) {
                frame.dp.values[step.amount] = AV.number(step.value);
                frame.last.values[step.amount] = step.coin === undefined ? '—' : step.coin;
                frame.now.dp = AV.mark([step.amount], 'writing');
                frame.now.last = AV.mark([step.amount], 'writing');
            }
        },

        COIN_RESULT: {
            label: 'RESULT',
            say: ['av.log.coin_result', 'The fewest coins for the amount {amount}: {value}'],
            apply: function(frame, step) {
                frame.dp.state[step.amount] = 'result';
            }
        },

        COIN_IMPOSSIBLE: {
            label: 'NOT_FOUND',
            say: ['av.log.coin_impossible', 'The amount {amount} cannot be made of the coins {coins}'],
            apply: function(frame, step) {
                frame.dp.state[step.amount] = 'result';
            }
        },

        COIN_TRACE: {
            label: 'PATH',
            say: ['av.log.coin_trace', 'The last coin for {amount} is {coin}: take it, {rest} is left'],
            apply: function(frame, step) {
                frame.now.coin = step.coin;
                frame.last.state[step.amount] = 'path';
                if (frame.dp.state[step.amount] !== 'result') frame.dp.state[step.amount] = 'path';
                frame.taken.push(step.coin);
            }
        },

        COIN_SUM: {
            label: 'RESULT',
            say: ['av.log.coin_sum', '{amount} = {sum}']
        }
    });

    AV['coin-change'].tabulation = {
        view: [
            AV.parts.row([
                fields,
                AV.parts.note('av.coin.taken', 'Taken:', function(frame) { return frame.taken.join(' + ') || '—'; })
            ]),
            coinList,
            AV.parts.cells('dp', 'av.coin.dp', 'dp[a]: fewest coins for the amount a'),
            AV.parts.cells('last', 'av.coin.last', 'last[a]: last coin for the amount a')
        ],
        stats: ['cells_filled', 'reads'],
        legend: [
            { swatch: 'computing', key: 'dp_computing', text: 'Computing' },
            { swatch: 'reading', key: 'reading', text: 'Reading' },
            { swatch: 'writing', key: 'writing', text: 'Writing' },
            { swatch: 'result', key: 'dp_result', text: 'Result' },
            { swatch: 'path', key: 'way_back', text: 'Way Back' }
        ],

        data: function(old) { return AV.sample(SAMPLES, old, 'set'); },

        frame: function(data) {
            function row() {
                return { values: AV.range(0, data.amount).map(function() { return null; }), state: {} };
            }
            return { dp: row(), last: row(), taken: [] };
        },

        steps: function(data) {
            var dp = [0];
            var last = [];
            var steps = [{ type: 'COIN_BASE' }];

            AV.range(1, data.amount).forEach(function(amount) {
                dp[amount] = Infinity;
                data.coins.forEach(function(coin) {
                    if (coin > amount) return;
                    var rest = amount - coin;
                    var sum = dp[rest] + 1;
                    steps.push({ type: 'COIN_TRY', amount: amount, coin: coin, rest: rest, sum: sum, best: dp[amount] });
                    if (sum >= dp[amount]) return;
                    dp[amount] = sum;
                    last[amount] = coin;
                });
                steps.push({ type: 'COIN_FILL', amount: amount, value: dp[amount], coin: last[amount] });
            });

            if (dp[data.amount] === Infinity) {
                steps.push({ type: 'COIN_IMPOSSIBLE', amount: data.amount, coins: data.coins }, { type: 'DONE' });
                return steps;
            }
            var taken = [];
            steps.push({ type: 'COIN_RESULT', amount: data.amount, value: dp[data.amount] });
            for (var left = data.amount; left > 0; left -= last[left]) {
                taken.push(last[left]);
                steps.push({ type: 'COIN_TRACE', amount: left, coin: last[left], rest: left - last[left] });
            }
            steps.push({ type: 'COIN_SUM', amount: data.amount, sum: taken.join(' + ') }, { type: 'DONE' });
            return steps;
        }
    };
})();
