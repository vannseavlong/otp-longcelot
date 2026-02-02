import test from 'node:test';
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import Knex from 'knex';

import { RecoveryService } from '../dist/services/recoveryService.js';

const knex = Knex({
  client: 'sqlite3',
  connection: {
    filename: ':memory:',
  },
  useNullAsDefault: true,
});

test('RecoveryService.consume finds matching code and marks used', async (t) => {
  t.before(async () => {
    await knex.migrate.latest({ directory: './migrations' });
  });

  const code = 'RC-ABCD-EFGH';
  const hash = bcrypt.hashSync(code, 12);
  const fakeRow = { id: 7, code_hash: hash };

  let consumed = false;
  const storage = {
    consumeRecoveryCode: async (user_id, code_hash) => {
      consumed = true;
      assert.strictEqual(code_hash, hash);
      return true;
    },
    addRecoveryCodes: async () => {}
  };

  const service = new RecoveryService(storage, knex, async (user_id) => [fakeRow]);
  const ok = await service.consume(1, code);
  assert.ok(ok === true);
  assert.ok(consumed, 'consumeRecoveryCode called');

  t.after(async () => {
    await knex.destroy();
  });
});
