/* ===== Feature Toggle: deploy dark, release by ramping a flag ===== */

(function() {
    'use strict';

    var V2_FLEET = DV.fleet('v2', 'healthy', 4);
    /* The deploy itself is an ordinary rolling one: two instances keep serving */
    var HALFWAY = DV.fleet('v2', 'starting', 2).concat(DV.fleet('v1', 'healthy', 2));

    function fleet(instances) { return [{ labelKey: 'dv.group.fleet', instances: instances }]; }
    function flag(pct) { return { on: pct > 0, pct: pct }; }

    function board() {
        return {
            stages: ['build', 'migrate-expand', 'deploy', 'health', 'toggle', 'observe', 'migrate-contract', 'done'],
            groups: fleet(DV.fleet('v1', 'healthy', 4)),
            traffic: { v1: 100, v2: 0 },
            flag: flag(0),
            services: DV.baseServices()
        };
    }

    var EXPAND = { stage: 'migrate-expand', log: 'MIGRATE',
        services: { db: { schema: 'dv.cap.db.expanded-feature', phase: 'expanded', io: 'write', status: 'ok' } } };
    var DEPLOY = { stage: 'deploy', log: 'DEPLOY', instances: fleet(HALFWAY),
        services: { queue: { consumers: { v1: 2 } } } };
    var DEPLOYED = { stage: 'health', log: 'HEALTH', instances: fleet(V2_FLEET), traffic: { v1: 0, v2: 100 },
        services: { queue: { consumers: { v2: 4 }, io: 'consume' } } };

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DEPLOY,
            DEPLOYED,
            { log: 'OBSERVE' },
            { stage: 'toggle', log: 'FLAG', flag: flag(1) },
            { log: 'DB', services: { db: { io: 'rw' } } },
            { log: 'CACHE', services: { cache: { keys: 'dv.cap.cache.feature', io: 'read', status: 'ok' } } },
            { stage: 'observe', log: 'OBSERVE' },
            { log: 'FLAG', flag: flag(10), services: { queue: { io: 'produce', status: 'ok' } } },
            /* a new field is additive: no reindex and no alias swap */
            { log: 'FLAG', flag: flag(50), services: { search: { note: 'dv.cap.search.feature', io: 'write', status: 'ok' } } },
            { log: 'FLAG', flag: flag(100) },
            /* the old code path must be gone before its columns are */
            { stage: 'migrate-contract', log: 'MIGRATE', flag: null,
                services: { db: { schema: 'orders v2', phase: 'contracted', io: 'write', status: 'ok' } } },
            { stage: 'done', log: 'DONE' }
        ];
    }

    function migrationFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            { stage: 'migrate-expand', log: 'MIGRATE',
                services: { db: { phase: 'running', io: 'lock', status: 'warn' } } },
            { fail: true, log: 'FAIL', services: { db: { phase: 'aborted', io: 'error', status: 'err' } } },
            { log: 'FAIL' },
            { log: 'TRAFFIC' },
            { exit: 'rollback', log: 'ROLLBACK', services: { db: { phase: 'restored', status: 'ok' } } },
            { log: 'OBSERVE' },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DEPLOY,
            DEPLOYED,
            { stage: 'toggle', log: 'FLAG', flag: flag(10) },
            { stage: 'observe', fail: true, log: 'FAIL', errors: 280,
                services: { db: { io: 'error', status: 'warn' } } },
            { log: 'OBSERVE' },
            { exit: 'rollback', log: 'FLAG', flag: flag(0) },
            { log: 'OBSERVE', services: { db: { status: 'ok' } } },
            { log: 'DB' },
            { log: 'OBSERVE' }
        ];
    }

    DV.defineStrategy('feature-toggle', {
        properties: { downtime: 'good', rollback: 'good', cost: 'good', risk: 'good', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
