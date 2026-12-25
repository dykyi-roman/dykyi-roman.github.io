/* ===== Canary: a small slice of traffic first, then wider ===== */

(function() {
    'use strict';

    function pools(stable, canary) {
        return [
            { labelKey: 'dv.group.stable', version: 'v1', instances: stable },
            { labelKey: 'dv.group.canary', version: 'v2', instances: canary }
        ];
    }
    function v1(health, n) { return DV.fleet('v1', health, n); }
    function v2(health, n) { return DV.fleet('v2', health, n); }

    function board() {
        return {
            stages: ['build', 'migrate-expand', 'deploy', 'health', 'traffic', 'observe', 'migrate-contract', 'done'],
            groups: pools(v1('healthy', 4), []),
            traffic: { v1: 100, v2: 0 },
            services: DV.baseServices()
        };
    }

    var EXPAND = { stage: 'migrate-expand', log: 'MIGRATE',
        services: { db: { schema: 'dv.cap.db.expanded', phase: 'expanded', io: 'write', status: 'ok' } } };
    var DEPLOY_CANARY = { stage: 'deploy', log: 'DEPLOY', instances: pools(v1('healthy', 4), v2('starting', 1)) };
    var CANARY_READY = { stage: 'health', log: 'HEALTH', instances: pools(v1('healthy', 4), v2('healthy', 1)) };

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DEPLOY_CANARY,
            CANARY_READY,
            { stage: 'traffic', log: 'TRAFFIC', traffic: { v1: 95, v2: 5 } },
            { log: 'DB', services: { db: { io: 'rw', status: 'warn' } } },
            { log: 'CACHE', services: { cache: { keys: 'v1 + v2', state: 'mixed', io: 'miss', status: 'warn' } } },
            { log: 'QUEUE', services: { queue: { consumers: { v1: 4, v2: 1 }, io: 'consume', status: 'warn' } } },
            { log: 'SEARCH', services: { search: { v2: 'building', reindex: 40, io: 'reindex', status: 'warn' } } },
            { stage: 'observe', log: 'OBSERVE' },
            { log: 'TRAFFIC', traffic: { v1: 75, v2: 25 }, services: { search: { reindex: 75, io: 'reindex' } } },
            { log: 'TRAFFIC', traffic: { v1: 50, v2: 50 }, instances: pools(v1('healthy', 2), v2('healthy', 2)),
                services: {
                    queue: { consumers: { v1: 2, v2: 2 } },
                    search: { v2: 'ready', reindex: 100, io: 'reindex' }
                } },
            { log: 'TRAFFIC', traffic: { v1: 0, v2: 100 }, instances: pools([], v2('healthy', 4)),
                services: {
                    queue: { consumers: { v2: 4 }, status: 'ok' },
                    search: { alias: 'v2', status: 'ok' },
                    cache: { keys: 'v2', state: 'warm', status: 'ok' }
                } },
            { stage: 'migrate-contract', log: 'MIGRATE',
                services: { db: { schema: 'orders v2', phase: 'contracted', io: 'write', status: 'ok' } } },
            { stage: 'done', log: 'DONE' }
        ];
    }

    function migrationFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            { stage: 'migrate-expand', log: 'MIGRATE',
                services: { db: { schema: 'dv.cap.db.breaking', phase: 'running', io: 'lock', status: 'warn' } } },
            { log: 'DB', services: { db: { schema: 'orders v2', phase: 'broken', io: 'error', status: 'err' } } },
            { fail: true, log: 'FAIL', outage: true, errors: 5000, downtime: 15, instances: pools(v1('unhealthy', 4), []),
                services: { queue: { consumers: {}, backlog: 8, io: 'error', status: 'err' } } },
            { log: 'FAIL', errors: 4100, downtime: 30 },
            { exit: 'rollback', log: 'ROLLBACK', downtime: 35,
                services: { db: { schema: 'dv.cap.db.restoring', phase: 'restoring', io: 'write', status: 'warn' } } },
            { log: 'DB', downtime: 10, instances: pools(v1('starting', 4), []),
                services: { db: { schema: 'orders v1', phase: 'restored', status: 'ok' } } },
            { log: 'HEALTH', outage: false, instances: pools(v1('healthy', 4), []),
                services: { queue: { consumers: { v1: 4 }, backlog: 0, io: 'consume', status: 'ok' } } },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DEPLOY_CANARY,
            CANARY_READY,
            { stage: 'traffic', log: 'TRAFFIC', traffic: { v1: 95, v2: 5 }, services: { db: { io: 'rw', status: 'warn' } } },
            { stage: 'observe', log: 'OBSERVE' },
            { fail: true, log: 'FAIL', errors: 340, instances: pools(v1('healthy', 4), v2('unhealthy', 1)) },
            { log: 'TRAFFIC' },
            { exit: 'rollback', log: 'ROLLBACK', traffic: { v1: 100, v2: 0 }, services: { db: { status: 'ok' } } },
            { log: 'DEPLOY', instances: pools(v1('healthy', 4), v2('stopped', 1)) },
            { log: 'DB' },
            { log: 'OBSERVE' }
        ];
    }

    DV.defineStrategy('canary', {
        properties: { downtime: 'good', rollback: 'good', cost: 'info', risk: 'good', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
