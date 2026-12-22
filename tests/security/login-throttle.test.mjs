import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import ts from 'typescript';

function load(relativePath, require) {
  const exports = {};
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, {
    exports, require, Buffer, Date, Number, Map, Promise, Error, console: { error() {}, warn() {} },
  });
  return exports;
}

// Redis simulé : compteurs avec expiration, horloge pilotée par le test.
function fakeRedis(clock) {
  const data = new Map();
  const live = key => { const e = data.get(key); if (e && e.until <= clock.now) data.delete(key); return data.get(key); };
  const api = {
    data,
    async incr(key) { const e = live(key) ?? { value: 0, until: Infinity }; e.value += 1; data.set(key, e); return e.value; },
    async decr(key) { const e = live(key) ?? { value: 0, until: Infinity }; e.value -= 1; data.set(key, e); return e.value; },
    async expire(key, s) { const e = live(key); if (e) e.until = clock.now + s * 1000; },
    async del(key) { data.delete(key); },
    multi() {
      const ops = [];
      const chain = {
        set(key, value, { ex }) { ops.push(async () => { if (!live(key)) data.set(key, { value, until: clock.now + ex * 1000 }); }); return chain; },
        incr(key) { ops.push(() => api.incr(key)); return chain; },
        async exec() { const out = []; for (const op of ops) out.push(await op()); return out; },
      };
      return chain;
    },
  };
  return api;
}

const MINUTE = 60_000;
function fixture(mode = 'redis') {
  const clock = { now: 1_000_000 };
  const redis = mode === 'redis' ? fakeRedis(clock) : mode === 'down' ? { multi() { throw new Error('panne'); }, del: async () => { throw new Error('panne'); }, decr: async () => { throw new Error('panne'); } } : null;
  const throttle = load('../../src/lib/auth/login-throttle.ts', name => {
    if (name === 'node:crypto') return crypto;
    if (name === '@/lib/cache/redis') return { NAMESPACE: 'teka:test:', getRedis: () => redis };
    if (name === '@/lib/advisor/cache') return { withTimeout: p => p };
    throw new Error(`Unexpected dependency ${name}`);
  });
  const take = (id, ip = null) => throttle.takeLoginAttempt([id], ip, clock.now);
  return { ...throttle, clock, redis, take };
}

for (const mode of ['redis', 'none', 'down']) {
  test(`connexion (${mode}) : blocage après 5 échecs, 15 minutes après le dernier`, async () => {
    const f = fixture(mode);
    for (let i = 0; i < 4; i += 1) assert.ok(await f.take('Jean@Exemple.cd'));
    f.clock.now += 14 * MINUTE;
    assert.ok(await f.take('jean@exemple.cd'));
    assert.equal(await f.take(' JEAN@exemple.cd '), null);
    assert.ok(await f.take('autre@exemple.cd'));
    f.clock.now += 14 * MINUTE;
    assert.equal(await f.take('jean@exemple.cd'), null);
    f.clock.now += 2 * MINUTE;
    assert.ok(await f.take('jean@exemple.cd'));
  });

  test(`connexion (${mode}) : un succès remet le compteur à zéro`, async () => {
    const f = fixture(mode);
    for (let i = 0; i < 4; i += 1) await f.take('+243 81-000 000');
    await (await f.take('+24381000000')).succeed();
    for (let i = 0; i < 5; i += 1) assert.ok(await f.take('+24381000000'));
    assert.equal(await f.take('+24381000000'), null);
  });
}

test('blocage par IP après 20 échecs, les succès et les comptes bloqués ne comptent pas', async () => {
  const f = fixture();
  for (let i = 0; i < 30; i += 1) await (await f.take('patron', '1.2.3.4')).succeed();
  for (let i = 0; i < 30; i += 1) await f.take('cible', '1.2.3.4');
  for (let i = 0; i < 15; i += 1) assert.ok(await f.take(`compte${i}`, '1.2.3.4'));
  assert.equal(await f.take('nouveau', '1.2.3.4'), null);
  assert.ok(await f.take('nouveau', '5.6.7.8'));
  f.clock.now += 16 * MINUTE;
  assert.ok(await f.take('nouveau', '1.2.3.4'));
});

test('une panne technique ne compte pas ; les clés ne portent ni identifiant ni IP', async () => {
  const f = fixture();
  for (let i = 0; i < 10; i += 1) await (await f.take('secret@exemple.cd', '9.9.9.9')).release();
  assert.equal(f.redis.data.size, 0);
  await f.take('secret@exemple.cd', '9.9.9.9');
  for (const key of f.redis.data.keys()) assert.match(key, /^teka:test:login:(id|ip):[a-f0-9]{32}$/);
});

test('adresse IP : première valeur de x-forwarded-for, sinon x-real-ip', () => {
  const { clientIp } = fixture();
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2', 'x-real-ip': '3.3.3.3' })), '1.1.1.1');
  assert.equal(clientIp(new Headers({ 'x-real-ip': '3.3.3.3' })), '3.3.3.3');
  assert.equal(clientIp(new Headers()), null);
});

test('connexion bloquée : ni base, ni mot de passe, ni partenaire', async () => {
  const unused = () => { throw new Error('ne doit pas être appelé'); };
  const actions = load('../../src/actions/auth.actions.ts', name => {
    if (name === 'node:util') return { promisify: () => unused };
    if (name === 'next/headers') return { headers: async () => new Headers() };
    if (name === '@/lib/auth/login-throttle') return { LOGIN_BLOCKED_MESSAGE: 'bloqué', clientIp: () => null, takeLoginAttempt: async () => null };
    if (name === '@/lib/utils/db') return { default: unused, __esModule: true };
    if (name === '@/lib/auth/partner-login') return { loginPartner: unused };
    return {};
  });
  const result = await actions.authenticateUser({ identifier: 'jean', password: 'x' });
  assert.equal(result.success, false);
  assert.equal(result.message, 'bloqué');
});
