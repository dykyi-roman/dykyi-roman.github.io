/* ===== Rolling: replace the fleet in place, batch by batch ===== */

(function() {
    'use strict';

    /* The fleet is two batches of two: batch(version, health) + batch(version, health) */
    function batch(version, health) { return DV.fleet(version, health, 2); }
    function fleet(first, second) {
        return [{ labelKey: 'dv.group.fleet', instances: first.concat(second) }];
    }
    var V1 = batch('v1', 'healthy');
    var V2 = batch('v2', 'healthy');

    function board() {
        return {
            stages: ['build', 'migrate-expand', 'deploy', 'health', 'traffic', 'migrate-contract', 'done'],
            groups: fleet(V1, V1),
            traffic: { v1: 100, v2: 0 },
            services: DV.baseServices()
        };
    }

    var EXPAND = { stage: 'migrate-expand', log: 'MIGRATE',
        services: { db: { schema: 'dv.cap.db.expanded', phase: 'expanded', io: 'write', status: 'ok' } } };

    /* Out of the load balancer and out of the consumer group, finishing what it has */
    var DRAIN_BATCH_1 = { stage: 'deploy', log: 'DEPLOY', instances: fleet(batch('v1', 'draining'), V1),
        services: { queue: { consumers: { v1: 2 } } } };

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DRAIN_BATCH_1,
            { log: 'DEPLOY', instances: fleet(batch('v2', 'starting'), V1) },
            { stage: 'health', log: 'HEALTH', instances: fleet(V2, V1), traffic: { v1: 50, v2: 50 } },
            { stage: 'traffic', log: 'DB', services: { db: { io: 'rw', status: 'warn' } } },
            { log: 'QUEUE', services: { queue: { consumers: { v1: 2, v2: 2 }, io: 'consume', status: 'warn' } } },
            { log: 'CACHE', services: { cache: { keys: 'v1 + v2', state: 'mixed', io: 'read', status: 'warn' } } },
            { log: 'SEARCH', services: { search: { v2: 'building', reindex: 70, io: 'reindex', status: 'warn' } } },
            /* batch 2 is out: every user is on batch 1, which is already v2 */
            { log: 'DEPLOY', instances: fleet(V2, batch('v2', 'starting')), traffic: { v1: 0, v2: 100 },
                services: { queue: { consumers: { v2: 2 } } } },
            { log: 'HEALTH', instances: fleet(V2, V2) },
            { log: 'SEARCH', services: {
                queue: { consumers: { v2: 4 }, status: 'ok' },
                search: { alias: 'v2', v2: 'ready', reindex: 100, io: 'write', status: 'ok' },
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
            { fail: true, log: 'FAIL', outage: true, errors: 4200, downtime: 15,
                instances: fleet(batch('v1', 'unhealthy'), batch('v1', 'unhealthy')),
                services: { queue: { consumers: {}, backlog: 9, io: 'error', status: 'err' } } },
            { log: 'FAIL', errors: 5100, downtime: 30 },
            { exit: 'rollback', log: 'ROLLBACK', downtime: 35,
                services: { db: { schema: 'dv.cap.db.restoring', phase: 'restoring', io: 'write', status: 'warn' } } },
            { log: 'DB', downtime: 10, instances: fleet(batch('v1', 'starting'), batch('v1', 'starting')),
                services: { db: { schema: 'orders v1', phase: 'restored', status: 'ok' } } },
            { log: 'HEALTH', outage: false, instances: fleet(V1, V1),
                services: { queue: { consumers: { v1: 4 }, backlog: 0, io: 'consume', status: 'ok' } } },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            DRAIN_BATCH_1,
            { log: 'DEPLOY', instances: fleet(batch('v2', 'starting'), V1) },
            { stage: 'health', fail: true, log: 'FAIL', instances: fleet(batch('v2', 'unhealthy'), V1) },
            { log: 'OBSERVE' },
            { log: 'TRAFFIC' },
            { exit: 'rollback', log: 'ROLLBACK', instances: fleet(batch('v1', 'starting'), V1) },
            { log: 'HEALTH', instances: fleet(V1, V1),
                services: { queue: { consumers: { v1: 4 }, io: 'consume' } } },
            { log: 'DB' },
            { log: 'OBSERVE' }
        ];
    }

    DV.defineStrategy('rolling', {
        properties: { downtime: 'good', rollback: 'info', cost: 'good', risk: 'info', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
