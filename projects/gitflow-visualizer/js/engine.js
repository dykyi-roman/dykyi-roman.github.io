/* ===== GitFlow Visualizer Engine ===== */

var GFV = window.GFV || {};
window.GFV = GFV;

/* ===== State ===== */
GFV.state = {
    flow: 'classic',
    mode: null,
    running: false,
    paused: false,
    stepDelay: 600,
    stepIndex: 0,

    branches: 0,
    commits: 0,
    merges: 0,
    prs: 0,

    _runId: 0,
    _pauseResolve: null,
    _flowSteps: null,
    _flowOptions: null
};

/* ===== Text Helpers ===== */

/* Random ticket id; never the same twice in a row, so one scenario can use two. */
GFV.jira = function() {
    var id;
    do { id = 'JIRA-' + (Math.floor(Math.random() * 900) + 100); } while (id === GFV._lastJira);
    GFV._lastJira = id;
    return id;
};

/* Replace {name} placeholders with values from params. */
GFV.fill = function(text, params) {
    return String(text).replace(/\{(\w+)\}/g, function(match, name) {
        return params && params[name] !== undefined ? params[name] : match;
    });
};

/* Translate a key; params are applied to the English fallback as well. */
GFV._t = function(key, params, fallback) {
    var text = window.I18N ? I18N.t(key, null, fallback) : fallback;
    return GFV.fill(text === undefined ? '' : text, params);
};

GFV.stepText = function(step) {
    return GFV._t(step.descriptionKey, step.params, step.description);
};

/* ===== Event Log ===== */
GFV.log = function(type, text) {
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
    var typeKey = (type || '').toUpperCase();
    typeSpan.textContent = GFV._t('ui.log.type.' + typeKey, null, typeKey);

    var textSpan = document.createElement('span');
    textSpan.className = 'log-text';
    textSpan.textContent = text;

    entry.appendChild(timeSpan);
    entry.appendChild(typeSpan);
    entry.appendChild(textSpan);
    logEl.appendChild(entry);
    logEl.scrollTop = logEl.scrollHeight;
};

GFV.clearLog = function() {
    var logEl = document.getElementById('event-log');
    if (logEl) logEl.innerHTML = '';
};

GFV.copyLog = function() {
    var logEl = document.getElementById('event-log');
    if (!logEl) return;
    var entries = logEl.querySelectorAll('.log-entry');
    var lines = Array.from(entries).map(function(e) {
        var time = e.querySelector('.log-time');
        var type = e.querySelector('.log-type');
        var text = e.querySelector('.log-text');
        return (time ? time.textContent : '') + ' ' + (type ? type.textContent : '') + ' ' + (text ? text.textContent : '');
    });
    navigator.clipboard.writeText(lines.join('\n')).then(function() {
        var btn = document.getElementById('btn-copy-log');
        if (!btn) return;
        btn.textContent = GFV._t('ui.btn.copied', null, 'Copied!');
        setTimeout(function() { btn.textContent = GFV._t('ui.btn.copy', null, 'Copy'); }, 1500);
    });
};

/* ===== Stats ===== */
GFV.updateStats = function() {
    ['branches', 'commits', 'merges', 'prs'].forEach(function(name) {
        var el = document.getElementById('stat-' + name);
        if (el) el.textContent = GFV.state[name];
    });
};

GFV.resetStats = function() {
    var s = GFV.state;
    s.branches = s.commits = s.merges = s.prs = 0;
    GFV.updateStats();
};

GFV._count = function(name) {
    if (GFV.graph.measuring) return;
    GFV.state[name]++;
    GFV.updateStats();
};

/* ===== Graph State (lane positions and heads) ===== */
GFV.graph = {
    svg: null,
    layers: null,
    branches: {},
    tags: {},
    commitX: 0,
    svgWidth: 900,
    svgHeight: 500,
    labelWidth: 150,
    laneTop: 60,
    laneBottom: 60,
    branchSpacing: 100,
    commitSpacing: 70,
    curveRun: 50,       /* the shortest way a curve takes from a lane to the next one */
    commitRadius: 8,
    labelRise: 16,      /* a commit label is centred this high over its lane */
    instant: false,     /* draw without the fade-in animation */
    measuring: false    /* dry run on a detached SVG: no stats, no animation */
};

/* ===== SVG Helpers ===== */
GFV._svgNS = 'http://www.w3.org/2000/svg';

GFV._createSVG = function(tag, attrs, parent, text) {
    var el = document.createElementNS(GFV._svgNS, tag);
    Object.keys(attrs || {}).forEach(function(k) { el.setAttribute(k, attrs[k]); });
    if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
};

/* One animated group per operation part. Edges lie under nodes, so a curve never covers a label. */
GFV._group = function(layer) {
    var g = GFV.graph;
    return GFV._createSVG('g', g.instant || g.measuring ? {} : { class: 'gfv-fade-in' }, g.layers[layer]);
};

GFV._textWidth = function(text) {
    return String(text).length * 6.8;
};

GFV._badgeWidth = function(text) {
    return String(text).length * 7 + 16;
};

/* Rounded badge centred on (x, y); returns its width. */
GFV._badge = function(parent, x, y, text, attrs, textClass) {
    var width = GFV._badgeWidth(text);
    GFV._createSVG('rect', Object.assign({ x: x - width / 2, y: y - 10, width: width, height: 20, rx: 7, ry: 7 }, attrs), parent);
    GFV._createSVG('text', { x: x, y: y, class: textClass || 'gfv-badge' }, parent, text);
    return width;
};

/* S-curve between two lanes. */
GFV._curve = function(x1, y1, x2, y2) {
    var mid = (x1 + x2) / 2;
    return 'M ' + x1 + ' ' + y1 + ' C ' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2;
};

/* X of the point where _curve(x1, y1, x2, y2) has covered the given share of its height. */
GFV._curveX = function(x1, x2, share) {
    var lo = 0, hi = 1, t = 0.5;
    for (var i = 0; i < 20; i++) {
        t = (lo + hi) / 2;
        if (3 * t * t - 2 * t * t * t < share) lo = t; else hi = t;
    }
    var mid = (x1 + x2) / 2, u = 1 - t;
    return u * u * u * x1 + 3 * u * t * mid + t * t * t * x2;
};

/* The shortest way a curve takes from one lane to another. A curve that goes up ends at a node with the number
 * of its step under it; across several lanes it would come in too steep to pass the number, so its way grows
 * with the distance. */
GFV._run = function(from, to) {
    var g = GFV.graph;
    var lanes = (from.y - to.y) / g.branchSpacing;
    return lanes > 1 ? Math.round(g.curveRun * Math.sqrt(lanes)) : g.curveRun;
};

/* Where a curve to the lane `to` leaves `from`: the head commit, or a point further along the lane.
 * A curve that goes up would run through whatever stands over the lane there (the label of the head, a tag,
 * a deployment, an open pull request), so it starts where they end. A curve that goes down passes the step number
 * under the head (18 under the lane): the further it has to fall, the steeper it is and the later it starts. */
GFV._exitX = function(from, to) {
    var g = GFV.graph;
    if (to.y < from.y) return Math.max(from.headX, from.labelRight);
    return from.headX + GFV._curveX(0, g.curveRun, 18 / g.branchSpacing) - GFV._curveX(0, g.curveRun, 18 / (to.y - from.y));
};

/* What _curve(x1, y1, x2, y2) leaves free over the node it ends at. A curve from a lane above comes down
 * across the left half of a centred label: the label may begin where the curve has passed its height. */
GFV._freeOver = function(x1, y1, x2, y2) {
    var bottom = GFV.graph.labelRise - 8;
    return y1 < y2 ? { left: GFV._curveX(x1, x2, 1 - bottom / (y2 - y1)) + 6 } : null;
};

/* ===== Lanes ===== */
GFV._lane = function(name) {
    var lane = GFV.graph.branches[name];
    if (!lane) throw new Error('GFV: unknown branch "' + name + '"');
    return lane;
};

/* The lanes that lie between two others. */
GFV._lanesBetween = function(from, to) {
    var lanes = GFV.graph.branches;
    return Object.keys(lanes).map(function(name) { return lanes[name]; }).filter(function(lane) {
        return (lane.y - from.y) * (lane.y - to.y) < 0;
    });
};

/* The right edge of what stands on a lane: the labels over it and the step number under its head. */
GFV._laneRight = function(lane) {
    return Math.max(lane.labelRight, lane.headX + 12);
};

/* Take the next free column, moving right until the label clears the previous one on this lane.
 * A label that is not centred reaches `reach` to the left of the column. */
GFV._nextX = function(lane, label, reach) {
    var g = GFV.graph;
    var half = label ? GFV._textWidth(label) / 2 : g.commitRadius;
    var x = Math.max(g.commitX, lane.labelRight + (reach || half) + 8);
    lane.labelRight = x + half;
    g.commitX = x + g.commitSpacing;
    return x;
};

/* A lane starts to exist: from here on it is a solid line instead of a faint guide. */
GFV._startLane = function(lane, x) {
    var g = GFV.graph;
    lane.headX = x;
    lane.line = GFV._createSVG('line', {
        x1: x, y1: lane.y, x2: g.svgWidth - 20, y2: lane.y,
        stroke: lane.color, class: 'gfv-branch-line'
    }, g.layers.lanes);
};

/* The label is centred over the node. A curve that comes down on the node takes a part of that place
 * and leaves `free` one side of it: { left: x } — the label begins at x at the earliest,
 * { right: x } — it ends there. A tag put on the node later keeps to the same side. */
GFV._drawNode = function(lane, x, label, attrs, free) {
    var g = GFV.graph;
    var group = GFV._group('nodes');
    GFV._createSVG('circle', Object.assign({
        cx: x, cy: lane.y, r: g.commitRadius, fill: lane.color, class: 'gfv-commit'
    }, attrs), group);
    if (label) {
        var width = GFV._textWidth(label);
        var place = { x: x, 'text-anchor': 'middle' };
        if (free && free.right !== undefined) {
            place = { x: free.right, 'text-anchor': 'end' };
            lane.labelRight = x + g.commitRadius;
        } else if (free && free.left > x - width / 2) {
            place = { x: free.left, 'text-anchor': 'start' };
            lane.labelRight = Math.max(lane.labelRight, free.left + width);
        }
        GFV._createSVG('text', Object.assign({ y: lane.y - g.labelRise, class: 'gfv-commit-label' }, place), group, label);
    }
    lane.headX = x;
    lane.free = free;
    lane.commits.push({ x: x, label: label, el: group });
    return { x: x, y: lane.y + 18 };
};

/* ===== Init Graph ===== */
/* options: { existing: [lanes that have history before step 1], width, svg } */
GFV.initGraph = function(branchNames, options) {
    var g = GFV.graph;
    var opts = options || {};
    var svg = opts.svg || document.getElementById('gfv-canvas');
    var existing = opts.existing || branchNames;
    var longest = Math.max.apply(null, branchNames.map(function(n) { return n.length; }));

    GFV._hideTooltip();
    svg.textContent = '';

    g.svg = svg;
    g.branches = {};
    g.tags = {};
    g.labelWidth = Math.max(150, Math.round(longest * 8.4 + 20));
    g.svgWidth = opts.width || 900;
    g.svgHeight = g.laneTop + (branchNames.length - 1) * g.branchSpacing + g.laneBottom;
    g.commitX = g.labelWidth + 70;

    svg.setAttribute('viewBox', '0 0 ' + g.svgWidth + ' ' + g.svgHeight);
    svg.style.minWidth = Math.max(900, Math.round(g.svgWidth * 0.82)) + 'px';

    g.layers = {};
    ['lanes', 'edges', 'nodes'].forEach(function(name) { g.layers[name] = GFV._createSVG('g', {}, svg); });

    branchNames.forEach(function(name, i) {
        var lane = {
            y: g.laneTop + i * g.branchSpacing,
            color: GFV.getBranchColor(name),
            commits: [],
            headX: null,
            labelRight: g.labelWidth,
            line: null
        };
        g.branches[name] = lane;

        GFV._createSVG('line', {
            x1: g.labelWidth, y1: lane.y, x2: g.svgWidth - 20, y2: lane.y,
            stroke: lane.color, class: 'gfv-branch-guide'
        }, g.layers.lanes);
        GFV._createSVG('text', { x: 10, y: lane.y, class: 'gfv-branch-label', fill: lane.color }, g.layers.lanes, name);

        if (existing.indexOf(name) !== -1) {
            GFV._startLane(lane, g.labelWidth);
            lane.headX = g.labelWidth + 10;
            GFV._createSVG('circle', {
                cx: lane.headX, cy: lane.y, r: 5, fill: lane.color, class: 'gfv-commit gfv-base'
            }, g.layers.nodes);
        }
    });
};

/* ===== Zones (forking workflow) ===== */
GFV.addZones = function(zones) {
    var g = GFV.graph;
    (zones.separators || []).forEach(function(sep) {
        var y = GFV._lane(sep.below).y + g.branchSpacing / 2;
        GFV._createSVG('line', { x1: 0, y1: y, x2: g.svgWidth, y2: y, class: 'gfv-zone-separator' }, g.layers.lanes);
        GFV._createSVG('text', { x: 10, y: y - 8, class: 'gfv-zone-label' }, g.layers.lanes, sep.label);
    });
    (zones.labels || []).forEach(function(zone) {
        var width = zone.label.length * 7 + 16;
        GFV._badge(g.layers.lanes, g.svgWidth - 14 - width / 2, GFV._lane(zone.branch).y - 20, zone.label,
            { class: 'gfv-zone-badge' }, 'gfv-zone-badge-text');
    });
};

/* ===== Accent Colors ===== */
GFV.setAccentColors = function(flowId) {
    var root = document.documentElement.style;
    var themes = {
        classic:        { accent: '#89b4fa', bg: '#161830', light: '#1e2248' },
        github:         { accent: '#a6e3a1', bg: '#0d1f18', light: '#153024' },
        gitlab:         { accent: '#fab387', bg: '#1f150d', light: '#302015' },
        trunk:          { accent: '#cba6f7', bg: '#1a1630', light: '#241e48' },
        oneflow:        { accent: '#f9e2af', bg: '#1f1a0d', light: '#302615' },
        environment:    { accent: '#94e2d5', bg: '#0d1f1a', light: '#153025' },
        release:        { accent: '#f38ba8', bg: '#1f0d15', light: '#301520' },
        forking:        { accent: '#89dceb', bg: '#0d1a1f', light: '#152530' },
        'ship-show-ask':{ accent: '#eba0ac', bg: '#1f0d12', light: '#30151d' },
        scaled:         { accent: '#74c7ec', bg: '#0d1820', light: '#152535' },
        cherrypick:     { accent: '#f5c2e7', bg: '#1f0d1a', light: '#301524' }
    };
    var t = themes[flowId] || themes.classic;
    root.setProperty('--gfv-accent', t.accent);
    root.setProperty('--gfv-accent-bg', t.bg);
    root.setProperty('--gfv-accent-light', t.light);
};

/* ===== Branch Colors ===== */
/* Keyed by the kind of branch; an exact name wins. A remote copy has the colour of its branch. */
GFV.branchColors = {
    main: '#a6e3a1',
    develop: '#89b4fa',
    feature: '#cba6f7',
    release: '#f9e2af',
    hotfix: '#f38ba8',
    fix: '#f38ba8',
    qa: '#89dceb',
    staging: '#94e2d5',
    production: '#fab387',
    team: '#74c7ec',
    'team/backend': '#eba0ac',
    'origin/main': '#89b4fa'
};

GFV.getBranchColor = function(name) {
    var kind = name.replace(/^(origin|upstream)\//, '').split('/')[0];
    return GFV.branchColors[name] || GFV.branchColors[kind];
};

/* ===== Tooltip & Step Number Badge ===== */
GFV._hideTooltip = function() {
    var tip = document.querySelector('.gfv-tooltip');
    if (tip) tip.remove();
};

GFV._showTooltip = function(target, text) {
    GFV._hideTooltip();
    var tip = document.createElement('div');
    tip.className = 'gfv-tooltip';
    tip.textContent = text;
    document.body.appendChild(tip);

    var box = target.getBoundingClientRect();
    var center = box.left + box.width / 2;
    var left = Math.min(Math.max(center - tip.offsetWidth / 2, 4), window.innerWidth - tip.offsetWidth - 4);
    var top = box.top - tip.offsetHeight - 8;
    if (top < 4) {
        top = box.bottom + 8;
        tip.classList.add('below');
    }
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    tip.style.setProperty('--gfv-arrow-x', (center - left) + 'px');
    tip.classList.add('visible');
};

GFV._addStepNumber = function(at, num, tooltip) {
    var group = GFV._group('nodes');
    group.classList.add('gfv-step-num');
    /* The invisible circle is larger than the visible one, to catch the pointer reliably */
    GFV._createSVG('circle', { cx: at.x, cy: at.y, r: 18, class: 'gfv-step-hit' }, group);
    GFV._createSVG('circle', { cx: at.x, cy: at.y, r: 11, class: 'gfv-step-bg' }, group);
    GFV._createSVG('text', { x: at.x, y: at.y, class: 'gfv-step-text' }, group, num);
    if (tooltip) {
        group.addEventListener('mouseenter', function() { GFV._showTooltip(group, tooltip); });
        group.addEventListener('mouseleave', GFV._hideTooltip);
    }
};

/* The curve of a merge, a fast-forward or a push: from the tip of `from` to a new column on `to`.
 * Returns the column and what the curve leaves free over the node that will stand there. */
GFV._join = function(from, to, label, attrs) {
    var g = GFV.graph;
    var start = GFV._exitX(from, to);
    g.commitX = Math.max(g.commitX, start + GFV._run(from, to));
    var x = GFV._nextX(to, label);
    GFV._createSVG('path', Object.assign({ d: GFV._curve(start, from.y, x, to.y) }, attrs), GFV._group('edges'));
    return { x: x, free: GFV._freeOver(start, from.y, x, to.y) };
};

/* ===== Operations =====
 * Every operation draws one git event and returns the centre of its step number.
 * Only operations that create a commit move the commit counter: a tag, a deployment,
 * a pull request and a fast-forward point at commits that already exist. */
GFV.ops = {
    commit: function(step) {
        var lane = GFV._lane(step.branch);
        GFV._count('commits');
        return GFV._drawNode(lane, GFV._nextX(lane, step.label), step.label);
    },

    /* Starts at the head of fromBranch, or at an earlier tag given in fromTag. */
    branch: function(step) {
        var g = GFV.graph;
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.branch);
        var x = step.fromTag ? g.tags[step.fromTag] : GFV._exitX(from, to);
        var endX = x + GFV._run(from, to);
        var edge = GFV._group('edges');
        GFV._createSVG('path', { d: GFV._curve(x, from.y, endX, to.y), stroke: to.color, class: 'gfv-merge-path' }, edge);
        GFV._startLane(to, endX);
        /* A curve from above stands over the new lane until it lands: the first label begins after it */
        if (from.y < to.y) to.labelRight = Math.max(to.labelRight, endX - 12);
        to.birth = edge;
        g.commitX = Math.max(g.commitX, endX + 40);
        GFV._count('branches');
        return { x: endX, y: to.y + 18 };
    },

    /* A merge commit on toBranch. */
    merge: function(step) {
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.toBranch);
        var end = GFV._join(from, to, step.label, { stroke: from.color, class: 'gfv-merge-path' });
        GFV._count('merges');
        return GFV._drawNode(to, end.x, step.label, { r: GFV.graph.commitRadius + 1, style: 'stroke:' + from.color }, end.free);
    },

    /* Fast-forward: toBranch moves to the tip of fromBranch, no new commit appears. */
    ff: function(step) {
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.toBranch);
        var end = GFV._join(from, to, step.label, { stroke: from.color, class: 'gfv-merge-path' });
        return GFV._drawNode(to, end.x, step.label, { class: 'gfv-pointer', style: 'stroke:' + to.color }, end.free);
    },

    /* Replays the last `count` commits of `branch` on the head of `onto`; the originals stay as ghosts. */
    rebase: function(step) {
        var g = GFV.graph;
        var lane = GFV._lane(step.branch);
        var onto = GFV._lane(step.onto);
        var old = lane.commits.slice(-step.count);
        old.map(function(c) { return c.el; }).concat(lane.birth).forEach(function(el) { el.setAttribute('class', 'gfv-ghost'); });

        var start = GFV._exitX(onto, lane);
        var endX = Math.max(start + GFV._run(onto, lane), lane.headX + 40);
        lane.birth = GFV._group('edges');
        GFV._createSVG('path', { d: GFV._curve(start, onto.y, endX, lane.y), stroke: lane.color, class: 'gfv-merge-path' }, lane.birth);
        lane.line.setAttribute('class', 'gfv-branch-line gfv-ghost');
        lane.line.setAttribute('x2', endX);
        GFV._startLane(lane, endX);
        g.commitX = Math.max(g.commitX, endX + 40);
        old.forEach(function(c) {
            var label = c.label + '′';
            GFV._drawNode(lane, GFV._nextX(lane, label), label);
        });
        return { x: endX, y: lane.y + 18 };
    },

    /* Copies one commit (step.commit names it, the head by default) as a new commit. */
    'cherry-pick': function(step) {
        var g = GFV.graph;
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.toBranch);
        var source = from.commits.filter(function(c) { return c.label === step.commit; })[0] || { x: from.headX };
        var label = '\uD83C\uDF52 ' + step.label;
        var drop = to.y - from.y;
        /* The path ends straight over or under the copy and runs across the lanes in between, past what stands there */
        var crossed = GFV._lanesBetween(from, to);
        crossed.forEach(function(lane) { g.commitX = Math.max(g.commitX, GFV._laneRight(lane) + 8); });
        /* Coming from above it takes the place of a centred label. The label stands to the left of the path:
         * the copies made later go to the right of it */
        var x = GFV._nextX(to, label, drop > 0 ? GFV._textWidth(label) + 7 : undefined);
        crossed.forEach(function(lane) { lane.labelRight = Math.max(lane.labelRight, x + 4); });
        GFV._createSVG('path', {
            d: 'M ' + source.x + ' ' + from.y +
                ' C ' + (source.x + (x - source.x) * 0.9) + ' ' + from.y + ' ' + x + ' ' + (from.y + drop * 0.3) + ' ' + x + ' ' + to.y,
            class: 'gfv-cherry-pick-path'
        }, GFV._group('edges'));
        GFV._count('commits');
        var at = GFV._drawNode(to, x, label, { fill: '#f5c2e7' }, drop > 0 ? { right: x - 7 } : null);
        /* Coming from below, the path ends where the number of the step stands: the number moves aside */
        if (drop < 0) at.x += 17;
        return at;
    },

    /* A tag is a name for the head commit. */
    tag: function(step) {
        var g = GFV.graph;
        var lane = GFV._lane(step.branch);
        var free = lane.free || {};
        var y = lane.y - 38;
        var width = GFV._badgeWidth(step.tagName);
        /* Over a commit that a path comes straight down on, the tag stands to the left of the path, like the label */
        var x = free.right === undefined ? lane.headX : free.right - width / 2;
        GFV._badge(GFV._group('nodes'), x, y, step.tagName, { rx: 5, ry: 5, class: 'gfv-tag-bg' });
        g.tags[step.tagName] = lane.headX;
        /* The number goes to the right, or to the left when something already stands there.
         * A curve that comes down on the commit leaves one side only. */
        var offset = width / 2 + 14;
        var toLeft = lane.free ? free.right !== undefined : lane.labelRight > lane.headX + offset;
        if (toLeft) return { x: x - offset, y: y };
        lane.labelRight = Math.max(lane.labelRight, x + offset + 14);
        return { x: x + offset, y: y };
    },

    /* A deployment releases the head commit and leaves the history alone. */
    deploy: function(step) {
        var lane = GFV._lane(step.branch);
        var x = GFV._nextX(lane, step.envName);
        var group = GFV._group('nodes');
        GFV._createSVG('line', { x1: x, y1: lane.y - 6, x2: x, y2: lane.y + 6, class: 'gfv-deploy-tick' }, group);
        GFV._createSVG('text', { x: x, y: lane.y - 18, class: 'gfv-deploy-icon' }, group, '\uD83D\uDE80');
        GFV._createSVG('text', { x: x, y: lane.y - 38, class: 'gfv-commit-label gfv-deploy-label', 'text-anchor': 'middle' }, group, step.envName);
        return { x: x, y: lane.y + 18 };
    },

    /* step.update marks a new push to a request that is already open. */
    pr: function(step) {
        var g = GFV.graph;
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.toBranch);
        var start = GFV._exitX(from, to);
        /* The request ends in a point with no step number under it: the way between neighbours is enough */
        var x = Math.max(g.commitX, start + g.curveRun);
        g.commitX = x + g.commitSpacing;
        var edge = GFV._group('edges');
        GFV._createSVG('path', { d: GFV._curve(start, from.y, x, to.y), class: 'gfv-pr-path' }, edge);
        GFV._createSVG('circle', { cx: x, cy: to.y, r: 4, class: 'gfv-pr-end' }, edge);

        /* The badge sits half a lane away from the source, so it never lands on a lane in between */
        var share = g.branchSpacing / 2 / Math.abs(to.y - from.y);
        var badgeX = GFV._curveX(start, x, share);
        var badgeY = from.y + (to.y - from.y) * share;
        var width = GFV._badge(GFV._group('nodes'), badgeX, badgeY, step.label, { class: 'gfv-pr-badge-bg' });
        /* The badge stands over the lane it comes from: the merge of the request leaves the lane where it clears the badge */
        if (to.y < from.y) from.labelRight = Math.max(from.labelRight, badgeX + width / 2 - 16);
        if (!step.update) GFV._count('prs');
        return { x: badgeX - width / 2 - 14, y: badgeY };
    },

    /* A fork copies the repository: toBranch starts with the history of fromBranch. */
    fork: function(step) {
        var g = GFV.graph;
        var from = GFV._lane(step.fromBranch);
        var to = GFV._lane(step.toBranch);
        var x = from.headX;
        GFV._createSVG('path', { d: 'M ' + x + ' ' + from.y + ' L ' + x + ' ' + to.y, stroke: to.color, class: 'gfv-copy-path' }, GFV._group('edges'));
        GFV._startLane(to, x);
        GFV._badge(GFV._group('nodes'), x, (from.y + to.y) / 2, '\uD83C\uDF74 ' + step.label, { class: 'gfv-fork-bg' });
        GFV._count('branches');
        return GFV._drawNode(to, x, null, { class: 'gfv-pointer', style: 'stroke:' + to.color });
    },

    /* Publishes the head of `branch`; toBranch is its copy in the remote repository. */
    push: function(step) {
        var from = GFV._lane(step.branch);
        var to = GFV._lane(step.toBranch);
        var label = '\u2B06 ' + step.label;
        var end = GFV._join(from, to, label, { stroke: from.color, class: 'gfv-copy-path' });
        if (!to.line) GFV._startLane(to, end.x);
        return GFV._drawNode(to, end.x, label, { class: 'gfv-pointer', style: 'stroke:' + to.color }, end.free);
    },

    'delete-branch': function(step) {
        var g = GFV.graph;
        var lane = GFV._lane(step.branch);
        var x = g.commitX;
        var y = lane.y;
        g.commitX += g.commitSpacing;
        /* The line is an edge: it passes under a badge that stands on the lane */
        GFV._createSVG('line', { x1: lane.headX + 12, y1: y, x2: x, y2: y, class: 'gfv-delete-line' }, GFV._group('edges'));
        GFV._createSVG('path', {
            d: 'M ' + (x - 6) + ' ' + (y - 6) + ' L ' + (x + 6) + ' ' + (y + 6) + ' M ' + (x + 6) + ' ' + (y - 6) + ' L ' + (x - 6) + ' ' + (y + 6),
            class: 'gfv-delete-cross'
        }, GFV._group('nodes'));
        lane.line.setAttribute('x2', x);
        return { x: x, y: y + 20 };
    },

    /* An event that is not a git object: a decision, a review, a flag change. */
    badge: function(step) {
        var lane = GFV._lane(step.branch);
        var x = GFV._nextX(lane, step.label + '  ');
        var width = GFV._badge(GFV._group('nodes'), x, lane.y, step.label, { fill: step.color || '#89b4fa', rx: 10, ry: 10 });
        /* The plate is wider than its text: a curve that leaves the lane upwards starts past it */
        lane.labelRight = Math.max(lane.labelRight, x + width / 2 + 4);
        return { x: x, y: lane.y + 24 };
    }
};

/* Small note under a branch: step.note = { text, branch } */
GFV._addNote = function(note, x) {
    var lane = GFV._lane(note.branch);
    GFV._badge(GFV._group('nodes'), x, lane.y + 44, note.text, { rx: 10, ry: 10, class: 'gfv-tag-bg' });
};

GFV._executeStep = function(step, num) {
    var at = GFV.ops[step.op](step);
    if (GFV.graph.measuring) return;
    GFV._addStepNumber(at, num, GFV.stepText(step));
    if (step.note) GFV._addNote(step.note, at.x);
};

/* ===== Branch Rules ===== */
GFV.showBranchRules = function(rules) {
    var body = document.getElementById('branch-rules-body');
    body.textContent = '';
    rules.forEach(function(rule) {
        var row = document.createElement('div');
        row.className = 'dep-rule ' + (rule.allowed ? 'allowed' : 'forbidden');
        var icon = document.createElement('span');
        icon.className = 'dep-rule-icon';
        icon.textContent = rule.allowed ? '\u2705' : '\u274C';
        var path = document.createElement('span');
        path.textContent = rule.from + ' \u2192 ' + rule.to;
        row.appendChild(icon);
        row.appendChild(path);
        if (rule.note) {
            var note = document.createElement('span');
            note.className = 'dep-rule-note';
            note.textContent = GFV._t('gfv.rule.' + rule.key, null, rule.note);
            row.appendChild(note);
        }
        body.appendChild(row);
    });
};

/* ===== Flow Definition =====
 * A flow file is data only. GFV.defineFlow(id, { modes, branchRules, details, scenarios })
 * registers GFV[id] with one mode object per scenario:
 *   request  — first line of the log
 *   vars     — function returning random names, available as {name} in every string
 *   lanes    — branches from top to bottom
 *   steps    — [{ op, key, description, ... }], see GFV.ops for the fields of each operation
 *   zones    — optional, see GFV.addZones
 * `key` completes the translation key: gfv.{flow}.{mode}.{key}. The English text lives here. */
GFV._logTypes = {
    branch: 'BRANCH', commit: 'COMMIT', merge: 'MERGE', ff: 'MERGE', rebase: 'REBASE', 'cherry-pick': 'CHERRY_PICK',
    tag: 'TAG', deploy: 'DEPLOY', pr: 'PR', fork: 'FORK', push: 'PUSH', 'delete-branch': 'DELETE', badge: 'FLOW'
};

/* Lanes that no step creates have a history before the scenario starts. */
GFV._existingLanes = function(lanes, steps) {
    var created = steps.map(function(s) {
        return s.op === 'branch' ? s.branch : (s.op === 'fork' || s.op === 'push') ? s.toBranch : null;
    });
    return lanes.filter(function(name) { return created.indexOf(name) === -1; });
};

GFV._createMode = function(flowId, modeId, scenario) {
    var prefix = flowId + '.' + modeId;
    var vars = {};

    function resolve(value) {
        if (typeof value === 'string') return GFV.fill(value, vars);
        if (Array.isArray(value)) return value.map(resolve);
        if (value && typeof value === 'object') {
            return Object.keys(value).reduce(function(out, k) { out[k] = resolve(value[k]); return out; }, {});
        }
        return value;
    }

    var mode = {
        request: scenario.request,
        /* Pick new random names */
        vars: function() {
            vars = scenario.vars ? scenario.vars() : {};
        },
        /* New names, clean canvas */
        init: function() {
            mode.vars();
            mode.draw();
        },
        /* Clean canvas, same names */
        draw: function() {
            var lanes = mode.lanes();
            var steps = mode.steps();
            var opts = { existing: GFV._existingLanes(lanes, steps) };
            opts.width = GFV._measureWidth(lanes, steps, opts) + (scenario.zones ? 130 : 0);
            GFV.initGraph(lanes, opts);
            if (scenario.zones) GFV.addZones(resolve(scenario.zones));
            GFV.resetStats();
        },
        lanes: function() {
            return scenario.lanes.map(resolve);
        },
        steps: function() {
            return scenario.steps.map(function(source) {
                var step = resolve(source);
                step.descriptionKey = 'gfv.' + prefix + '.' + source.key;
                step.description = source.description;
                step.params = vars;
                step.logType = source.logType || GFV._logTypes[source.op];
                return step;
            });
        },
        stepOptions: function() {
            return { requestLabel: GFV._t('gfv.request.' + prefix, vars, mode.request), redraw: mode.draw };
        },
        run: function() {
            mode.init();
            return GFV.animateFlow(mode.steps(), mode.stepOptions());
        }
    };
    return mode;
};

/* Dry run on a detached SVG, so the canvas has its final width before the first step. */
GFV._measureWidth = function(lanes, steps, opts) {
    var g = GFV.graph;
    g.measuring = true;
    try {
        GFV.initGraph(lanes, Object.assign({ svg: GFV._createSVG('svg') }, opts));
        steps.forEach(function(step) { GFV._executeStep(step); });
        /* The last column, and a label that begins over it instead of being centred */
        var labels = Object.keys(g.branches).map(function(name) { return g.branches[name].labelRight + 12; });
        return Math.max(900, Math.ceil(Math.max.apply(null, labels.concat(g.commitX - g.commitSpacing + 60))));
    } finally {
        g.measuring = false;
    }
};

GFV.defineFlow = function(flowId, flow) {
    GFV[flowId] = { modes: flow.modes, branchRules: flow.branchRules, details: flow.details };
    flow.modes.forEach(function(m) {
        GFV[flowId][m.id] = GFV._createMode(flowId, m.id, flow.scenarios[m.id]);
    });
};

/* ===== Playback ===== */

/* Draw step number i (from 0) and log it; remembers the log length to be able to step back. */
GFV._playStep = function(steps, i) {
    var step = steps[i];
    var log = document.getElementById('event-log');
    GFV._logMarks[i] = log.children.length;
    GFV.state.stepIndex = i + 1;
    GFV._executeStep(step, i + 1);
    GFV.log(step.logType, GFV._t('ui.log.step', { n: i + 1 }, 'Step {n}') + ': ' +
        (step.label || step.tagName || step.envName || step.branch) + ' — ' + GFV.stepText(step));
};
GFV._logMarks = [];

/* Resolves to false when the run was replaced or stopped while waiting. */
GFV._wait = async function(ms, runId) {
    await new Promise(function(r) { setTimeout(r, ms); });
    while (GFV.state.paused && runId === GFV.state._runId) {
        await new Promise(function(r) { GFV.state._pauseResolve = r; });
    }
    return runId === GFV.state._runId;
};

GFV.pause = function() {
    if (!GFV.state.running) return;
    GFV.state.paused = true;
    GFV.updatePauseButton();
};

GFV.resume = function() {
    GFV.state.paused = false;
    if (GFV.state._pauseResolve) {
        GFV.state._pauseResolve();
        GFV.state._pauseResolve = null;
    }
    GFV.updatePauseButton();
};

/* Stop whatever is playing. A new run id makes the old loop end at its next wake-up. */
GFV.stopFlow = function() {
    var s = GFV.state;
    s._runId++;
    s.running = false;
    s._flowSteps = null;
    s._flowOptions = null;
    GFV.resume();
};

GFV.animateFlow = async function(steps, options) {
    GFV.stopFlow();
    GFV.exitStepMode();
    GFV.clearLog();

    var s = GFV.state;
    var runId = s._runId;
    s.running = true;
    s.stepIndex = 0;
    s._flowSteps = steps;
    s._flowOptions = options;
    GFV.updatePauseButton();
    GFV.log('REQUEST', options.requestLabel);

    var startTime = performance.now();
    for (var i = 0; i < steps.length; i++) {
        GFV._playStep(steps, i);
        if (!await GFV._wait(s.stepDelay, runId)) return;
    }

    var elapsed = Math.round(performance.now() - startTime);
    GFV.log('RESPONSE', GFV._t('ui.log.flow_completed', { time: elapsed, steps: steps.length }, 'Flow completed in {time}ms ({steps} steps)'));
    GFV.stopFlow();
};

/* ===== Step Mode ===== */
GFV.stepMode = { active: false, steps: null, index: 0, options: null };

GFV.startStepMode = function(steps, options, resumeFromIndex) {
    var index = resumeFromIndex || 0;
    GFV.stopFlow();
    GFV.stepMode = { active: true, steps: steps, index: index, options: options };
    if (index > 0) {
        GFV.log('FLOW', GFV._t('ui.log.step_mode', { step: index }, 'Switched to step mode at step {step}'));
    } else {
        GFV.clearLog();
        GFV.log('REQUEST', options.requestLabel);
    }
    GFV.updateStepButtons();
};

/* Continue a running or paused animation by hand, from the step on screen. */
GFV.switchToStepMode = function() {
    var s = GFV.state;
    if (s.running) GFV.startStepMode(s._flowSteps, s._flowOptions, s.stepIndex);
};

GFV.stepForward = function() {
    var sm = GFV.stepMode;
    if (!sm.active || sm.index >= sm.steps.length) return;
    GFV._playStep(sm.steps, sm.index);
    sm.index++;
    if (sm.index === sm.steps.length) {
        GFV.log('RESPONSE', GFV._t('ui.log.flow_completed_steps', { steps: sm.steps.length }, 'Flow completed ({steps} steps)'));
    }
    GFV.updateStepButtons();
};

/* Redraw everything up to the previous step: a step may change what earlier ones have drawn. */
GFV.stepBack = function() {
    var sm = GFV.stepMode;
    if (!sm.active || sm.index <= 0) return;
    sm.index--;
    GFV.state.stepIndex = sm.index;

    sm.options.redraw();
    GFV.graph.instant = true;
    for (var i = 0; i < sm.index; i++) GFV._executeStep(sm.steps[i], i + 1);
    GFV.graph.instant = false;

    var log = document.getElementById('event-log');
    while (log.children.length > GFV._logMarks[sm.index]) log.removeChild(log.lastChild);
    GFV.updateStepButtons();
};

GFV.exitStepMode = function() {
    GFV.stepMode = { active: false, steps: null, index: 0, options: null };
    GFV.updateStepButtons();
};

/* ===== Control Buttons ===== */

/* The label keeps its data-i18n, so a language switch translates it like any other. */
GFV._setButton = function(btn, icon, key, fallback) {
    btn.textContent = icon + ' ';
    var label = document.createElement('span');
    label.setAttribute('data-i18n', key);
    label.textContent = GFV._t(key, null, fallback);
    btn.appendChild(label);
};

GFV.updatePauseButton = function() {
    var btn = document.getElementById('btn-pause');
    btn.disabled = !GFV.state.running;
    if (GFV.state.paused) GFV._setButton(btn, '\u25B6', 'ui.btn.resume', 'Resume');
    else GFV._setButton(btn, '\u23F8', 'ui.btn.pause', 'Pause');
};

GFV.updateStepButtons = function() {
    var sm = GFV.stepMode;
    var back = document.getElementById('btn-step-back');
    var fwd = document.getElementById('btn-step-fwd');
    var toggle = document.getElementById('btn-step-mode');
    back.style.display = fwd.style.display = sm.active ? '' : 'none';
    back.disabled = sm.index <= 0;
    fwd.disabled = !sm.active || sm.index >= sm.steps.length;
    toggle.classList.toggle('active', sm.active);
    if (sm.active) GFV._setButton(toggle, '\u23F9', 'ui.btn.exit_steps', 'Exit Steps');
    else GFV._setButton(toggle, '\u23ED', 'ui.btn.step_mode', 'Step Mode');
};
