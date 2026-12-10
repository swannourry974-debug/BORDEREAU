// X-Forwarded-For et CF-Connecting-IP étaient lus sans condition : un client
// pouvait changer d'IP à chaque requête et contourner les limites
// d'inscription, de connexion et de mot de passe oublié. Ces tests figent la
// lecture de l'IP et les limites.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientIp } from '../server/auth';
import worker from '../server/index';
import { memoryD1 } from './memory-db';

function request(headers: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/auth/login', { method: 'POST', headers });
}

test('X-Forwarded-For seul est ignoré', () => {
  assert.equal(clientIp(request({ 'X-Forwarded-For': '203.0.113.7' }), {} as never), 'local');
});

test('X-Forwarded-For est lu derrière un proxy de confiance', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  assert.equal(clientIp(request({ 'X-Forwarded-For': '203.0.113.7' }), env), '203.0.113.7');
});

test('X-Forwarded-For : seule la dernière valeur compte', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  // Le client écrit la première valeur, le proxy ajoute la vraie IP à la fin.
  assert.equal(
    clientIp(request({ 'X-Forwarded-For': '203.0.113.7, 10.0.0.1' }), env),
    '10.0.0.1',
  );
  const forged = clientIp(request({ 'X-Forwarded-For': '198.51.100.99, 10.0.0.1' }), env);
  const honest = clientIp(request({ 'X-Forwarded-For': '10.0.0.1' }), env);
  assert.equal(forged, honest);
  // La dernière valeur passe aussi par le préfixe IPv6 /64.
  assert.equal(
    clientIp(
      request({ 'X-Forwarded-For': '203.0.113.7, 2001:861:3247:5730::abcd' }),
      env,
    ),
    '2001:861:3247:5730::/64',
  );
});

test('CF-Connecting-IP seul est ignoré', () => {
  assert.equal(clientIp(request({ 'CF-Connecting-IP': '198.51.100.4' }), {} as never), 'local');
});

test('CF-Connecting-IP est prioritaire', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  assert.equal(
    clientIp(request({ 'CF-Connecting-IP': '198.51.100.4', 'X-Forwarded-For': '203.0.113.7' }), env),
    '198.51.100.4',
  );
});

test('sans en-tête, l’IP reste stable', () => {
  const env = {} as never;
  assert.equal(clientIp(request(), env), 'local');
  assert.equal(clientIp(request(), env), 'local');
});

test('deux adresses IPv6 du même /64 partagent le même seau', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  const first = clientIp(
    request({ 'CF-Connecting-IP': '2001:861:3247:5730:b84b:1064:a203:2862' }),
    env,
  );
  const second = clientIp(
    request({ 'CF-Connecting-IP': '2001:861:3247:5730:ffff:aaaa:bbbb:cccc' }),
    env,
  );
  const other = clientIp(
    request({ 'CF-Connecting-IP': '2001:861:3247:5731::1' }),
    env,
  );
  assert.equal(first, second);
  assert.equal(first, '2001:861:3247:5730::/64');
  assert.notEqual(first, other);
});

test('les formes compressées du même /64 donnent la même clé', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  const long = clientIp(
    request({ 'CF-Connecting-IP': '2001:0db8:0000:0000:0000:0000:0000:0001' }),
    env,
  );
  const short = clientIp(request({ 'CF-Connecting-IP': '2001:db8::1' }), env);
  assert.equal(long, short);
  assert.equal(short, '2001:db8:0:0::/64');
});

test('une adresse IPv4 garde sa valeur entière', () => {
  const env = { TRUST_PROXY: 'true' } as never;
  assert.equal(
    clientIp(request({ 'CF-Connecting-IP': '198.51.100.4' }), env),
    '198.51.100.4',
  );
});

function freshEnv(extra: Record<string, string> = {}) {
  return { DB: memoryD1(), APP_ORIGIN: 'http://localhost', ...extra } as never;
}

function postWith(
  env: never,
  path: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
}

function post(env: never, path: string, body: unknown, ip: string): Promise<Response> {
  return postWith(env, path, body, { 'X-Forwarded-For': ip });
}

test('l’inscription reste limitée quand X-Forwarded-For change', async () => {
  const env = freshEnv();
  for (let i = 0; i < 10; i += 1) {
    const response = await post(env, '/api/auth/signup', {
      email: `inscrit${i}@test.fr`,
      password: 'motdepasse1',
    }, `203.0.113.${i + 1}`);
    assert.equal(response.status, 200, `inscription ${i + 1}`);
  }
  const blocked = await post(env, '/api/auth/signup', {
    email: 'inscrit10@test.fr',
    password: 'motdepasse1',
  }, '198.51.100.99');
  assert.equal(blocked.status, 429);
});

test('la connexion reste limitée quand X-Forwarded-For change', async () => {
  const env = freshEnv();
  for (let i = 0; i < 20; i += 1) {
    const response = await post(env, '/api/auth/login', {
      email: `inconnu${i}@test.fr`,
      password: 'motdepasse1',
    }, `203.0.113.${i + 1}`);
    assert.equal(response.status, 401, `connexion ${i + 1}`);
  }
  const blocked = await post(env, '/api/auth/login', {
    email: 'inconnu20@test.fr',
    password: 'motdepasse1',
  }, '198.51.100.99');
  assert.equal(blocked.status, 429);
});

test('la demande de réinitialisation reste limitée quand X-Forwarded-For change', async () => {
  const env = freshEnv();
  for (let i = 0; i < 10; i += 1) {
    const response = await post(env, '/api/auth/forgot', {
      email: `absent${i}@test.fr`,
    }, `203.0.113.${i + 1}`);
    assert.equal(response.status, 200, `demande ${i + 1}`);
  }
  const blocked = await post(env, '/api/auth/forgot', {
    email: 'absent10@test.fr',
  }, '198.51.100.99');
  assert.equal(blocked.status, 429);
});

test('un CF-Connecting-IP falsifié ne change pas le seau', async () => {
  const env = freshEnv();
  for (let i = 0; i < 10; i += 1) {
    const response = await postWith(env, '/api/auth/signup', {
      email: `falsifie${i}@test.fr`,
      password: 'motdepasse1',
    }, { 'CF-Connecting-IP': `198.51.100.${i + 1}` });
    assert.equal(response.status, 200, `inscription ${i + 1}`);
  }
  const blocked = await postWith(env, '/api/auth/signup', {
    email: 'falsifie10@test.fr',
    password: 'motdepasse1',
  }, { 'CF-Connecting-IP': '192.0.2.50' });
  assert.equal(blocked.status, 429);
});

test('la connexion reste limitée quand l’adresse IPv6 change dans le même /64', async () => {
  const env = freshEnv({ TRUST_PROXY: 'true' });
  for (let i = 0; i < 20; i += 1) {
    const response = await postWith(env, '/api/auth/login', {
      email: `v6-${i}@test.fr`,
      password: 'motdepasse1',
    }, { 'CF-Connecting-IP': `2001:861:3247:5730::${(i + 1).toString(16)}` });
    assert.equal(response.status, 401, `connexion ${i + 1}`);
  }
  const blocked = await postWith(env, '/api/auth/login', {
    email: 'v6-20@test.fr',
    password: 'motdepasse1',
  }, { 'CF-Connecting-IP': '2001:861:3247:5730:dead:beef:cafe:babe' });
  assert.equal(blocked.status, 429);

  const otherPrefix = await postWith(env, '/api/auth/login', {
    email: 'v6-21@test.fr',
    password: 'motdepasse1',
  }, { 'CF-Connecting-IP': '2001:861:3247:5731::1' });
  assert.equal(otherPrefix.status, 401);
});

test('la demande de réinitialisation est limitée par adresse e-mail', async () => {
  const env = freshEnv({ TRUST_PROXY: 'true' });
  for (let i = 0; i < 10; i += 1) {
    const response = await postWith(env, '/api/auth/forgot', {
      email: 'inonde@test.fr',
    }, { 'CF-Connecting-IP': `203.0.113.${i + 1}` });
    assert.equal(response.status, 200, `demande ${i + 1}`);
  }
  const blocked = await postWith(env, '/api/auth/forgot', {
    email: 'inonde@test.fr',
  }, { 'CF-Connecting-IP': '203.0.113.99' });
  assert.equal(blocked.status, 429);

  // Une autre adresse garde son propre seau.
  const autre = await postWith(env, '/api/auth/forgot', {
    email: 'autre@test.fr',
  }, { 'CF-Connecting-IP': '203.0.113.99' });
  assert.equal(autre.status, 200);
});
