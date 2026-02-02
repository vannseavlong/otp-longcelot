
import test from 'node:test';
import assert from 'node:assert';
import { AuthService } from '../dist/core/auth.js';
import { KnexStorage } from '../dist/adapters/knexStorage.js';
import Knex from 'knex';

const knex = Knex({
  client: 'sqlite3',
  connection: {
    filename: ':memory:',
  },
  useNullAsDefault: true,
});

test('AuthService', async (t) => {
  const storage = new KnexStorage();
  storage.knex = knex;
  const authService = new AuthService(storage);
  let user;
  let challengeId;
  let otp;
  let refreshToken;

  t.before(async () => {
    await knex.migrate.latest({ directory: './migrations' });
  });

  await t.test('register and login', async () => {
    user = await authService.register('test@example.com', 'testuser', 'password');
    assert.ok(user, 'user should be created');
    const result = await authService.validatePasswordAndSendLoginOTP('test@example.com', 'password');
    assert.ok(result, 'login should be successful');
    challengeId = result.requestId;
    otp = result.otp;
  });

  await t.test('verifyOTP should return token and refreshToken', async () => {
    const result = await authService.verifyOTP(challengeId, otp);
    assert.ok(result, 'verifyOTP should be successful');
    assert.ok(result.token, 'token should be returned');
    assert.ok(result.refreshToken, 'refreshToken should be returned');
    refreshToken = result.refreshToken;
  });

  await t.test('refreshToken should return a new token', async () => {
    const result = await authService.refreshToken(refreshToken);
    assert.ok(result, 'refreshToken should be successful');
    assert.ok(result.token, 'new token should be returned');
  });

  await t.test('refreshToken should fail with invalid token', async () => {
    const result = await authService.refreshToken('invalid-token');
    assert.strictEqual(result, null, 'should return null for invalid token');
  });

  t.after(async () => {
    await knex.destroy();
  });
});

