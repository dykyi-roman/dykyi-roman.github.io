/* ===== Bars: an array of numbers as columns. The common parts of sorts and searches ===== */

(function() {
    'use strict';

    /* arr — the values (null: not known yet), state — what is known about them, by index,
       top — the value of a column of full height */
    AV.arrayFrame = function(arr, target) {
        return {
            arr: arr.slice(),
            state: {},
            top: Math.max.apply(null, target === undefined ? arr : arr.concat(target))
        };
    };

    /* ===== Parts of the Picture ===== */
    AV.parts.bars = function(host, data) {
        var box = AV.el('div', { 'class': 'av-bar-container' });
        var still = window.matchMedia('(prefers-reduced-motion: reduce)');
        host.append(box);

        function newBar() {
            return AV.el('div', { 'class': 'av-bar' }, AV.el('span', { 'class': 'av-bar-value' }));
        }

        /* The new values are already in place: the columns arrive from where the values were */
        function slide(bars, i, j) {
            var way = bars[j].offsetLeft - bars[i].offsetLeft;
            [[bars[i], way], [bars[j], -way]].forEach(function(move) {
                move[0].animate(
                    [{ transform: 'translateX(' + move[1] + 'px)' }, { transform: 'none' }],
                    { duration: Math.min(300, AV.player.beat * 0.6), easing: 'ease' }
                );
            });
        }

        return function(frame, step) {
            var bars = AV.fit(box, frame.arr.length, newBar);
            if (data.target !== undefined && !box.style.getPropertyValue('--av-target')) {
                box.style.setProperty('--av-target', data.target / frame.top);
                box.classList.add('has-target');
            }
            frame.arr.forEach(function(value, i) {
                var state = (frame.now.state || {})[i] || frame.state[i];
                bars[i].className = 'av-bar' + (state ? ' av-' + state : '');
                bars[i].style.height = 'max(8px, ' + (100 * value / frame.top) + '%)';
                bars[i].firstChild.textContent = value === null ? '?' : value;
            });
            if (step && frame.now.swap && !still.matches) slide(bars, frame.now.swap[0], frame.now.swap[1]);
        };
    };

    /* Letters under the columns they point at: frame.pointers = { L: 0, M: 9, H: 19 } */
    AV.parts.pointers = function(host, data) {
        var row = AV.el('div', { 'class': 'av-pointers' });
        host.append(row);
        return function(frame) {
            AV.fit(row, data.arr.length, function() { return AV.el('div'); }).forEach(function(cell, i) {
                cell.replaceChildren.apply(cell, Object.keys(frame.pointers).filter(function(name) {
                    return frame.pointers[name] === i;
                }).map(function(name) {
                    return AV.el('span', { 'class': 'av-pointer av-pointer-' + name }, name);
                }));
            });
        };
    };

    /* A row of numbered cells: frame[name] = { values, from (the first number), state }, frame.now[name] = marks */
    AV.parts.cells = function(name, key, english) {
        return function(host) {
            var row = AV.el('div', { 'class': 'av-cells' });
            host.append(AV.el('div', { 'class': 'av-panel' }, [
                AV.el('div', { 'class': 'av-panel-label' }, AV.tr(key, null, english)),
                row
            ]));
            return function(frame) {
                var cells = frame[name];
                AV.fit(row, cells.values.length, function() {
                    return AV.el('div', { 'class': 'av-cell' }, [
                        AV.el('span', { 'class': 'av-cell-index' }),
                        AV.el('span', { 'class': 'av-cell-value' })
                    ]);
                }).forEach(function(cell, i) {
                    var state = (frame.now[name] || {})[i] || (cells.state || {})[i];
                    cell.className = 'av-cell' + (state ? ' av-cell-' + state : '');
                    cell.children[0].textContent = (cells.from || 0) + i;
                    cell.children[1].textContent = cells.values[i] === null ? '\u00A0' : cells.values[i];
                });
            };
        };
    };

    /* ===== Sorting ===== */

    /* Steps over the array that the algorithm sorts; AV.swap changes it */
    AV.compare = function(arr, i, j) {
        return { type: 'COMPARE', i: i, j: j, a: arr[i], b: arr[j] };
    };

    AV.swap = function(arr, i, j) {
        var step = { type: 'SWAP', i: i, j: j, a: arr[i], b: arr[j] };
        arr[i] = step.b;
        arr[j] = step.a;
        return step;
    };

    AV.sorted = function(arr, from, to) {
        return { type: 'SORTED', from: from, to: to, value: arr[from] };
    };

    AV.defineSteps({
        /* A new stage of the algorithm; each one words it itself (mode.say) */
        PASS: { silent: true, pace: 0.3 },

        COMPARE: {
            stat: 'comparisons',
            say: ['av.log.compare', 'Compare arr[{i}]={a} with arr[{j}]={b}'],
            apply: function(frame, step) {
                frame.now.state = AV.mark([step.i, step.j], 'comparing');
            }
        },

        SWAP: {
            stat: 'swaps',
            say: ['av.log.swap', 'Swap arr[{i}]={a} ↔ arr[{j}]={b}'],
            apply: function(frame, step) {
                frame.arr[step.i] = step.b;
                frame.arr[step.j] = step.a;
                frame.now.state = AV.mark([step.i, step.j], 'swapping');
                frame.now.swap = [step.i, step.j];
            }
        },

        SORTED: {
            pace: 0.3,
            say: function(step) {
                return step.from === step.to
                    ? ['av.log.sorted', 'arr[{from}]={value} is in its final place']
                    : ['av.log.sorted_range', 'arr[{from}..{to}] is sorted'];
            },
            apply: function(frame, step) {
                Object.assign(frame.state, AV.mark(AV.range(step.from, step.to), 'sorted'));
            }
        }
    });

    AV.sorting = function(mode) {
        return Object.assign({
            view: [AV.parts.bars],
            stats: ['comparisons', 'swaps'],
            legend: [
                { swatch: 'default', key: 'default', text: 'Default' },
                { swatch: 'comparing', key: 'comparing', text: 'Comparing' },
                { swatch: 'swapping', key: 'swapping', text: 'Swapping' },
                { swatch: 'sorted', key: 'sorted', text: 'Sorted' }
            ],
            data: function() { return { arr: AV.randomArray(20, 5, 99) }; },
            frame: function(data) { return AV.arrayFrame(data.arr); }
        }, mode);
    };

    /* ===== Searching ===== */

    /* 20 different numbers; seven times out of ten the target is one of them */
    AV.searchData = function() {
        var numbers = AV.shuffle(AV.range(5, 99));
        return { arr: numbers.slice(0, 20), target: Math.random() < 0.7 ? AV.pick(numbers.slice(0, 20)) : numbers[20] };
    };

    AV.sortedSearchData = function() {
        var data = AV.searchData();
        data.arr.sort(function(a, b) { return a - b; });
        return data;
    };

    AV.parts.target = AV.parts.input(
        [{ name: 'target', key: 'av.input.target', text: 'Target:', type: 'number', min: 1, max: 99 }],
        function(values, data) { return { arr: data.arr, target: values.target }; }
    );

    /* What the comparison of arr[i] with the target says about its neighbors: the target cannot be in the range
       [from, to] dropped, it still can be in the range kept */
    AV.eliminate = function(arr, i, target, dropped, kept) {
        return {
            type: 'ELIMINATE', index: i, value: arr[i], sign: arr[i] < target ? '<' : '>', target: target,
            from: dropped[0], to: dropped[1], low: kept[0], high: kept[1]
        };
    };

    /* The two ends of a search; why — the numbers for the mode that explains the failure in its own words */
    AV.found = function(arr, i) {
        return [{ type: 'FOUND', index: i, value: arr[i] }, { type: 'DONE' }];
    };

    AV.notFound = function(target, why) {
        return [Object.assign({ type: 'NOT_FOUND', target: target }, why), { type: 'DONE' }];
    };

    AV.excludeBars = function(frame, from, to) {
        AV.range(from, to).forEach(function(i) {
            if (frame.state[i] === 'examined') return;
            frame.state[i] = 'examined';
            frame.stats.eliminated++;
        });
    };

    AV.defineSteps({
        /* One element after another */
        SCAN: {
            stat: 'comparisons',
            say: ['av.log.scan', 'Scan arr[{index}]={value} vs target={target}'],
            apply: function(frame, step) {
                frame.now.state = AV.mark([step.index], 'comparing');
                if (step.value !== step.target) AV.excludeBars(frame, step.index, step.index);
            }
        },

        ELIMINATE: {
            pace: 0.5,
            say: function(step) {
                return step.low > step.high
                    ? ['av.log.eliminate_all', 'arr[{index}]={value} {sign} {target}: drop [{from}..{to}], nothing is left']
                    : ['av.log.eliminate', 'arr[{index}]={value} {sign} {target}: drop [{from}..{to}], keep [{low}..{high}]'];
            },
            apply: function(frame, step) {
                AV.excludeBars(frame, step.from, step.to);
                frame.pointers = step.low > step.high ? {} : { L: step.low, H: step.high };
            }
        },

        FOUND: {
            say: ['av.log.found', 'Found {value} at index {index}'],
            apply: function(frame, step) {
                frame.state[step.index] = 'found';
            }
        },

        NOT_FOUND: {
            say: ['av.log.not_found', 'The target {target} is not in the array'],
            apply: function(frame) {
                AV.excludeBars(frame, 0, frame.arr.length - 1);
            }
        }
    });

    AV.searching = function(mode) {
        return Object.assign({
            view: [AV.parts.target, AV.parts.bars],
            stats: ['comparisons', 'eliminated'],
            legend: [
                { swatch: 'default', key: 'default', text: 'Default' },
                { swatch: 'comparing', key: 'checking', text: 'Checking' },
                { swatch: 'examined', key: 'eliminated', text: 'Eliminated' },
                { swatch: 'found', key: 'found', text: 'Found' }
            ],
            data: AV.sortedSearchData,
            frame: function(data) {
                var frame = AV.arrayFrame(data.arr, data.target);
                frame.pointers = { L: 0, H: data.arr.length - 1 };
                return frame;
            }
        }, mode);
    };
})();
