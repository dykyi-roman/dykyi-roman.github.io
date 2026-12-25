/* ===== Checks for the scenarios and translations: node verify.js =====
 * Replays every scenario on a small model of a git repository, so a step that git would not
 * allow (or that would do nothing) fails here, and compares i18n/*.json with the flow files. */

'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var FLOWS = ['classic', 'github', 'gitlab', 'trunk', 'oneflow', 'environment', 'release', 'forking', 'ship-show-ask', 'scaled', 'cherrypick'];
var LANGS = ['ru', 'de', 'fr', 'es'];
/* Step texts are translated into Russian only; the other languages show the English ones */
var STEP_LANGS = ['ru'];

var errors = [];
function check(ok, where, message) {
    if (!ok) errors.push(where + ': ' + message);
}

function read(file) {
    return fs.readFileSync(path.join(__dirname, file), 'utf8');
}

/* The flow files touch the DOM only when a scenario is drawn */
var sandbox = { document: {} };
sandbox.window = sandbox;
vm.createContext(sandbox);
['engine'].concat(FLOWS).forEach(function(name) {
    vm.runInContext(read('js/' + name + '.js'), sandbox, { filename: name + '.js' });
});
var GFV = sandbox.GFV;

/* ===== Git Model ===== */
function Repo(existing) {
    this.commits = [[]];                    /* index = commit, value = its parents */
    this.branches = {};
    this.tags = {};
    var repo = this;
    existing.forEach(function(name) { repo.branches[name] = 0; });
}

Repo.prototype.commit = function(branch, parents) {
    this.commits.push(parents);
    this.branches[branch] = this.commits.length - 1;
};

/* Is commit a reachable from commit b? */
Repo.prototype.contains = function(b, a) {
    return a === b || this.commits[b].some(function(parent) { return this.contains(parent, a); }, this);
};

var git = {
    commit: function(repo, s) {
        repo.commit(s.branch, [repo.branches[s.branch]]);
    },
    branch: function(repo, s, fail) {
        if (s.branch in repo.branches) fail('branch already exists');
        if (s.fromTag && !(s.fromTag in repo.tags)) fail('no tag ' + s.fromTag);
        repo.branches[s.branch] = s.fromTag ? repo.tags[s.fromTag] : repo.branches[s.fromBranch];
    },
    merge: function(repo, s, fail) {
        var from = repo.branches[s.fromBranch], to = repo.branches[s.toBranch];
        if (repo.contains(to, from)) fail('nothing to merge');
        repo.commit(s.toBranch, [to, from]);
    },
    ff: function(repo, s, fail) {
        var from = repo.branches[s.fromBranch], to = repo.branches[s.toBranch];
        if (from === to) fail('already up to date');
        if (!repo.contains(from, to)) fail('not a fast-forward');
        repo.branches[s.toBranch] = from;
    },
    rebase: function(repo, s, fail) {
        var onto = repo.branches[s.onto], own = 0;
        for (var c = repo.branches[s.branch]; !repo.contains(onto, c); c = repo.commits[c][0]) own++;
        if (repo.contains(repo.branches[s.branch], onto)) fail('already on top of ' + s.onto);
        if (own !== s.count) fail('count is ' + s.count + ', the branch has ' + own + ' own commits');
        repo.branches[s.branch] = onto;
        for (var i = 0; i < own; i++) repo.commit(s.branch, [repo.branches[s.branch]]);
    },
    tag: function(repo, s, fail) {
        if (s.tagName in repo.tags) fail('tag already exists');
        repo.tags[s.tagName] = repo.branches[s.branch];
    },
    fork: function(repo, s) {
        repo.branches[s.toBranch] = repo.branches[s.fromBranch];
    },
    push: function(repo, s, fail) {
        var remote = repo.branches[s.toBranch];
        if (remote !== undefined && !repo.contains(repo.branches[s.branch], remote)) fail('push is rejected');
        repo.branches[s.toBranch] = repo.branches[s.branch];
    },
    pr: function(repo, s, fail) {
        if (repo.contains(repo.branches[s.toBranch], repo.branches[s.fromBranch])) fail('the request is empty');
    },
    'cherry-pick': function(repo, s) {
        repo.commit(s.toBranch, [repo.branches[s.toBranch]]);
    },
    'delete-branch': function(repo, s, fail) {
        var tip = repo.branches[s.branch];
        delete repo.branches[s.branch];
        var kept = Object.keys(repo.branches).some(function(name) { return repo.contains(repo.branches[name], tip); });
        if (!kept) fail('the branch is not merged');
    },
    deploy: function() {},
    badge: function() {}
};

function replay(mode, where) {
    var steps = mode.steps(), lanes = mode.lanes();
    var repo = new Repo(GFV._existingLanes(lanes, steps));
    var labels = {};

    steps.forEach(function(step, i) {
        var at = where + ' step ' + (i + 1) + ' (' + step.op + ')';
        var fail = function(message) { check(false, at, message); };
        if (!git[step.op] || !GFV.ops[step.op]) return fail('unknown operation');

        ['branch', 'fromBranch', 'toBranch', 'onto'].forEach(function(field) {
            var name = step[field];
            if (!name) return;
            check(lanes.indexOf(name) !== -1, at, name + ' is not a lane');
            var created = (step.op === 'branch' && field === 'branch') || (/^(fork|push)$/.test(step.op) && field === 'toBranch');
            check(created || name in repo.branches, at, name + ' does not exist at this point');
        });
        if (step.op === 'cherry-pick') {
            check((labels[step.fromBranch] || []).indexOf(step.commit) !== -1, at, 'no commit "' + step.commit + '" on ' + step.fromBranch);
        }
        if (step.op === 'commit') (labels[step.branch] = labels[step.branch] || []).push(step.label);
        git[step.op](repo, step, fail);
    });
}

/* ===== Translations ===== */
var texts = {};
LANGS.concat('en').forEach(function(lang) {
    texts[lang] = JSON.parse(read('i18n/' + lang + '.json'));
    var keys = (read('i18n/' + lang + '.json').match(/^ {2}"[^"]+"(?=:)/gm) || []).sort();
    keys.forEach(function(key, i) { check(key !== keys[i - 1], 'i18n/' + lang + '.json', 'duplicate key ' + key.trim()); });
});

var known = { 'gf.title': true, 'article-title': true };

/* params: names that the scenario substitutes for {name} in this text */
function translated(langs, key, source, params) {
    known[key] = true;
    langs.forEach(function(lang) {
        var text = texts[lang][key];
        check(text !== undefined, lang, 'missing ' + key);
        if (text === undefined) return;
        if (Array.isArray(source)) check(text.length === source.length, lang, key + ' has ' + text.length + ' items, the source has ' + source.length);
        else check(!/\{\w+\}/.test(GFV.fill(text, params)), lang, 'unknown placeholder in ' + key);
    });
}

/* ===== Run ===== */
var count = 0;
FLOWS.forEach(function(id) {
    var flow = GFV[id];
    flow.branchRules.forEach(function(rule) {
        if (rule.note) translated(LANGS, 'gfv.rule.' + rule.key, rule.note);
    });
    flow.modes.forEach(function(m) {
        var where = id + '/' + m.id, mode = flow[m.id], keys = {};
        count++;
        mode.vars();
        var params = mode.steps()[0].params;
        replay(mode, where);

        translated(LANGS, id + '.modes.' + m.id + '.label', m.label);
        translated(LANGS, id + '.modes.' + m.id + '.desc', m.desc);
        translated(STEP_LANGS, 'gfv.request.' + id + '.' + m.id, mode.request, params);
        mode.steps().forEach(function(step) {
            check(!keys[step.descriptionKey], where, 'key used twice: ' + step.descriptionKey);
            keys[step.descriptionKey] = true;
            check(!/\{\w+\}/.test(GFV.fill(step.description, params)), where, 'unknown placeholder in ' + step.descriptionKey);
            translated(STEP_LANGS, step.descriptionKey, step.description, params);
        });

        var details = flow.details[m.id], prefix = id + '.details.' + m.id;
        translated(LANGS, prefix + '.principles', details.principles);
        translated(LANGS, prefix + '.concepts', details.concepts);
        translated(LANGS, prefix + '.tradeoffs.pros', details.tradeoffs.pros);
        translated(LANGS, prefix + '.tradeoffs.cons', details.tradeoffs.cons);
        translated(LANGS, prefix + '.tradeoffs.whenToUse', details.tradeoffs.whenToUse);
    });
});

Object.keys(texts).forEach(function(lang) {
    Object.keys(texts[lang]).forEach(function(key) {
        check(known[key] || key.indexOf('ui.') === 0, lang, 'unused ' + key);
    });
});

if (errors.length) {
    console.log(errors.join('\n'));
    console.log('\n' + errors.length + ' problem(s) in ' + count + ' scenarios');
    process.exit(1);
}
console.log('OK: ' + count + ' scenarios, ' + LANGS.length + ' translations');
