/* ===== Design Pattern Visualizer Engine ===== */

/*
 * Every pattern file fills PV.patterns['{pattern}'] with modes, depRules, details and codeExamples and calls
 * PV.registerMode() once per mode. A mode is data: the diagram markup, its UML relations and the steps
 * of the flow. Everything that moves is drawn from that data here, so Run, Step Mode, stepping back
 * and a resize all go through the same three functions: _applyStep(), _rewindTo() and _paint().
 */

var PV = window.PV || {};
window.PV = PV;

PV.state = {
    pattern: 'simple-factory',
    mode: null,
    running: false,
    paused: false,
    stepIndex: 0,
    requestId: 0,
    stepDelay: 600,
    stepsCompleted: 0,
    objectsCreated: 0,
    _runToken: 0,
    _wake: null
};

/* The patterns by id. They live apart from the engine: one of them is called 'state', like PV.state. */
PV.patterns = {};

/* What is on the canvas now: the relations of the mode and the flow played over it. */
PV.scene = { relations: [], steps: [], options: {}, index: 0, logMarks: [] };

PV.stepMode = { active: false };

/* ===== Text Helpers ===== */
PV.esc = function(str) {
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};

PV._each = function(selector, fn) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), fn);
};

/* A step field may name one element or several. */
PV._list = function(value) {
    return !value ? [] : (Array.isArray(value) ? value : [value]);
};

/* ===== Event Log ===== */
PV.log = function(type, text) {
    var logEl = document.getElementById('event-log');
    if (!logEl) return;
    var now = new Date();
    var ts = now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0');
    var entry = document.createElement('div');
    entry.className = 'log-entry';

    var timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    timeSpan.textContent = ts;

    var typeSpan = document.createElement('span');
    typeSpan.className = 'log-type ' + type;
    typeSpan.textContent = (window.I18N && I18N.t) ? I18N.t('ui.log.type.' + type, {}, type) : type;

    var textSpan = document.createElement('span');
    textSpan.className = 'log-text';
    textSpan.textContent = text;

    entry.appendChild(timeSpan);
    entry.appendChild(typeSpan);
    entry.appendChild(textSpan);
    logEl.appendChild(entry);
    logEl.scrollTop = logEl.scrollHeight;
};

PV.clearLog = function() {
    var logEl = document.getElementById('event-log');
    if (logEl) logEl.innerHTML = '';
};

PV._logLength = function() {
    var logEl = document.getElementById('event-log');
    return logEl ? logEl.children.length : 0;
};

/* Drops the lines written after the log had `length` of them. */
PV._truncateLog = function(length) {
    var logEl = document.getElementById('event-log');
    while (logEl && logEl.children.length > length) logEl.lastChild.remove();
};

PV._copy = function(text, buttonId) {
    navigator.clipboard.writeText(text).then(function() {
        var btn = document.getElementById(buttonId);
        if (!btn) return;
        btn.textContent = I18N.t('ui.btn.copied', null, 'Copied!');
        setTimeout(function() { btn.textContent = I18N.t('ui.btn.copy', null, 'Copy'); }, 1500);
    }).catch(function(e) { console.warn('Copy failed', e); });
};

PV.copyLog = function() {
    var lines = [];
    PV._each('#event-log .log-entry', function(entry) {
        lines.push(Array.prototype.map.call(entry.children, function(part) { return part.textContent; }).join(' '));
    });
    PV._copy(lines.join('\n'), 'btn-copy-log');
};

/* ===== Stats ===== */
PV.updateStats = function() {
    var s = PV.state;
    document.getElementById('stat-steps').textContent = s.stepsCompleted;
    document.getElementById('stat-objects').textContent = s.objectsCreated;
};

/* Both numbers follow from the position in the flow, so stepping back cannot make them drift. */
PV._syncStats = function() {
    var created = {};
    PV.scene.steps.slice(0, PV.scene.index).forEach(function(step) {
        PV._list(step.spawnId).forEach(function(id) { created[id] = true; });
    });
    PV.state.stepIndex = PV.scene.index;
    PV.state.stepsCompleted = PV.scene.index;
    PV.state.objectsCreated = Object.keys(created).length;
    PV.updateStats();
};

/* ===== Pause / Resume ===== */

/* Resolves after ms of unpaused time, or at once when the run is cancelled. */
PV.sleep = function(ms) {
    return new Promise(function(resolve) {
        var state = PV.state;
        var timer = setTimeout(function() {
            if (state.paused) state._wake = done;
            else done();
        }, ms);
        function done() {
            clearTimeout(timer);
            state._wake = null;
            state._cancel = null;
            resolve();
        }
        state._cancel = done;
    });
};

PV.pause = function() {
    if (!PV.state.running) return;
    PV.state.paused = true;
    PV.updateControls();
};

PV.resume = function() {
    PV.state.paused = false;
    if (PV.state._wake) PV.state._wake();
    PV.updateControls();
};

/* Ends whatever is playing. The token tells a sleeping run that it is no longer the current one. */
PV.stopFlow = function() {
    PV.state._runToken++;
    PV.state.running = false;
    PV.state.paused = false;
    PV.stepMode.active = false;
    if (PV.state._cancel) PV.state._cancel();
    PV.updateControls();
};

PV.nextRequestId = function() {
    return ++PV.state.requestId;
};

/* ===== Accent Colors ===== */
PV.themes = {
    'simple-factory':   { accent: '#3B82F6', bg: '#0d1630', light: '#152048' },
    'factory-method':   { accent: '#8B5CF6', bg: '#1a1630', light: '#241e48' },
    'abstract-factory': { accent: '#6366F1', bg: '#161830', light: '#1e2248' },
    'builder':          { accent: '#F59E0B', bg: '#1f1a0d', light: '#302615' },
    'prototype':        { accent: '#10B981', bg: '#0d1f18', light: '#153024' },
    'singleton':        { accent: '#EC4899', bg: '#1f0d1a', light: '#301524' },
    'pool':             { accent: '#F97316', bg: '#1f150d', light: '#302015' },
    'static-factory':   { accent: '#84CC16', bg: '#1a1f0d', light: '#283015' },
    'adapter':          { accent: '#06B6D4', bg: '#0d1a20', light: '#152a35' },
    'bridge':           { accent: '#A855F7', bg: '#1a0d2a', light: '#241540' },
    'composite':        { accent: '#22C55E', bg: '#0d1f12', light: '#15301c' },
    'decorator':        { accent: '#EF4444', bg: '#1f0d0d', light: '#301515' },
    'facade':           { accent: '#FBBF24', bg: '#1f1b0d', light: '#302b15' },
    'flyweight':        { accent: '#14B8A6', bg: '#0d1f1c', light: '#15302c' },
    'proxy':            { accent: '#F472B6', bg: '#1f0d18', light: '#301524' },
    'observer':         { accent: '#2DD4BF', bg: '#0d1f1d', light: '#15302e' },
    'strategy':         { accent: '#FACC15', bg: '#1f1c0d', light: '#302c15' },
    'command':          { accent: '#FB923C', bg: '#1f160d', light: '#302215' },
    'state':            { accent: '#818CF8', bg: '#14142a', light: '#1e1e44' },
    'chain-of-responsibility': { accent: '#38BDF8', bg: '#0d1a2a', light: '#152a40' },
    'iterator':         { accent: '#A3E635', bg: '#181f0d', light: '#283015' },
    'mediator':         { accent: '#C084FC', bg: '#1a0d30', light: '#241548' },
    'memento':          { accent: '#FDA4AF', bg: '#1f0d12', light: '#30151c' },
    'template-method':  { accent: '#FB7185', bg: '#1f0d14', light: '#30151e' },
    'visitor':          { accent: '#34D399', bg: '#0d1f16', light: '#153026' }
};

/* Dark text on the light accents, white on the others: a step number has to be readable on both. */
PV._textOn = function(hex) {
    var c = [1, 3, 5].map(function(i) {
        var v = parseInt(hex.substr(i, 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var luminance = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return luminance > 0.25 ? '#141922' : '#ffffff';
};

/* Creation is green, unless the pattern itself is green: then the two arrows would look the same. */
PV._createColor = function(hex) {
    var r = parseInt(hex.substr(1, 2), 16);
    var g = parseInt(hex.substr(3, 2), 16);
    var b = parseInt(hex.substr(5, 2), 16);
    return g > r && g >= b && r < 150 ? '#F59E0B' : '#10B981';
};

PV.setAccentColors = function(patternId) {
    var root = document.documentElement.style;
    var t = PV.themes[patternId] || PV.themes['simple-factory'];
    root.setProperty('--pv-accent', t.accent);
    root.setProperty('--pv-accent-bg', t.bg);
    root.setProperty('--pv-accent-light', t.light);
    root.setProperty('--pv-on-accent', PV._textOn(t.accent));
    root.setProperty('--pv-create', PV._createColor(t.accent));
};

/* ===== Diagram Markup ===== */

/*
 * A member is a string ('+of(value): Number', '-cache: Map', 'deliver()') or an object:
 *   { text, abstract: true, isStatic: true }     UML italics and underline
 *   { text, live: 'val-id', value: 'null' }      a value the steps can change through step.values
 * Without a sign of its own a method is public and a field is private.
 */
PV._renderMember = function(member, kind) {
    var m = typeof member === 'string' ? { text: member } : member;
    var text = m.text;
    var sign = kind === 'method' ? '+' : '\u2212';
    if (/^[+#\-\u2212]/.test(text)) {
        sign = text.charAt(0) === '-' ? '\u2212' : text.charAt(0);
        text = text.slice(1);
    }
    var cls = kind + (m.abstract ? ' is-abstract' : '') + (m.isStatic ? ' is-static' : '');
    var html = '<span class="' + cls + '"><span class="pv-sign">' + sign + '</span> <span class="pv-member">' + PV.esc(text) + '</span>';
    if (m.live) {
        html += ' <span class="pv-live" id="' + m.live + '" data-initial="' + PV.esc(m.value) + '">' + PV.esc(m.value) + '</span>';
    }
    return html + '</span>';
};

PV.renderClass = function(id, name, options) {
    var opts = options || {};
    var html = '<div class="pv-class-box" id="' + id + '"' +
        (opts.tooltip ? ' data-tooltip="' + PV.esc(opts.tooltip) + '"' : '') + '>' +
        '<div class="pv-class-header' + (opts.stereotype === 'abstract' ? ' is-abstract' : '') + '">' +
        (opts.stereotype ? '<span class="stereotype">&laquo;' + PV.esc(opts.stereotype) + '&raquo;</span>' : '') +
        PV.esc(name) + '</div>';
    [['fields', 'field'], ['methods', 'method']].forEach(function(section) {
        var members = opts[section[0]];
        if (!members || !members.length) return;
        html += '<div class="pv-class-section">' +
            members.map(function(m) { return PV._renderMember(m, section[1]); }).join('') + '</div>';
    });
    return html + '</div>';
};

/* visible: the object exists before the flow starts. The others wait for a step to spawn them. */
PV.renderObject = function(id, label, options) {
    var opts = options || {};
    return '<div class="pv-object' + (opts.visible ? ' pv-spawned' : '') + '" id="' + id + '"' +
        (opts.visible ? ' data-visible="1"' : '') +
        (opts.tooltip ? ' data-tooltip="' + PV.esc(opts.tooltip) + '"' : '') + '>' +
        '<span class="pv-object-name">' + PV.esc(label) + '</span>' +
        (opts.live ? ' <span class="pv-live" id="' + opts.live + '" data-initial="' + PV.esc(opts.value) + '">' + PV.esc(opts.value) + '</span>' : '') +
        '</div>';
};

/* What a mode's view() gets: the two boxes with their tooltips translated, and the flex containers. */
PV._viewHelpers = function(patternId) {
    function withTooltip(opts) {
        var o = Object.assign({}, opts);
        if (o.tip) o.tooltip = I18N.t(patternId + '.tooltip.' + o.tip[0], null, o.tip[1]);
        return o;
    }
    function box(cls, children, opts) {
        var o = opts || {};
        var style = (o.gap !== undefined ? 'gap:' + o.gap + 'px;' : '') + (o.style || '');
        return '<div class="' + cls + (o.cls ? ' ' + o.cls : '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + children.join('') + '</div>';
    }
    return {
        cls: function(id, name, opts) { return PV.renderClass(id, name, withTooltip(opts)); },
        obj: function(id, label, opts) { return PV.renderObject(id, label, withTooltip(opts)); },
        row: function(children, opts) { return box('pv-row', children, opts); },
        col: function(children, opts) { return box('pv-col', children, opts); },
        label: function(key, fallback) { return '<div class="pv-group-label">' + PV.esc(I18N.t(key, null, fallback)) + '</div>'; }
    };
};

/* ===== Legend ===== */
PV._LEGEND = [
    ['flow', 'Flow'], ['create', 'Create'], ['response', 'Response'],
    ['inherit', 'Inherit'], ['implement', 'Implement'], ['compose', 'Compose'], ['aggregate', 'Aggregate'], ['depend', 'Depend'],
    ['object', 'Object'], ['property', 'Property']
];

PV._arrowKind = function(logType) {
    return logType === 'RESPONSE' ? 'response' : (logType === 'CREATE' || logType === 'CLONE' ? 'create' : 'flow');
};

/* The legend names what the diagram really holds, so it is worked out rather than written by hand. */
PV._renderLegend = function(html, def) {
    var used = { object: html.indexOf('class="pv-object') !== -1, property: html.indexOf('class="pv-live"') !== -1 };
    def.relations.forEach(function(r) { used[r[2]] = true; });
    def.steps.forEach(function(s) { used[PV._arrowKind(s.logType)] = true; });
    var own = def.legend || {};
    return '<div class="pv-flow-legend">' + PV._LEGEND.filter(function(l) { return used[l[0]]; }).map(function(l) {
        var text = own[l[0]] || ['ui.legend.' + l[0], l[1]];
        return '<div class="legend-item"><span class="legend-mark legend-' + l[0] + '"></span>' + PV.esc(I18N.t(text[0], null, text[1])) + '</div>';
    }).join('') + '</div>';
};

/* ===== Mode Registration ===== */

/*
 * def.view(v)      markup of the diagram, built with the helpers above
 * def.relations    [fromId, toId, type, { label: [i18nKey, fallback], shift: px }]
 *                  type: inherit | implement | compose | aggregate | depend,
 *                  or link: a reference between two objects, drawn once both of them exist
 * def.steps        [{ elementId, label, description, logType, ... }], see README for the optional fields.
 *                  The description is translated by the key {pattern}.step.{mode}.{index}
 * def.request      name of the scenario in the log, key {pattern}.stepLabel.{mode}
 * def.legend       own wording for a legend entry: { flow: [i18nKey, fallback] }
 */
PV.registerMode = function(patternId, modeId, def) {
    var steps = def.steps.map(function(step, i) {
        return Object.assign({ descriptionKey: patternId + '.step.' + modeId + '.' + i }, step);
    });
    var mode = {
        def: def,
        init: function() {
            var html = def.view(PV._viewHelpers(patternId));
            document.getElementById('pv-canvas').innerHTML = html + PV._renderLegend(html, def);
            document.getElementById('viz-area').scrollLeft = 0;
            PV.scene = { relations: def.relations, steps: [], options: {}, index: 0, logMarks: [] };
            PV._syncStats();
            PV._observe();
            PV._paint();
        },
        steps: function() { return steps; },
        stepOptions: function() {
            return { requestLabel: I18N.t(patternId + '.stepLabel.' + modeId, null, def.request) };
        },
        run: function() { return PV.animateFlow(mode.steps(), mode.stepOptions()); }
    };
    PV.patterns[patternId][modeId] = mode;
};

/* ===== Tooltips ===== */
PV.initTooltips = function() {
    function remove(target) {
        var tip = target.querySelector('.pv-tooltip');
        if (tip) tip.remove();
    }
    document.addEventListener('mouseover', function(e) {
        var target = e.target.closest('[data-tooltip]');
        if (!target || target.querySelector('.pv-tooltip')) return;
        var tip = document.createElement('div');
        var box = PV._box(target);
        /* The first row has no room above it */
        tip.className = 'pv-tooltip' + (box.top < 100 ? ' is-below' : '');
        tip.textContent = target.getAttribute('data-tooltip');
        target.appendChild(tip);

        /* Beside an edge the tooltip moves into the part of the area that is on the screen; its pointer stays over the box */
        var area = document.getElementById('viz-area');
        var half = tip.offsetWidth / 2 + 6;
        var shift = Math.max(area.scrollLeft + half - box.cx, 0) || Math.min(area.scrollLeft + area.clientWidth - half - box.cx, 0);
        if (shift) tip.style.setProperty('--pv-shift', Math.round(shift) + 'px');
    });
    document.addEventListener('mouseout', function(e) {
        var target = e.target.closest('[data-tooltip]');
        if (target && !target.contains(e.relatedTarget)) remove(target);
    });
};

/* ===== Geometry ===== */

/*
 * Place of an element inside the diagram, in the coordinates of the SVG layers. It is taken from the
 * layout and not from the screen: the highlight and the spawn animation transform a box, and an arrow
 * measured through a transform would take another route when the same step is drawn again.
 * offsetWidth and offsetHeight depend on the transform too, so the size comes from the styles.
 */
PV._box = function(el) {
    var area = document.getElementById('viz-area');
    var css = getComputedStyle(el);
    var width = parseFloat(css.width);
    var height = parseFloat(css.height);
    var left = 0;
    var top = 0;
    for (var node = el; node && node !== area; node = node.offsetParent) {
        left += node.offsetLeft;
        top += node.offsetTop;
    }
    return { left: left, top: top, width: width, height: height, cx: left + width / 2, cy: top + height / 2 };
};

/* Where the ray from the box's centre (cx, cy) to the target leaves the box. The centre may have been
   moved aside, so the edges are taken one by one. */
PV._edgePoint = function(box, targetX, targetY, padding) {
    /* A wide box is not aimed at its very centre, or the line would meet its long side almost flat */
    var slack = Math.max(0, box.width / 2 - 70);
    var originX = box.cx + Math.max(-slack, Math.min(slack, targetX - box.cx));
    var dx = targetX - originX;
    var dy = targetY - box.cy;
    if (dx === 0 && dy === 0) return { x: box.cx, y: box.cy };
    var edgeX = dx > 0 ? box.left + box.width + padding : box.left - padding;
    var edgeY = dy > 0 ? box.top + box.height + padding : box.top - padding;
    var k = Math.min(dx === 0 ? Infinity : (edgeX - originX) / dx, dy === 0 ? Infinity : (edgeY - box.cy) / dy);
    return { x: originX + dx * k, y: box.cy + dy * k };
};

PV._inside = function(box, p, padding) {
    return p.x > box.left - padding && p.x < box.left + box.width + padding &&
        p.y > box.top - padding && p.y < box.top + box.height + padding;
};

/* A curve is one bend, { from, ctrl, to }, or a detour, which keeps the points it runs through in trail */
PV._curvePoint = function(c, t) {
    if (!c.ctrl) return c.trail[Math.round(t * (c.trail.length - 1))];
    var u = 1 - t;
    return {
        x: u * u * c.from.x + 2 * u * t * c.ctrl.x + t * t * c.to.x,
        y: u * u * c.from.y + 2 * u * t * c.ctrl.y + t * t * c.to.y
    };
};

/* True when the straight line from p to q passes through the box grown by `room` on every side */
PV._crosses = function(box, p, q, room) {
    var left = box.left - room;
    var right = box.left + box.width + room;
    var top = box.top - room;
    var bottom = box.top + box.height + room;
    if ((p.x <= left && q.x <= left) || (p.x >= right && q.x >= right) || (p.y <= top && q.y <= top) || (p.y >= bottom && q.y >= bottom)) return false;
    var enter = 0;
    var leave = 1;
    if (q.x !== p.x) {
        enter = Math.max(enter, Math.min((left - p.x) / (q.x - p.x), (right - p.x) / (q.x - p.x)));
        leave = Math.min(leave, Math.max((left - p.x) / (q.x - p.x), (right - p.x) / (q.x - p.x)));
    }
    if (q.y !== p.y) {
        enter = Math.max(enter, Math.min((top - p.y) / (q.y - p.y), (bottom - p.y) / (q.y - p.y)));
        leave = Math.min(leave, Math.max((top - p.y) / (q.y - p.y), (bottom - p.y) / (q.y - p.y)));
    }
    return enter < leave;
};

/* ===== SVG ===== */
PV._svg = function(tag, attrs, parent) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs).forEach(function(name) { node.setAttribute(name, attrs[name]); });
    if (parent) parent.appendChild(node);
    return node;
};

PV._addMarkers = function(svg) {
    var defs = PV._svg('defs', {}, svg);
    [
        /* id, width, height, refX, shape, attributes */
        ['pv-arrow-flow', 8, 6, 8, 'polygon', { points: '0 0, 8 3, 0 6', 'class': 'flow-arrow-head' }],
        ['pv-arrow-response', 8, 6, 8, 'polygon', { points: '0 0, 8 3, 0 6', 'class': 'flow-arrow-head-response' }],
        ['pv-arrow-create', 8, 6, 8, 'polygon', { points: '0 0, 8 3, 0 6', 'class': 'flow-arrow-head-create' }],
        ['pv-triangle', 14, 12, 13, 'polygon', { points: '1 1, 13 6, 1 11', 'class': 'pv-marker-open' }],
        ['pv-diamond', 14, 10, 1, 'polygon', { points: '1 5, 7 1, 13 5, 7 9', 'class': 'pv-marker-full' }],
        ['pv-diamond-open', 14, 10, 1, 'polygon', { points: '1 5, 7 1, 13 5, 7 9', 'class': 'pv-marker-open' }],
        ['pv-open-arrow', 10, 8, 9, 'path', { d: 'M 1 1 L 9 4 L 1 7', 'class': 'pv-marker-line' }]
    ].forEach(function(m) {
        var marker = PV._svg('marker', {
            id: m[0], markerWidth: m[1], markerHeight: m[2], refX: m[3], refY: m[2] / 2,
            orient: 'auto', markerUnits: 'userSpaceOnUse'
        }, defs);
        if (/^pv-arrow/.test(m[0])) {
            marker.setAttribute('viewBox', '0 0 8 6');
            marker.setAttribute('markerWidth', 14);
            marker.setAttribute('markerHeight', 10.5);
        }
        PV._svg(m[4], m[5], marker);
    });
};

PV._RELATIONS = {
    inherit: { 'marker-end': 'url(#pv-triangle)' },
    implement: { 'marker-end': 'url(#pv-triangle)' },
    compose: { 'marker-start': 'url(#pv-diamond)' },
    aggregate: { 'marker-start': 'url(#pv-diamond-open)' },
    depend: { 'marker-end': 'url(#pv-open-arrow)' },
    link: {}
};

/* An object that no step has spawned yet cannot hold a reference to anything. */
PV._exists = function(el) {
    return !el.classList.contains('pv-object') || el.classList.contains('pv-spawned');
};

/* The lines lie under the boxes, so they never cross out a method name. shift moves a line sideways
   when two relations join the same pair of classes. */
PV._drawRelation = function(relation, svg, top) {
    var fromEl = document.getElementById(relation[0]);
    var toEl = document.getElementById(relation[1]);
    var opts = relation[3] || {};
    if (!fromEl || !toEl) return;
    if (relation[2] === 'link' && !(PV._exists(fromEl) && PV._exists(toEl))) return;
    var a = PV._box(fromEl);
    var b = PV._box(toEl);
    if (opts.shift) {
        var len = Math.hypot(b.cx - a.cx, b.cy - a.cy) || 1;
        var sideX = -(b.cy - a.cy) / len * opts.shift;
        var sideY = (b.cx - a.cx) / len * opts.shift;
        [a, b].forEach(function(box) { box.cx += sideX; box.cy += sideY; });
    }
    var from = PV._edgePoint(a, b.cx, b.cy, 2);
    var to = PV._edgePoint(b, a.cx, a.cy, 2);
    PV._placed.marks.push(from, to);
    PV._mark([from, to]);
    PV._svg('line', Object.assign({
        x1: from.x, y1: from.y, x2: to.x, y2: to.y, 'class': 'pv-relation pv-relation-' + relation[2]
    }, PV._RELATIONS[relation[2]]), svg);
    if (opts.label) {
        var name = I18N.t(opts.label[0], null, opts.label[1]);
        PV._svg('text', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, 'class': 'pv-relation-label' }, top).textContent = name;
        /* The room the word takes, six pixels a letter: the step plate keeps off it */
        PV._placed.labels.push({ left: (from.x + to.x) / 2 - name.length * 3, top: (from.y + to.y) / 2 - 7, width: name.length * 6, height: 14 });
    }
};

/* ===== Flow Arrows ===== */

/* True when a curve meets the side of a box almost along it: the arrow head would lie on the border. */
PV._grazes = function(box, p, ctrl) {
    var dx = Math.abs(p.x - ctrl.x);
    var dy = Math.abs(p.y - ctrl.y);
    var onSide = p.x < box.left || p.x > box.left + box.width;
    return (onSide ? dx : dy) < 0.45 * Math.hypot(dx, dy);
};

/* A curve may clip the corner of a box by this many pixels and still count as one that goes round it */
PV._HIDDEN_SLACK = 6;

/*
 * Of several curves between the two boxes takes the one that hides least behind other boxes and keeps
 * away from the arrows already drawn, from the legend and from the edges. A call and its answer bend to
 * opposite sides by themselves. When every bend dives under a box, the arrow takes a detour round it.
 */
PV._route = function(a, b, others, drawn) {
    var canvas = PV._box(document.getElementById('pv-canvas'));
    var legend = PV._box(document.querySelector('#pv-canvas .pv-flow-legend'));
    var dx = b.cx - a.cx;
    var dy = b.cy - a.cy;
    var dist = Math.hypot(dx, dy) || 1;
    var base = Math.max(24, Math.min(dist * 0.22, 70));
    var best = null;

    /* Where an arrow may run: inside the canvas and above the legend */
    function open(p) {
        return p.x >= 6 && p.y >= 6 && p.x <= canvas.left + canvas.width + 14 && p.y <= legend.top - 6;
    }

    [1, 1.8, 2.7, 3.8, -1, -1.8, -2.7].forEach(function(factor) {
        var ctrl = { x: (a.cx + b.cx) / 2 - dy / dist * base * factor, y: (a.cy + b.cy) / 2 + dx / dist * base * factor };
        var curve = { ctrl: ctrl, from: PV._edgePoint(a, ctrl.x, ctrl.y, 3), to: PV._edgePoint(b, ctrl.x, ctrl.y, 3), points: [], trail: [], hidden: 0 };
        var cost = Math.abs(factor) * 1.5 + (factor < 0 ? 2 : 0);
        if (PV._grazes(a, curve.from, ctrl)) cost += 3;
        if (PV._grazes(b, curve.to, ctrl)) cost += 6;
        for (var t = 0.06; t < 0.95; t += 0.08) {
            var p = PV._curvePoint(curve, t);
            curve.points.push(p);
            if (drawn.some(function(d) { return d.points.some(function(q) { return Math.hypot(p.x - q.x, p.y - q.y) < 13; }); })) cost += 1.6;
            if (p.x < 14 || p.y < 14 || p.x > canvas.left + canvas.width + 10 || p.y > legend.top - 10) cost += 6;
        }
        /* How much of the curve cannot be seen: behind a box that is not its own, outside the canvas, or
           lying on an arrow drawn before it. Crossing such an arrow hides nothing, so a short run is let go. */
        var last = curve.from;
        var along = 0;
        for (var i = 1; i < 48; i++) {
            var q = PV._curvePoint(curve, i / 48);
            var piece = Math.hypot(q.x - last.x, q.y - last.y);
            curve.trail.push(q);
            along = i > 11 && i < 37 && PV._taken(q, 2) ? along + piece : 0;
            if (along > 18 || !open(q) || others.some(function(o) { return PV._inside(o, q, 4); })) curve.hidden += piece;
            last = q;
        }
        curve.cost = cost + curve.hidden * 0.5;
        if (!best || curve.cost < best.cost) best = curve;
    });
    return (best.hidden > PV._HIDDEN_SLACK && PV._detour(a, b, others, open)) || best;
};

/*
 * The lines already drawn are kept on a grid of four-pixel cells: 2 where an arrow runs, 4 where a
 * relation does, 1 where either is near, an arrow within a dozen pixels. A margin of twenty cells keeps
 * a point just outside the area on the grid.
 */
PV._grid = function() {
    var area = document.getElementById('viz-area');
    var width = Math.ceil(area.scrollWidth / 4) + 40;
    return { width: width, cells: new Uint8Array(width * (Math.ceil(area.scrollHeight / 4) + 40)) };
};

PV._cell = function(p) {
    return (Math.round(p.y / 4) + 20) * PV._placed.grid.width + Math.round(p.x / 4) + 20;
};

PV._mark = function(points, arrow) {
    var grid = PV._placed.grid;
    var reach = arrow ? 3 : 1;
    points.reduce(function(last, p) {
        var steps = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 3) || 1;
        for (var i = 1; i <= steps; i++) {
            var cell = PV._cell({ x: last.x + (p.x - last.x) * i / steps, y: last.y + (p.y - last.y) * i / steps });
            for (var dx = -reach; dx <= reach; dx++) {
                for (var dy = -reach; dy <= reach; dy++) {
                    grid.cells[cell + dy * grid.width + dx] |= Math.abs(dx) > 1 || Math.abs(dy) > 1 ? 1 : (arrow ? 3 : 5);
                }
            }
        }
        return p;
    });
};

/* True when an arrow already drawn runs through the point (level 2), a relation does (4), or a line runs beside it (1) */
PV._taken = function(p, level) {
    return (PV._placed.grid.cells[PV._cell(p)] & level) > 0;
};

/*
 * A way from box a to box b in straight runs that turn beside the corners of the boxes in between: the
 * shortest one that touches no box. Every corner offers three turning points, one farther than the other,
 * and a run beside an arrow already drawn costs more, so the arrows that share a passage between two
 * boxes lie side by side there. Returns nothing when the boxes leave no way through.
 */
PV._detour = function(a, b, others, open) {
    var ROOM = 6;
    var nodes = [];

    /* An arrow leaves a box and reaches it at three points of every side */
    [[a, 'from'], [b, 'to']].forEach(function(end) {
        var box = end[0];
        [0.2, 0.5, 0.8].forEach(function(share) {
            var x = box.left + box.width * share;
            var y = box.top + box.height * share;
            nodes.push(
                { x: x, y: box.top - 3, nx: 0, ny: -1, end: end[1] }, { x: x, y: box.top + box.height + 3, nx: 0, ny: 1, end: end[1] },
                { x: box.left - 3, y: y, nx: -1, ny: 0, end: end[1] }, { x: box.left + box.width + 3, y: y, nx: 1, ny: 0, end: end[1] }
            );
        });
    });
    var reach = {
        left: Math.min(a.left, b.left) - 90, top: Math.min(a.top, b.top) - 90,
        right: Math.max(a.left + a.width, b.left + b.width) + 90, bottom: Math.max(a.top + a.height, b.top + b.height) + 90
    };
    others.forEach(function(o) {
        if (o.left > reach.right || o.left + o.width < reach.left || o.top > reach.bottom || o.top + o.height < reach.top) return;
        [14, 27, 40].forEach(function(room) {
            [o.left - room, o.left + o.width + room].forEach(function(x) {
                [o.top - room, o.top + o.height + room].forEach(function(y) { nodes.push({ x: x, y: y }); });
            });
        });
    });
    nodes = nodes.filter(function(n) {
        return open(n) && !others.some(function(o) { return PV._inside(o, n, ROOM); }) && (n.end || !(PV._inside(a, n, 2) || PV._inside(b, n, 2)));
    });

    /* What the straight run from p to q costs: its length, more beside another arrow, and a little for the turn */
    function run(p, q) {
        var length = Math.hypot(q.x - p.x, q.y - p.y);
        if (!length || (p.end && p.end === q.end)) return Infinity;
        /* An arrow that leaves or meets a side almost along it would lie on the border */
        if (p.end && ((q.x - p.x) * p.nx + (q.y - p.y) * p.ny) / length < 0.35) return Infinity;
        if (q.end && ((p.x - q.x) * q.nx + (p.y - q.y) * q.ny) / length < 0.35) return Infinity;
        if (PV._crosses(a, p, q, 1) || PV._crosses(b, p, q, 1) || others.some(function(o) { return PV._crosses(o, p, q, ROOM); })) return Infinity;
        var cost = length + 16;
        for (var d = 6; d < length; d += 12) {
            if (PV._taken({ x: p.x + (q.x - p.x) * d / length, y: p.y + (q.y - p.y) * d / length }, 1)) cost += 14;
        }
        return cost;
    }

    /* The shortest way through the turning points; the straight distance left to b sends the search towards it */
    var left = nodes.map(function(n) { return Math.max(0, Math.hypot(n.x - b.cx, n.y - b.cy) - Math.hypot(b.width, b.height) / 2); });
    var cost = nodes.map(function(n) { return n.end === 'from' ? 0 : Infinity; });
    var prev = [];
    var done = [];
    var found = Infinity;
    var at;
    for (;;) {
        at = -1;
        for (var i = 0; i < nodes.length; i++) {
            if (!done[i] && cost[i] < Infinity && (at < 0 || cost[i] + left[i] < cost[at] + left[at])) at = i;
        }
        if (at < 0) return null;
        if (nodes[at].end === 'to') break;
        done[at] = true;
        for (var j = 0; j < nodes.length; j++) {
            /* No run is rated when even a straight one would not beat what is known already */
            var least = cost[at] + Math.hypot(nodes[j].x - nodes[at].x, nodes[j].y - nodes[at].y);
            if (done[j] || nodes[j].end === 'from' || least >= cost[j] || least + left[j] >= found) continue;
            var through = cost[at] + run(nodes[at], nodes[j]);
            if (through < cost[j]) {
                cost[j] = through;
                prev[j] = at;
                if (nodes[j].end === 'to') found = Math.min(found, through);
            }
        }
    }
    var path = [];
    for (var k = at; k !== undefined; k = prev[k]) path.unshift(nodes[k]);
    return PV._smooth(path);
};

/* The curve of a detour: straight runs with the turns rounded off, and the points it passes, one every few pixels */
PV._smooth = function(path) {
    var curve = { from: path[0], to: path[path.length - 1], trail: [], points: [], hidden: 0 };
    var d = ['M', path[0].x, path[0].y];
    var pen = path[0];

    function lineTo(p) {
        var length = Math.hypot(p.x - pen.x, p.y - pen.y);
        for (var s = 4; s < length; s += 4) curve.trail.push({ x: pen.x + (p.x - pen.x) * s / length, y: pen.y + (p.y - pen.y) * s / length });
        curve.trail.push(p);
        d.push('L', p.x, p.y);
        pen = p;
    }

    for (var i = 1; i < path.length - 1; i++) {
        var corner = path[i];
        var before = Math.hypot(corner.x - path[i - 1].x, corner.y - path[i - 1].y);
        var after = Math.hypot(path[i + 1].x - corner.x, path[i + 1].y - corner.y);
        var radius = Math.min(26, before / 2, after / 2);
        var enter = { x: corner.x + (path[i - 1].x - corner.x) * radius / before, y: corner.y + (path[i - 1].y - corner.y) * radius / before };
        var leave = { x: corner.x + (path[i + 1].x - corner.x) * radius / after, y: corner.y + (path[i + 1].y - corner.y) * radius / after };
        lineTo(enter);
        for (var t = 0.25; t <= 1; t += 0.25) {
            curve.trail.push({
                x: (1 - t) * (1 - t) * enter.x + 2 * (1 - t) * t * corner.x + t * t * leave.x,
                y: (1 - t) * (1 - t) * enter.y + 2 * (1 - t) * t * corner.y + t * t * leave.y
            });
        }
        d.push('Q', corner.x, corner.y, leave.x, leave.y);
        pen = leave;
    }
    lineTo(curve.to);
    for (var share = 0.06; share < 0.95; share += 0.08) curve.points.push(PV._curvePoint(curve, share));
    curve.d = d.join(' ');
    return curve;
};

PV._drawBadge = function(p, stepNum, kind) {
    var top = document.getElementById('pv-svg-top');
    PV._svg('circle', { cx: p.x, cy: p.y, r: 10, 'class': 'flow-step-bg flow-step-bg-' + kind }, top);
    PV._svg('text', { x: p.x, y: p.y, 'class': 'flow-step-num flow-step-num-' + kind }, top).textContent = stepNum;
    PV._placed.badges.push(p);
};

PV._freeForBadge = function(p, boxes) {
    return !PV._placed.badges.some(function(q) { return Math.hypot(p.x - q.x, p.y - q.y) < 22; }) &&
        !PV._placed.marks.some(function(q) { return Math.hypot(p.x - q.x, p.y - q.y) < 18; }) &&
        !boxes.some(function(box) { return PV._inside(box, p, 7); });
};

/* Draws one step of the flow: an arrow from where the control came from, or a number beside the element. */
PV._drawStep = function(index) {
    var step = PV.scene.steps[index];
    var el = document.getElementById(step.elementId);
    if (!el) return;
    var kind = PV._arrowKind(step.logType);
    var sourceId = step.noArrowFromPrev || (index === 0 && !step.arrowFromId) ? null : (step.arrowFromId || PV.scene.steps[index - 1].elementId);
    var source = sourceId && sourceId !== step.elementId ? document.getElementById(sourceId) : null;
    var boxes = [];
    var others = [];
    PV._each('#pv-canvas .pv-class-box, #pv-canvas .pv-object, #pv-canvas .pv-group-label', function(node) {
        var box = PV._box(node);
        boxes.push(box);
        if (node !== el && node !== source) others.push(box);
    });
    var target = PV._box(el);

    if (source) {
        var curve = PV._route(PV._box(source), target, others, PV._placed.curves);
        PV._placed.curves.push(curve);
        PV._mark([curve.from].concat(curve.trail, [curve.to]), true);
        PV._svg('path', {
            d: curve.d || ['M', curve.from.x, curve.from.y, 'Q', curve.ctrl.x, curve.ctrl.y, curve.to.x, curve.to.y].join(' '),
            'class': 'flow-arrow flow-arrow-' + kind, 'marker-end': 'url(#pv-arrow-' + kind + ')'
        }, document.getElementById('pv-svg-layer'));
        var spots = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18].map(function(t) { return PV._curvePoint(curve, t); });
        PV._drawBadge(spots.filter(function(p) { return PV._freeForBadge(p, boxes); })[0] ||
            spots.filter(function(p) { return PV._freeForBadge(p, []); })[0] || spots[0], index + 1, kind);
        return;
    }

    var right = target.left + target.width;
    var bottom = target.top + target.height;
    var around = [
        { x: target.left - 13, y: target.cy }, { x: right + 13, y: target.cy },
        { x: target.left - 13, y: target.cy - 25 }, { x: right + 13, y: target.cy - 25 },
        { x: target.left - 13, y: target.cy + 25 }, { x: right + 13, y: target.cy + 25 },
        { x: target.left + target.width * 0.2, y: bottom + 13 }, { x: target.left + target.width * 0.8, y: bottom + 13 },
        { x: target.left + target.width * 0.1, y: target.top - 13 }, { x: target.left + target.width * 0.9, y: target.top - 13 }
    ];
    PV._drawBadge(around.filter(function(p) { return PV._freeForBadge(p, boxes); })[0] || around[0], index + 1, kind);
};

/* Redraws all lines for the current position in the flow. */
PV._paint = function() {
    var svg = document.getElementById('pv-svg-layer');
    var top = document.getElementById('pv-svg-top');
    if (!svg || !top) return;
    svg.textContent = '';
    top.textContent = '';
    PV._placed = { curves: [], badges: [], marks: [], labels: [], grid: PV._grid() };
    PV._addMarkers(svg);
    PV.scene.relations.forEach(function(relation) { PV._drawRelation(relation, svg, top); });
    for (var i = 0; i < PV.scene.index; i++) PV._drawStep(i);
    PV._placePlate();
};

/*
 * Puts the plate of the current step beside its box: above it or below it, and as far sideways as its
 * pointer still stands over the box. Of these places it takes the one that covers least. A step number,
 * a neighbouring box and the name of a relation weigh most, then the legend, the end of a line and the
 * lines themselves. On a narrow screen, where a part of the diagram is shown, a place that cannot be on
 * the screen together with the box weighs as much as they do. A plate with no good place for one line is
 * tried again folded in two. It runs whenever the lines are drawn, so a step, a step back and a resize
 * place the plate alike.
 */
PV._placePlate = function() {
    var plate = document.querySelector('.pv-step-indicator');
    var el = document.querySelector('#pv-canvas .pv-active');
    PV._placed.plate = null;
    if (!plate || !el) return;
    var area = document.getElementById('viz-area');
    var canvas = PV._box(document.getElementById('pv-canvas'));
    var box = PV._box(el);
    /* The highlighted box is drawn larger than the layout says */
    var grown = (parseFloat(getComputedStyle(el).getPropertyValue('--pv-active-scale')) || 1) - 1;
    var view = area.clientWidth;
    /* The plate stays on the diagram: past its right edge it would widen the area that scrolls */
    var edge = Math.max(view, canvas.left + canvas.width);
    var floor = area.clientHeight - 4;
    var legend = PV._box(document.querySelector('#pv-canvas .pv-flow-legend'));
    var solid = PV._placed.labels.slice();
    PV._each('#pv-canvas .pv-class-box, #pv-canvas .pv-object.pv-spawned, #pv-canvas .pv-group-label', function(node) {
        if (node !== el) solid.push(PV._box(node));
    });
    var best = null;

    function search(folded) {
        plate.classList.toggle('is-folded', folded);
        var width = plate.offsetWidth;
        var height = plate.offsetHeight;
        /* The pointer needs a dozen pixels of the plate on either side and stays clear of the round corner of the box */
        var from = Math.ceil(Math.max(6, box.left + 20 - width));
        var to = Math.max(from, Math.floor(Math.min(edge - 6 - width, box.left + box.width - 20)));
        var centre = Math.max(from, Math.min(to, box.cx - width / 2));
        /* What should stand over the box: half of the plate, or half of a box narrower than it */
        var grip = Math.min(width, box.width) / 2;

        function covered(b, x, y, room) {
            var w = Math.min(x + width, b.left + b.width + room) - Math.max(x, b.left - room);
            var h = Math.min(y + height, b.top + b.height + room) - Math.max(y, b.top - room);
            return w > 0 && h > 0 ? w * h : 0;
        }

        function weigh(x, y, below) {
            var rect = { left: x, top: y, width: width, height: height };
            var cost = (folded ? 12 : 0) + (below ? 4 : 0) + Math.abs(x - centre) * 0.03;
            /* A plate that hangs off its box by more than that reads as the plate of the box beside it */
            cost += Math.min(12, Math.max(0, grip - (Math.min(x + width, box.left + box.width) - Math.max(x, box.left))) * 0.25);
            /* The area scrolls to the box and its plate, see PV._follow: past a dozen pixels the two no longer fit and one is cut */
            var over = Math.max(x + width, box.left + box.width) - Math.min(x, box.left) + 12 - view;
            if (over > 0) cost += over > 12 ? over * 5 - 48 : over;
            if (y < 4 || y + height > floor) cost += 1000;
            PV._placed.badges.forEach(function(p) {
                if (Math.hypot(p.x - Math.max(x, Math.min(p.x, x + width)), p.y - Math.max(y, Math.min(p.y, y + height))) < 13) cost += 100;
            });
            solid.forEach(function(b) {
                var hidden = covered(b, x, y, 3);
                if (hidden) cost += 60 + hidden * 0.05;
            });
            if (covered(legend, x, y, 3)) cost += 40;
            PV._placed.curves.forEach(function(curve) {
                if (PV._inside(rect, curve.to, 9)) cost += 8;
            });
            PV._placed.marks.forEach(function(p) {
                if (PV._inside(rect, p, 5)) cost += 6;
            });
            for (var py = y; py <= y + height; py += 4) {
                for (var px = x; px <= x + width; px += 4) {
                    if (PV._taken({ x: px, y: py }, 2)) cost += 0.2;
                    else if (PV._taken({ x: px, y: py }, 4)) cost += 0.1;
                }
            }
            if (!best || cost < best.cost) best = { x: x, y: y, below: below, folded: folded, width: width, cost: cost, cut: over > 12 };
        }

        [box.top - box.height * grown / 2 - 10 - height, box.top + box.height * (1 + grown / 2) + 10].forEach(function(y, below) {
            for (var aside = 0; centre - aside >= from || centre + aside <= to; aside += 4) {
                if (centre + aside <= to) weigh(centre + aside, y, below === 1);
                if (aside && centre - aside >= from) weigh(centre - aside, y, below === 1);
            }
            weigh(from, y, below === 1);
            weigh(to, y, below === 1);
        });
    }

    search(false);
    if (best.cost >= 50 || best.cut) search(true);

    var left = Math.round(best.x);
    /* Written whole: the classes then stand in one order however often the plate has been placed */
    plate.className = 'pv-step-indicator' + (best.folded ? ' is-folded' : '') + (best.below ? ' is-below' : '');
    plate.style.left = left + 'px';
    plate.style.top = Math.round(best.y) + 'px';
    plate.style.setProperty('--pv-pointer', Math.round(Math.max(left + 12, Math.min(left + best.width - 12, box.cx)) - left) + 'px');
    PV._placed.plate = { left: left, width: best.width };
};

/* Lines are measured once, so any change of the layout has to draw them again. */
PV._observe = function() {
    if (!window.ResizeObserver) return;
    if (!PV._resizeObserver) {
        PV._resizeObserver = new ResizeObserver(function() { PV._paint(); });
    }
    PV._resizeObserver.disconnect();
    PV._resizeObserver.observe(document.getElementById('viz-area'));
    PV._each('#pv-canvas .pv-class-box, #pv-canvas .pv-object', function(el) { PV._resizeObserver.observe(el); });
};

/* ===== Playing the Flow ===== */
PV._clearHighlight = function() {
    PV._each('.pv-step-indicator', function(el) { el.remove(); });
    PV._each('.pv-active', function(el) {
        el.classList.remove('pv-active');
        el.classList.add('pv-visited');
    });
};

/* Objects that appear, leave or change their value at this step. */
PV._applyEffects = function(step) {
    PV._list(step.spawnId).concat(PV._list(step.showId)).forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.classList.add('pv-spawned');
    });
    PV._list(step.hideId).forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.classList.remove('pv-spawned');
    });
    Object.keys(step.values || {}).forEach(function(id) {
        var el = document.getElementById(id);
        if (!el) return;
        el.textContent = step.values[id];
        el.classList.toggle('is-changed', step.values[id] !== el.getAttribute('data-initial'));
    });
};

PV._highlight = function(index) {
    PV._clearHighlight();
    if (index < 1) return;
    var step = PV.scene.steps[index - 1];
    var el = document.getElementById(step.elementId);
    if (!el) return;
    el.classList.remove('pv-visited');
    el.classList.add('pv-active');
    var type = step.logType || 'FLOW';
    var text = index + '. ' + I18N.t('ui.log.type.' + type, null, type) + ': ' + step.label;
    /* Two halves, cut at the space nearest the middle: a plate with no room for one line is folded there */
    var cut = text.split('').reduce(function(found, ch, i) {
        return ch === ' ' && Math.abs(i - text.length / 2) < Math.abs(found - text.length / 2) ? i : found;
    }, text.length);
    var indicator = document.createElement('div');
    indicator.className = 'pv-step-indicator';
    [text.slice(0, cut + 1), text.slice(cut + 1)].forEach(function(half) {
        indicator.appendChild(document.createElement('span')).textContent = half;
    });
    /* The plate lies on the diagram, not in the box: PV._placePlate finds its place once the lines of the step are drawn */
    document.getElementById('viz-area').appendChild(indicator);
};

/*
 * On a narrow screen the diagram is wider than its area: the area scrolls to the box of the step, and from
 * there by as much as it takes to show the plate of the step as well. Two that are too wide to be shown
 * together share what is missing, and the plate is the one shown whole, from its beginning.
 */
PV._follow = function() {
    var area = document.getElementById('viz-area');
    var el = document.querySelector('#pv-canvas .pv-active');
    if (!el || area.scrollWidth <= area.clientWidth) return;
    var view = area.clientWidth;
    var box = PV._box(el);
    var left = box.cx - view / 2;
    var plate = PV._placed.plate;
    if (plate) {
        var least = Math.max(plate.left + plate.width, box.left + box.width) + 6 - view;
        var most = Math.min(plate.left, box.left) - 6;
        left = least > most ? (least + most) / 2 : Math.max(least, Math.min(most, left));
        left = Math.min(Math.max(left, plate.left + plate.width - view), plate.left);
    }
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    area.scrollTo({ left: left, behavior: calm ? 'auto' : 'smooth' });
};

PV._applyStep = function() {
    var step = PV.scene.steps[PV.scene.index];
    /* Where the lines of this step begin: stepping back cuts the log there */
    PV.scene.logMarks[PV.scene.index] = PV._logLength();
    var n = ++PV.scene.index;
    var text = I18N.t(step.descriptionKey, null, step.description || '');
    PV.log(step.logType || 'FLOW', I18N.t('ui.log.step', { n: n }, 'Step ' + n) + ': ' + step.label + (text ? ' \u2014 ' + text : ''));
    PV._applyEffects(step);
    PV._highlight(n);
    if (step.spawnId || step.showId || step.hideId) {
        PV._paint();
    } else {
        PV._drawStep(n - 1);
        PV._placePlate();
    }
    PV._follow();
    PV._syncStats();
};

/* Puts the diagram into the state it has after the first `index` steps, whatever it shows now. */
PV._rewindTo = function(index) {
    PV._each('.pv-step-indicator', function(el) { el.remove(); });
    PV._each('.pv-active, .pv-visited', function(el) { el.classList.remove('pv-active', 'pv-visited'); });
    PV._each('.pv-object', function(el) { el.classList.toggle('pv-spawned', el.hasAttribute('data-visible')); });
    PV._each('.pv-live', function(el) {
        el.textContent = el.getAttribute('data-initial');
        el.classList.remove('is-changed');
    });
    PV.scene.index = index;
    PV.scene.steps.slice(0, index).forEach(function(step) {
        PV._applyEffects(step);
        var el = document.getElementById(step.elementId);
        if (el) el.classList.add('pv-visited');
    });
    PV._highlight(index);
    PV._paint();
    PV._follow();
    PV._syncStats();
};

PV._startScene = function(steps, options) {
    PV.stopFlow();
    PV.clearLog();
    PV.scene.steps = steps;
    PV.scene.options = options || {};
    PV.scene.logMarks = [];
    PV._rewindTo(0);
    PV.log('REQUEST', 'R' + PV.nextRequestId() + ': ' + (PV.scene.options.requestLabel || ''));
};

PV.animateFlow = async function(steps, options) {
    PV._startScene(steps, options);
    var token = PV.state._runToken;
    var startTime = performance.now();
    PV.state.running = true;
    PV.updateControls();

    while (PV.scene.index < steps.length) {
        PV._applyStep();
        await PV.sleep(PV.state.stepDelay);
        if (token !== PV.state._runToken) return;
    }

    var elapsed = Math.round(performance.now() - startTime);
    PV._clearHighlight();
    PV.state.running = false;
    PV.log('RESPONSE', 'R' + PV.state.requestId + ': ' + I18N.t('ui.log.flow_completed', { time: elapsed, steps: steps.length }, 'Flow completed in ' + elapsed + 'ms (' + steps.length + ' steps)'));
    PV.updateControls();
};

/* Clears the flow and leaves the diagram as init() drew it. */
PV.resetScene = function() {
    PV.stopFlow();
    PV.state.requestId = 0;
    PV.scene.steps = [];
    PV._rewindTo(0);
};

/* ===== Step Mode ===== */
PV.startStepMode = function(steps, options) {
    PV._startScene(steps, options);
    PV.stepMode.active = true;
    PV.log('FLOW', I18N.t('ui.log.step_mode_start', null, 'Step mode started'));
    PV.updateControls();
};

/* Goes on by hand from the step where the animation was paused. */
PV.switchToStepMode = function() {
    if (!PV.state.running || !PV.state.paused) return;
    var step = PV.scene.index;
    PV.stopFlow();
    PV.stepMode.active = true;
    PV.log('FLOW', I18N.t('ui.log.step_mode', { step: step }, 'Switched to step mode at step ' + step));
    PV.updateControls();
};

PV.stepForward = function() {
    if (!PV.stepMode.active || PV.scene.index >= PV.scene.steps.length) return;
    PV._applyStep();
    var total = PV.scene.steps.length;
    if (PV.scene.index === total) {
        PV.log('RESPONSE', 'R' + PV.state.requestId + ': ' + I18N.t('ui.log.flow_completed_steps', { steps: total }, 'Flow completed (' + total + ' steps)'));
    }
    PV.updateControls();
};

PV.stepBack = function() {
    if (!PV.stepMode.active || PV.scene.index === 0) return;
    /* The log goes back with the diagram: the lines of the undone step, and whatever followed them, leave it */
    PV._truncateLog(PV.scene.logMarks[PV.scene.index - 1]);
    PV._rewindTo(PV.scene.index - 1);
    PV.updateControls();
};

PV.exitStepMode = function() {
    PV.resetScene();
};

/* ===== Buttons ===== */
PV.updateControls = function() {
    var pause = document.getElementById('btn-pause');
    var step = document.getElementById('btn-step-mode');
    var back = document.getElementById('btn-step-back');
    var fwd = document.getElementById('btn-step-fwd');
    if (!pause || !step || !back || !fwd) return;

    function face(btn, icon, key, fallback) {
        btn.querySelector('.ctrl-icon').textContent = icon;
        btn.querySelector('.ctrl-text').textContent = I18N.t(key, null, fallback);
    }

    pause.disabled = !PV.state.running;
    if (PV.state.paused) face(pause, '\u25B6', 'ui.btn.resume', 'Resume');
    else face(pause, '\u23F8', 'ui.btn.pause', 'Pause');

    var active = PV.stepMode.active;
    step.classList.toggle('active', active);
    step.setAttribute('aria-pressed', active);
    if (active) face(step, '\u23F9', 'ui.btn.exit_steps', 'Exit Steps');
    else face(step, '\u23ED', 'ui.btn.step_mode', 'Step Mode');
    back.style.display = fwd.style.display = active ? '' : 'none';
    [back, fwd].forEach(function(btn) { btn.setAttribute('aria-label', btn.title); });
    back.disabled = PV.scene.index === 0;
    fwd.disabled = PV.scene.index >= PV.scene.steps.length;
};

/* ===== Trade-offs Rendering ===== */
PV.showTradeoffs = function(tradeoffs, i18nPrefix) {
    var container = document.getElementById('tradeoffs-panel');
    var body = document.getElementById('tradeoffs-body');
    var toggle = document.getElementById('tradeoffs-toggle');
    if (!container || !body || !toggle) return;

    if (!tradeoffs) {
        container.style.display = 'none';
        body.classList.remove('expanded');
        toggle.setAttribute('aria-expanded', 'false');
        return;
    }

    var pros = i18nPrefix ? I18N.ta(i18nPrefix + '.tradeoffs.pros', tradeoffs.pros || []) : (tradeoffs.pros || []);
    var cons = i18nPrefix ? I18N.ta(i18nPrefix + '.tradeoffs.cons', tradeoffs.cons || []) : (tradeoffs.cons || []);
    var whenToUse = i18nPrefix ? I18N.t(i18nPrefix + '.tradeoffs.whenToUse', null, tradeoffs.whenToUse || '') : (tradeoffs.whenToUse || '');

    var html = '<div class="tradeoffs-grid">';
    html += '<div class="tradeoffs-col"><div class="tradeoffs-col-title pros">&#x2705; ' + I18N.t('ui.tradeoffs.pros', null, 'Pros') + '</div>';
    pros.forEach(function(p) {
        html += '<div class="tradeoffs-item pro">' + PV.esc(p) + '</div>';
    });
    html += '</div>';
    html += '<div class="tradeoffs-col"><div class="tradeoffs-col-title cons">&#x274C; ' + I18N.t('ui.tradeoffs.cons', null, 'Cons') + '</div>';
    cons.forEach(function(c) {
        html += '<div class="tradeoffs-item con">' + PV.esc(c) + '</div>';
    });
    html += '</div></div>';

    if (whenToUse) {
        html += '<div class="tradeoffs-when">' +
            '<div class="tradeoffs-when-title">' + I18N.t('ui.tradeoffs.when', null, 'When to Use') + '</div>' +
            PV.esc(whenToUse) + '</div>';
    }

    body.innerHTML = html;
    body.classList.remove('expanded');
    toggle.setAttribute('aria-expanded', 'false');
    container.style.display = 'block';
};

/* ===== Pattern Participants ===== */
PV.showParticipants = function(participants, i18nKey) {
    var body = document.getElementById('dep-rules-body');
    if (!body) return;

    var translated = i18nKey ? I18N.to(i18nKey, participants) : participants;
    var html = '';
    translated.forEach(function(p) {
        html += '<div class="dep-rule allowed">' +
            '<span class="dep-rule-icon">&#x1F539;</span>' +
            '<span><strong>' + PV.esc(p.name) + '</strong> — ' + PV.esc(p.role) + '</span>' +
            '</div>';
    });

    body.innerHTML = html;
};

/* ===== Code Examples ===== */
PV._currentCodeLang = 'php';
PV._currentCodeExamples = null;

PV.showCodeExamples = function(codeExamples) {
    var container = document.getElementById('code-examples-panel');
    var body = document.getElementById('code-examples-body');
    var toggle = document.getElementById('code-examples-toggle');
    if (!container || !body || !toggle) return;

    if (!codeExamples) {
        container.style.display = 'none';
        body.classList.remove('expanded');
        toggle.setAttribute('aria-expanded', 'false');
        PV._currentCodeExamples = null;
        return;
    }

    PV._currentCodeExamples = codeExamples;

    var langs = [
        { id: 'php', label: 'PHP' },
        { id: 'go', label: 'Go' },
        { id: 'python', label: 'Python' },
        { id: 'rust', label: 'Rust' }
    ];

    var tabsEl = document.getElementById('code-lang-tabs');
    tabsEl.innerHTML = langs.map(function(lang) {
        var cls = 'code-lang-tab' + (lang.id === PV._currentCodeLang ? ' active' : '');
        return '<button class="' + cls + '" data-lang="' + lang.id + '" role="tab">' + lang.label + '</button>';
    }).join('');

    tabsEl.querySelectorAll('.code-lang-tab').forEach(function(btn) {
        btn.onclick = function() {
            PV._currentCodeLang = btn.dataset.lang;
            tabsEl.querySelectorAll('.code-lang-tab').forEach(function(b) {
                b.classList.toggle('active', b.dataset.lang === PV._currentCodeLang);
            });
            PV._renderCodeBlock();
        };
    });

    body.classList.remove('expanded');
    toggle.setAttribute('aria-expanded', 'false');
    container.style.display = 'block';
    PV._renderCodeBlock();
};

PV._renderCodeBlock = function() {
    var codeEl = document.getElementById('code-content');
    var preEl = document.getElementById('code-pre');
    if (!codeEl || !preEl || !PV._currentCodeExamples) return;

    var code = PV._currentCodeExamples[PV._currentCodeLang] || '';
    codeEl.textContent = code;

    var prismLangs = { php: 'php', go: 'go', python: 'python', rust: 'rust' };
    var langClass = 'language-' + (prismLangs[PV._currentCodeLang] || 'plaintext');
    codeEl.className = langClass;
    preEl.className = 'code-pre ' + langClass;

    if (window.Prism) {
        try { Prism.highlightElement(codeEl); } catch (e) { /* Prism grammar not loaded */ }
    }
};

PV.copyCode = function() {
    var codeEl = document.getElementById('code-content');
    if (codeEl) PV._copy(codeEl.textContent, 'code-copy-btn');
};
