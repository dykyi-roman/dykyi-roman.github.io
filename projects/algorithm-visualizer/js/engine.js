/* ===== Algorithm Visualizer Engine =====
 *
 * An algorithm is data plus pure functions. AV['bubble-sort'] holds its texts (name, modes, depRules, details)
 * and an object per mode:
 *   view          the parts of the picture, top to bottom (functions from AV.parts)
 *   stats         the counters it shows (ids from AV.counters)
 *   legend        [{ swatch, key, text }]: suffix of the CSS class, suffix of the i18n key, English text
 *   data(old)     a new input; old is the one on the screen, if Reset asks for another
 *   frame(data)   what is on the screen before the first step
 *   steps(data)   what the algorithm does: [{ type: 'COMPARE', i: 0, j: 1, ... }, ...]
 *   say           { TYPE: ... } log lines that this mode words in its own way
 *
 * A step type is described in one place, AV.defineSteps:
 *   apply(frame, step, data)   how the step changes the frame
 *   say           its log line: [i18n key, English text] filled from the fields of the step,
 *                 or a function (step, data, stats) that returns [key, English text, parameters]
 *   label         the tag of the log line, the type itself by default
 *   stat          the counter that the step increases
 *   pace          how long it stays on the screen, in beats of the speed slider (1 by default)
 *   silent        step mode goes through it without a stop
 *
 * frame.now is what only the current step highlights: it is emptied before every step, the rest stays.
 * The frame number n is always the first frame with n steps applied. Run, Next, Back and a change of language
 * all draw it from there, so they cannot show different pictures.
 *
 * Nothing in this file and in the algorithms touches the DOM while loading: verify.js runs them in Node. */

(function() {
    'use strict';

    var AV = window.AV = window.AV || {};

    AV.parts = {};
    AV.stepTypes = {};

    /* id: English label; the i18n key is av.stat.{id} */
    AV.counters = {
        comparisons: 'Comparisons',
        swaps: 'Swaps',
        writes: 'Writes',
        reads: 'Reads',
        eliminated: 'Eliminated',
        nodes_visited: 'Nodes Visited',
        edges_explored: 'Edges Explored',
        nodes_inserted: 'Nodes Inserted',
        calls: 'Calls',
        cache_hits: 'Cache Hits',
        duplicate_calls: 'Duplicate Calls',
        hash_compares: 'Hash Compares',
        char_compares: 'Char Compares',
        matches_found: 'Matches Found',
        cells_filled: 'Cells Filled',
        insertions: 'Insertions',
        collisions: 'Collisions',
        key_compares: 'Key Compares',
        probes: 'Probes',
        passes: 'Passes',
        edges_checked: 'Edges Checked',
        relaxations: 'Relaxations',
        tree_edges: 'Tree Edges',
        tree_weight: 'Tree Weight',
        rotations: 'Rotations',
        recolorings: 'Recolorings'
    };

    AV.defineSteps = function(types) {
        Object.assign(AV.stepTypes, types);
    };

    /* The mode of an algorithm, which knows its own name; undefined if there is no such mode */
    AV.getMode = function(algorithm, id) {
        var mode = AV[algorithm] && AV[algorithm][id];
        return mode && Object.assign(mode, { algorithm: algorithm, id: id });
    };

    /* ===== Texts ===== */

    /* A number as the texts and the picture show it: ∞, and a real minus before a negative one */
    AV.number = function(value) {
        if (value === Infinity) return '∞';
        return value < 0 ? '−' + -value : String(value);
    };

    /* I18N.t fills the holes of a translation only, the English text next to the key needs them filled too */
    AV.tr = function(key, params, english) {
        var text = I18N.t(key, null, english);
        if (!params) return text;
        return text.replace(/\{(\w+)\}/g, function(hole, name) {
            if (!(name in params)) return hole;
            var value = params[name];
            if (typeof value === 'number') return AV.number(value);
            return Array.isArray(value) ? value.join(', ') : value;
        });
    };

    /* "Fibonacci — Top-Down"; an algorithm with one mode is named without it */
    AV.title = function(mode) {
        var algorithm = AV[mode.algorithm];
        var name = AV.tr(mode.algorithm + '.name', null, algorithm.name);
        if (algorithm.modes.length === 1) return name;
        return name + ' — ' + AV.modeText(mode, 'label');
    };

    /* The label or the description of a mode */
    AV.modeText = function(mode, field) {
        var texts = AV[mode.algorithm].modes.find(function(item) { return item.id === mode.id; });
        return AV.tr(mode.algorithm + '.modes.' + mode.id + '.' + field, null, texts[field]);
    };

    AV.statLabel = function(id) {
        return AV.tr('av.stat.' + id, null, AV.counters[id]);
    };

    /* The log line of a step, { label, text }, or null if the step says nothing.
       stats is what the counters show after the step */
    AV.describe = function(mode, step, data, stats) {
        var type = AV.stepTypes[step.type];
        var say = (mode.say && mode.say[step.type]) || type.say;
        if (typeof say === 'function') say = say(step, data, stats);
        return say ? { label: type.label || step.type, text: AV.tr(say[0], say[2] || step, say[1]) } : null;
    };

    /* ===== Frames ===== */
    AV.firstFrame = function(mode, data) {
        var frame = mode.frame(data);
        frame.now = {};
        frame.stats = {};
        mode.stats.forEach(function(id) { frame.stats[id] = 0; });
        return frame;
    };

    AV.applyStep = function(frame, step, data) {
        var type = AV.stepTypes[step.type];
        frame.now = {};
        if (type.stat) frame.stats[type.stat]++;
        if (type.apply) type.apply(frame, step, data);
    };

    AV.defineSteps({
        DONE: {
            say: function(step, data, stats) {
                var line = Object.keys(stats).map(function(id) { return AV.statLabel(id) + ': ' + stats[id]; });
                return ['av.log.done', 'Done. {stats}', { stats: line.join(', ') }];
            }
        }
    });

    /* ===== Helpers for Steps and Frames ===== */

    /* [from..to], both ends included */
    AV.range = function(from, to) {
        var list = [];
        for (var i = from; i <= to; i++) list.push(i);
        return list;
    };

    /* AV.mark([2, 5], 'comparing') → { 2: 'comparing', 5: 'comparing' } */
    AV.mark = function(ids, state) {
        var marks = {};
        ids.forEach(function(id) { marks[id] = state; });
        return marks;
    };

    /* ===== Random Input ===== */
    AV.random = function(min, max) {
        return min + Math.floor(Math.random() * (max - min + 1));
    };

    AV.randomArray = function(size, min, max) {
        return AV.range(1, size).map(function() { return AV.random(min, max); });
    };

    AV.pick = function(list) {
        return list[AV.random(0, list.length - 1)];
    };

    /* The next input of a mode with ready samples: what was typed into the fields stays (typed: true),
       a sample gives way to another one. id: the property that tells the samples apart */
    AV.sample = function(samples, old, id) {
        if (old && old.typed) return old;
        return AV.pick(samples.filter(function(sample) { return !old || sample[id] !== old[id]; }));
    };

    AV.shuffle = function(list) {
        var copy = list.slice();
        for (var i = copy.length - 1; i > 0; i--) {
            var j = AV.random(0, i);
            var kept = copy[i];
            copy[i] = copy[j];
            copy[j] = kept;
        }
        return copy;
    };

    /* ===== DOM ===== */
    function build(el, attrs, children) {
        Object.keys(attrs || {}).forEach(function(name) {
            if (attrs[name] !== undefined && attrs[name] !== null) el.setAttribute(name, attrs[name]);
        });
        if (children !== undefined) el.append.apply(el, [].concat(children));
        return el;
    }

    /* AV.el('div', { 'class': 'av-bar' }, [child, 'text']) */
    AV.el = function(tag, attrs, children) {
        return build(document.createElement(tag), attrs, children);
    };

    AV.svg = function(tag, attrs, children) {
        return build(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, children);
    };

    /* Gives the parent exactly n children: the ones it has are kept, so their CSS transitions go on */
    AV.fit = function(parent, n, make) {
        while (parent.children.length > n) parent.lastElementChild.remove();
        while (parent.children.length < n) parent.append(make(parent.children.length));
        return Array.from(parent.children);
    };

    /* A box wider than the screen scrolls until its cells from first to last are seen.
       labels: how much of its left edge is taken by the labels that stay in place */
    AV.reveal = function(box, first, last, labels) {
        var left = first.offsetLeft - labels - 20;
        var right = last.offsetLeft + last.offsetWidth + 20 - box.clientWidth;
        if (box.scrollLeft > left) box.scrollLeft = left;
        else if (box.scrollLeft < right) box.scrollLeft = right;
    };

    /* A small label in front of a row or a formula */
    AV.caption = function(key, english) {
        return AV.el('span', { 'class': 'av-caption' }, AV.tr(key, null, english));
    };

    /* Builds the parts in the host and returns the function that draws a frame on them.
       It gets the step too when the frame was reached by this step and may be animated. */
    AV.mount = function(parts, host, data, mode) {
        var draws = parts.map(function(part) { return part(host, data, mode); });
        return function(frame, step) {
            draws.forEach(function(draw) { if (draw) draw(frame, step); });
        };
    };

    /* Several parts side by side */
    AV.parts.row = function(parts) {
        return function(host, data, mode) {
            var row = AV.el('div', { 'class': 'av-row' });
            host.append(row);
            return AV.mount(parts, row, data, mode);
        };
    };

    /* "Inserting: 45": one line at the right edge, text(frame, data) is what follows the label */
    AV.parts.note = function(key, english, text) {
        return function(host, data) {
            var value = AV.el('b');
            host.append(AV.el('div', { 'class': 'av-note' }, [AV.tr(key, null, english), value]));
            return function(frame) { value.textContent = text(frame, data); };
        };
    };
})();
