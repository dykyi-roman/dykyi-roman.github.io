/* ===== Fibonacci (Dynamic Programming) ===== */

AV['fibonacci'] = { name: 'Fibonacci' };

AV['fibonacci'].modes = [
    { id: 'bottom-up', label: 'Bottom-Up', desc: 'Iterative tabulation: builds the DP table from F(0) to F(n), filling each cell using previously computed values. O(n) time and space.' },
    { id: 'top-down', label: 'Top-Down', desc: 'Recursive with memoization: computes F(n) by recursing into subproblems, caching results to avoid recomputation. O(n) time.' },
    { id: 'naive', label: 'Naive Recursive', desc: 'Pure recursion without memoization. The full recursion tree reveals O(2^n) exponential time from redundant recomputation.' }
];

AV['fibonacci'].depRules = [
    { name: 'Time (Bottom-Up)', role: 'O(n) — linear tabulation', type: 'good' },
    { name: 'Time (Top-Down)', role: 'O(n) — with memoization', type: 'good' },
    { name: 'Time (Naive)', role: 'O(2ⁿ), more precisely Θ(1.618ⁿ) — exponential', type: 'bad' },
    { name: 'Space (Bottom-Up)', role: 'O(n) — DP table', type: 'info' },
    { name: 'Space (Top-Down)', role: 'O(n) — memo + call stack', type: 'info' },
    { name: 'Space (Naive)', role: 'O(n) — call stack depth', type: 'info' }
];

AV['fibonacci'].details = {
    'bottom-up': {
        principles: [
            'Define base cases: F(0) = 0, F(1) = 1',
            'Fill DP table iteratively from index 2 to n',
            'Each cell dp[i] = dp[i-1] + dp[i-2]',
            'Read previously computed values — no recomputation',
            'Final answer is dp[n]'
        ],
        concepts: [
            { term: 'Tabulation', definition: 'Bottom-up DP approach: solve all subproblems in order, starting from the smallest, and store results in a table.' },
            { term: 'Optimal Substructure', definition: 'F(n) depends on F(n-1) and F(n-2). Each Fibonacci number is built from two previously solved subproblems.' },
            { term: 'Overlapping Subproblems', definition: 'Without DP, F(n-2) would be computed twice: once for F(n) and once for F(n-1). Tabulation eliminates this redundancy.' },
            { term: 'Space Optimization', definition: 'Since F(i) only depends on the two previous values, the table can be reduced to two variables for O(1) space.' }
        ],
        tradeoffs: {
            pros: [
                'O(n) time — each subproblem solved exactly once',
                'No recursion overhead — simple loop',
                'Predictable memory usage — fixed-size table',
                'Easy to understand and implement',
                'Can be further optimized to O(1) space'
            ],
            cons: [
                'Computes all subproblems even if not all are needed',
                'O(n) space for the full table',
                'Less intuitive than the recursive definition',
                'The order in which the table is filled has to be found by hand'
            ],
            whenToUse: 'Use bottom-up when you need all subproblem values, want predictable performance, or need to avoid stack overflow for large n. Preferred for production code.'
        }
    },
    'top-down': {
        principles: [
            'Start from F(n) and recurse into F(n-1) and F(n-2)',
            'Before computing, check if result is already in memo cache',
            'If cached (memo hit), return immediately — no recomputation',
            'If not cached, compute recursively and store the result',
            'Memoization converts O(2^n) to O(n)'
        ],
        concepts: [
            { term: 'Memoization', definition: 'Top-down DP technique: cache results of expensive function calls and return the cached result when the same inputs occur again.' },
            { term: 'Memo Hit', definition: 'When a recursive call finds a previously computed result in the cache. This eliminates the entire subtree of redundant computation.' },
            { term: 'Call Stack', definition: 'Each recursive call adds a frame to the stack. Maximum depth is n, giving O(n) space for the call stack alone.' },
            { term: 'Lazy Evaluation', definition: 'Unlike bottom-up, memoization only computes subproblems that are actually needed. For Fibonacci this makes no difference, but for sparse DP problems it can be faster.' }
        ],
        tradeoffs: {
            pros: [
                'O(n) time with memoization',
                'Natural recursive structure mirrors the mathematical definition',
                'Only computes needed subproblems (lazy)',
                'Easy to derive from naive recursive solution',
                'Good for problems with large sparse state spaces'
            ],
            cons: [
                'Recursion overhead — function call cost per subproblem',
                'O(n) call stack depth — risk of stack overflow for large n',
                'Cache management adds constant overhead',
                'Harder to optimize space compared to bottom-up'
            ],
            whenToUse: 'Use top-down when the recursive structure is natural, when only a subset of subproblems is needed, or as a first step in developing a DP solution before converting to bottom-up.'
        }
    },
    'naive': {
        principles: [
            'Directly implement the recurrence: F(n) = F(n-1) + F(n-2)',
            'Base cases: F(0) = 0, F(1) = 1',
            'Each call spawns two recursive calls',
            'No caching — identical subproblems are recomputed many times',
            'The recursion tree grows exponentially'
        ],
        concepts: [
            { term: 'Exponential Blowup', definition: 'Without memoization, the number of calls grows about 1.6 times with every n; O(2^n) is the upper bound. F(6) alone takes 25 calls, and 18 of them are duplicates.' },
            { term: 'Redundant Computation', definition: 'F(3) is computed 3 times for F(6), F(2) is computed 5 times. Each duplicate call spawns its own subtree of duplicates.' },
            { term: 'Recursion Tree', definition: 'A tree where each node represents a function call. The left child is F(n-1), the right is F(n-2). Duplicate nodes show the waste.' },
            { term: 'Motivation for DP', definition: 'The naive approach demonstrates exactly why dynamic programming exists: to eliminate redundant computation through caching (memoization) or tabulation.' }
        ],
        tradeoffs: {
            pros: [
                'Simplest implementation — directly matches math definition',
                'Good for understanding the problem before optimization',
                'No extra memory for caching'
            ],
            cons: [
                'Exponential time — F(50) already takes about 40 billion calls',
                'Massive redundant computation',
                'O(n) call stack depth',
                'Demonstrates the anti-pattern that DP solves'
            ],
            whenToUse: 'Use only for educational purposes to demonstrate why dynamic programming is needed. Never use in production.'
        }
    }
};

(function() {
    'use strict';

    /* ===== Input ===== */

    /* A field with N above the picture; input(n) makes the data. Reset keeps the N that was typed.
       The pictures of the recursion grow fast, so every mode has a limit of its own */
    function withN(start, max, input, mode) {
        var field = { name: 'n', key: 'av.dp_n_label', text: 'N =', type: 'number', min: 2, max: max };
        mode.view.unshift(AV.parts.input([field], function(values) { return input(values.n); }));
        mode.data = function(old) { return input(old ? old.n : start); };
        return mode;
    }

    /* ===== Bottom-Up: a table filled from left to right ===== */
    AV.defineSteps({
        DP_BASE: {
            label: 'BASE', stat: 'cells_filled',
            say: ['av.log.dp_base', 'Base case: F({index}) = {value} — defined, no computation needed'],
            apply: function(frame, step) {
                frame.arr[step.index] = step.value;
                frame.state[step.index] = 'base';
            }
        },

        DP_READ: {
            label: 'READ', pace: 0.7,
            say: ['av.log.dp_read', 'To compute F({index}): read F({i1})={v1}, F({i2})={v2}'],
            apply: function(frame, step) {
                frame.stats.reads += 2;
                frame.now.state = AV.mark([step.i1, step.i2], 'reading');
                frame.now.state[step.index] = 'computing';
            }
        },

        DP_FILL: {
            label: 'FILL', stat: 'cells_filled',
            say: ['av.log.dp_fill', 'F({index}) = F({i1})+F({i2}) = {v1}+{v2} = {value}'],
            apply: function(frame, step) {
                frame.arr[step.index] = step.value;
                frame.state[step.index] = 'filled';
                frame.now.state = AV.mark([step.index], 'computing');
            }
        },

        DP_RESULT: {
            label: 'RESULT',
            say: ['av.log.dp_result', 'Answer: F({n}) = {value} — all subproblems solved bottom-up'],
            apply: function(frame, step) {
                frame.state[step.n] = 'result';
            }
        }
    });

    function tableFor(n) {
        var table = [0, 1];
        for (var i = 2; i <= n; i++) table[i] = table[i - 1] + table[i - 2];
        return table;
    }

    AV['fibonacci']['bottom-up'] = withN(10, 15, function(n) { return { n: n }; }, {
        view: [AV.parts.bars],
        stats: ['cells_filled', 'reads'],
        legend: [
            { swatch: 'unfilled', key: 'dp_unfilled', text: 'Unfilled' },
            { swatch: 'base', key: 'dp_base_case', text: 'Base Case' },
            { swatch: 'reading', key: 'reading', text: 'Reading' },
            { swatch: 'computing', key: 'dp_computing', text: 'Computing' },
            { swatch: 'filled', key: 'dp_filled', text: 'Filled' },
            { swatch: 'result', key: 'dp_result', text: 'Result' }
        ],

        /* Nothing is known yet, but the columns are in the scale of the answer from the start */
        frame: function(data) {
            return {
                arr: AV.range(0, data.n).map(function() { return null; }),
                state: AV.mark(AV.range(0, data.n), 'unfilled'),
                top: tableFor(data.n)[data.n]
            };
        },

        steps: function(data) {
            var table = tableFor(data.n);
            var steps = [
                { type: 'DP_BASE', index: 0, value: table[0] },
                { type: 'DP_BASE', index: 1, value: table[1] }
            ];
            AV.range(2, data.n).forEach(function(i) {
                var sum = { index: i, i1: i - 1, v1: table[i - 1], i2: i - 2, v2: table[i - 2], value: table[i] };
                steps.push(Object.assign({ type: 'DP_READ' }, sum), Object.assign({ type: 'DP_FILL' }, sum));
            });
            steps.push({ type: 'DP_RESULT', n: data.n, value: table[data.n] }, { type: 'DONE' });
            return steps;
        }
    });

    /* ===== Recursion: a node is a call ===== */

    /* The way from the caller to the call */
    function follow(frame, step) {
        if (!step.from) return;
        var key = AV.edgeKey(step.from, step.node);
        frame.edges[key] = 'traversed';
        frame.now.edges = AV.mark([key], 'active');
    }

    /* node and from are the nodes of the call and of its caller, n and parent are their names, 'F(4)' and 'F(5)';
       duplicate: the same number was computed before */
    AV.defineSteps({
        DP_CALL: {
            label: 'CALL', stat: 'calls', pace: 0.7,
            say: function(step) {
                if (!step.from) return ['av.log.dp_call_root', 'Compute {n}: begin top-down recursion (depth 0)'];
                return step.duplicate
                    ? ['av.log.dp_call_again', '{parent} needs {n} again: nothing is stored, compute it once more (depth {depth})']
                    : ['av.log.dp_call_from', '{parent} needs {n}: recurse deeper (depth {depth})'];
            },
            apply: function(frame, step) {
                if (step.duplicate) frame.stats.duplicate_calls++;
                frame.nodes[step.node] = 'computing';
                follow(frame, step);
            }
        },

        DP_MEMO_HIT: {
            label: 'MEMO', stat: 'calls', pace: 0.8,
            say: ['av.log.dp_memo_hit_from', '{parent} needs {n}: found {value} in cache — O(1)'],
            apply: function(frame, step) {
                frame.stats.cache_hits++;
                frame.nodes[step.node] = 'cached';
                follow(frame, step);
            }
        },

        DP_RETURN: {
            label: 'RETURN', pace: 0.4,
            apply: function(frame, step) {
                frame.nodes[step.node] = step.duplicate ? 'duplicate' : 'visited';
                frame.values[step.node] = step.value;
            }
        }
    });

    /* With a memo every F(k) has one node, without it every call has a node of its own (callTree numbers them alike) */
    function recursion(n, hasMemo) {
        var known = {};
        var calls = 0;
        var steps = [];

        function fib(k, depth, caller) {
            var call = { node: 'F' + k, n: 'F(' + k + ')', depth: depth, duplicate: k in known };
            if (!hasMemo) call.node = 'call' + calls++;
            if (caller) Object.assign(call, { from: caller.node, parent: caller.n });

            if (hasMemo && call.duplicate) {
                steps.push(Object.assign({ type: 'DP_MEMO_HIT', value: known[k] }, call));
                return known[k];
            }

            steps.push(Object.assign({ type: 'DP_CALL' }, call));
            var result = { value: k };
            if (k > 1) {
                var a = fib(k - 1, depth + 1, call);
                var b = fib(k - 2, depth + 1, call);
                result = { value: a + b, formula: 'F(' + (k - 1) + ') + F(' + (k - 2) + ') = ' + a + ' + ' + b };
            }
            steps.push(Object.assign({ type: 'DP_RETURN' }, call, result));
            known[k] = result.value;
            return result.value;
        }

        fib(n, 0, null);
        return steps.concat({ type: 'DONE' });
    }

    /* The nodes stand in two columns, F(k) and F(k - 2) in the same one.
       A dashed edge leads to a number that is already in the memo */
    function memoGraph(n) {
        var nodes = AV.range(0, n).map(function(row) {
            var name = 'F(' + (n - row) + ')';
            return { id: 'F' + (n - row), text: name, x: row % 2 ? 300 : 0, y: Math.min(85, 370 / n) * row };
        });
        var edges = [];
        AV.range(2, n).forEach(function(k) {
            edges.push({ from: 'F' + k, to: 'F' + (k - 1) }, { from: 'F' + k, to: 'F' + (k - 2), dashed: k > 2 });
        });
        return { n: n, nodes: nodes, edges: edges };
    }

    /* A base case takes a column of its own, any other call stands over the middle of the two it makes */
    function callTree(n) {
        var nodes = [], edges = [];
        var columns = 0;

        function call(k, depth, caller) {
            var node = { id: 'call' + nodes.length, text: 'F(' + k + ')', y: 70 * depth };
            nodes.push(node);
            if (caller) edges.push({ from: caller.id, to: node.id });
            node.x = k < 2 ? 65 * columns++ : (call(k - 1, depth + 1, node) + call(k - 2, depth + 1, node)) / 2;
            return node.x;
        }

        call(n, 0, null);
        return { n: n, nodes: nodes, edges: edges };
    }

    AV['fibonacci']['top-down'] = withN(7, 8, memoGraph, {
        view: [AV.parts.graph],
        stats: ['calls', 'cache_hits'],
        legend: [
            { swatch: 'node-pending', key: 'pending', text: 'Pending' },
            { swatch: 'node-computing', key: 'dp_computing', text: 'Computing' },
            { swatch: 'node-visited', key: 'dp_computed', text: 'Computed' },
            { swatch: 'node-cached', key: 'dp_cached', text: 'Cached (Memo Hit)' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' }
        ],
        say: {
            DP_RETURN: function(step) {
                return step.formula
                    ? ['av.log.dp_return_formula', 'Return {n} = {formula} = {value}, store in memo']
                    : ['av.log.dp_return_base', 'Return {n}={value} (base case), store in memo'];
            }
        },
        frame: function(data) { return AV.graphFrame(data, 'pending', 'pending'); },
        steps: function(data) { return recursion(data.n, true); }
    });

    AV['fibonacci']['naive'] = withN(6, 6, callTree, {
        view: [AV.parts.graph],
        stats: ['calls', 'duplicate_calls'],
        legend: [
            { swatch: 'node-pending', key: 'pending', text: 'Pending' },
            { swatch: 'node-computing', key: 'dp_computing', text: 'Computing' },
            { swatch: 'node-visited', key: 'dp_computed', text: 'Computed' },
            { swatch: 'node-duplicate', key: 'dp_duplicate', text: 'Computed Again' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' }
        ],
        say: {
            DP_RETURN: function(step) {
                return step.formula
                    ? ['av.log.dp_naive_return', 'Return {n} = {formula} = {value}']
                    : ['av.log.dp_naive_base', 'Return {n}={value} (base case)'];
            }
        },
        frame: function(data) { return AV.graphFrame(data, 'pending', 'pending'); },
        steps: function(data) { return recursion(data.n, false); }
    });
})();
