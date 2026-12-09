// X-Forwarded-For était lu sans condition : un client pouvait changer d'IP à
// chaque requête et contourner les limites d'inscription, de connexion et de
// mot de passe oublié. Ces tests figent la lecture de l'IP et les limites.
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
  assert.equal(clientIp(request({ 'X-Forwarded-For': '203.0.113.7, 10.0.0.1' }), env), '203.0.113.7');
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

function freshEnv() {
  return { DB: memoryD1(), APP_ORIGIN: 'http://localhost' } as never;
}

function post(env: never, path: string, body: unknown, ip: string): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost',
        'Content-Type': 'application/json',
        'X-Forwarded-For': ip,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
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
