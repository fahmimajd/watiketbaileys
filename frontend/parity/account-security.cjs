const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');

async function main() {
  assert.ok(/^lawets1_[a-f0-9]{20}$/.test(process.env.DB_NAME || '') &&
    process.env.DB_USER === process.env.DB_NAME && process.env.DB_HOST === '127.0.0.1' &&
    process.env.DB_PORT === '13306' && process.env.DB_DIALECT === 'mysql' &&
    process.env.NODE_ENV === 'test' && !process.env.SENTRY_DSN && process.env.LAWET_TEST_DIST, 'disposable test configuration required');
  const backend = createRequire(resolve(__dirname, '../../backend/package.json'));
  const load = path => backend(resolve(process.env.LAWET_TEST_DIST, path));
  const db = load('database').default;
  const app = load('app').default;
  const { initIO } = load('libs/socket');
  const createUser = load('services/UserServices/CreateUserService').default;
  const User = load('models/User').default;
  const Setting = load('models/Setting').default;
  const http = createServer(app);
  const io = initIO(http);
  const fixture = () => ({
    name: 'Fixture account',
    email: `${randomBytes(12).toString('hex')}@fixture.invalid`,
    password: randomBytes(16).toString('hex')
  });
  const accounts = [];
  try {
    const created = await createUser(fixture());
    accounts.push(created.id);
    const stored = await User.findByPk(created.id);
    assert.ok(stored?.profile === 'user', 'omitting a role must persist an operator account');
    const admin = await createUser({ ...fixture(), profile: 'admin' });
    accounts.push(admin.id);
    assert.ok((await User.findByPk(admin.id))?.profile === 'admin', 'explicit administration provisioning must remain possible');
    console.log('PASS: omitted role persists as operator; explicit admin provisioning works');
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const signup = data => fetch(`http://127.0.0.1:${http.address().port}/auth/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data)
    });
    const previous = await Setting.findByPk('userCreation', { raw: true });
    try {
      await Setting.upsert({ key: 'userCreation', value: 'disabled' });
      const setting = await Setting.findByPk('userCreation');
      for (const value of ['disabled', 'unexpected', null]) {
        if (value === null) await setting.destroy();
        else await setting.update({ value });
        const data = fixture();
        assert.equal((await signup(data)).status, 403, 'signup requires explicit opt-in');
        assert.equal(await User.count({ where: { email: data.email } }), 0, 'disabled signup has no side effects');
      }
      await Setting.create({ key: 'userCreation', value: 'enabled' });
      const data = fixture();
      assert.equal((await signup(data)).status, 200, 'enabled signup accepts an operator registration');
      const registered = await User.findOne({ where: { email: data.email } });
      assert.equal(registered?.profile, 'user');
      accounts.push(registered.id);
      console.log('PASS: signup denied when disabled, missing or unknown; enabled signup persists an operator');
    } finally {
      if (previous) await Setting.upsert(previous);
      else await Setting.destroy({ where: { key: 'userCreation' } });
    }
  } finally {
    await new Promise(done => io.close(done));
    await User.destroy({ where: { id: accounts } });
    await db.close();
  }
}

main().catch(error => {
  console.error(error.code === 'ERR_ASSERTION' ? `FAIL: ${error.message.split('\n')[0]}` : 'FAIL: account security check could not run');
  process.exitCode = 1;
});
