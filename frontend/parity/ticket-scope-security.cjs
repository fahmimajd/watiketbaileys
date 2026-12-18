const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const { mkdir, readFile, writeFile, unlink } = require('node:fs/promises');
const { dirname, join, resolve, sep } = require('node:path');

async function main() {
  const env = process.env;
  assert.ok(/^lawets1_[a-f0-9]{20}$/.test(env.DB_NAME || '') &&
    env.DB_USER === env.DB_NAME && env.DB_HOST === '127.0.0.1' &&
    env.DB_PORT === '13306' && env.DB_DIALECT === 'mysql' &&
    env.NODE_ENV === 'test', 'disposable test configuration required');
  const backend = createRequire(resolve(__dirname, '../../backend/package.json'));
  assert.ok(env.LAWET_TEST_DIST, 'external build required');
  const dist = resolve(env.LAWET_TEST_DIST);
  const [browserBuild, browserOutput] = process.argv.slice(2);
  assert.equal(Boolean(browserBuild), Boolean(browserOutput));
  const load = path => backend(resolve(dist, path)).default;
  const db = load('database');
  const Contact = load('models/Contact');
  const Message = load('models/Message');
  const Queue = load('models/Queue');
  const Ticket = load('models/Ticket');
  const User = load('models/User');
  const Whatsapp = load('models/Whatsapp');
  const listTickets = load('services/TicketServices/ListTicketsService');
  const updateTicket = load('services/TicketServices/UpdateTicketService');
  const showTicket = load('services/TicketServices/ShowTicketService');
  const createTicket = load('services/TicketServices/CreateTicketService');
  const findOrCreateTicket = load('services/TicketServices/FindOrCreateTicketService');
  const { index: transcript } = backend(resolve(dist, 'controllers/MessageController'));
  const { loadTicketActor } = backend(resolve(dist, 'services/TicketServices/TicketAccess'));
  const { initIO, publishMessageEvent } = backend(resolve(dist, 'libs/socket'));
  const createMessage = load('services/MessageServices/CreateMessageService');
  const directory = backend(resolve(dist, 'controllers/UserController'));
  const queues = backend(resolve(dist, 'controllers/QueueController'));
  const dashboard = backend(resolve(dist, 'controllers/DashboardController'));
  const connections = backend(resolve(dist, 'controllers/WhatsAppController'));
  const { requestPairing, publishConnectionStatus } = backend(resolve(dist, 'services/WhatsappService/ConnectionEvents'));
  const app = load('app');
  const upload = load('config/upload');
  assert.equal(resolve(upload.directory), join(dirname(dist), 'public'));
  const repo = resolve(__dirname, '../..');
  assert.ok(!resolve(upload.directory).toLowerCase().startsWith(`${repo.toLowerCase()}${sep}`));
  const { io: connect } = require('socket.io-client');
  const server = createServer(app);
  const io = initIO(server);
  const clients = [];
  const fixture = { ticketIds: [], contactIds: [], userIds: [], queueIds: [], whatsappId: null, media: [] };
  try {
    const marker = Date.now().toString(36);
    const account = async (name, profile) => {
      const user = await User.create({ name, email: `${marker}-${name}@fixture.invalid`, password: 'fixture-only', profile });
      fixture.userIds.push(user.id);
      return user;
    };
    const queue = async (name, color) => {
      const record = await Queue.create({ name: `${marker}-${name}`, color });
      fixture.queueIds.push(record.id);
      return record;
    };
    const first = await queue('first', '#671afe');
    const second = await queue('second', '#671afd');
    const owner = await account('owner', 'user');
    const teammate = await account('teammate', 'user');
    const other = await account('other', 'user');
    const noQueue = await account('intake', 'user');
    const admin = await account('admin', 'admin');
    const secondAdmin = await account('second-admin', 'admin');
    await owner.$set('queues', [first]);
    await teammate.$set('queues', [first]);
    await other.$set('queues', [second]);
    const whatsapp = await Whatsapp.create({ name: `${marker}-channel`, status: 'DISCONNECTED', session: 'synthetic-private-state' });
    fixture.whatsappId = whatsapp.id;
    await whatsapp.$set('queues', [first]);
    const ticket = async (status, userId, queueId) => {
      const contact = await Contact.create({ name: `Synthetic ${marker}`, number: `${marker}${fixture.contactIds.length}` });
      fixture.contactIds.push(contact.id);
      const record = await Ticket.create({ contactId: contact.id, whatsappId: whatsapp.id, status, userId, queueId, unreadMessages: 1 });
      fixture.ticketIds.push(record.id);
      return record.id;
    };
    const mine = await ticket('open', owner.id, first.id);
    const teammateOpen = await ticket('open', teammate.id, first.id);
    const pending = await ticket('pending', null, first.id);
    const assignedPending = await ticket('pending', teammate.id, first.id);
    const intake = await ticket('pending', null, null);
    const archive = await ticket('closed', teammate.id, first.id);
    const otherQueue = await ticket('pending', null, second.id);
    const legacyOpen = await ticket('open', null, first.id);
    for (const ticketId of fixture.ticketIds) {
      await Message.create({ id: `${marker}-${ticketId}`, body: `Synthetic ${marker}`, ticketId });
    }
    const sorted = ids => ids.sort((a, b) => a - b);
    const expectVisible = async (user, params, ids, label) => {
      const result = await listTickets({ userId: String(user.id), showAll: 'true', queueIds: [], ...params });
      assert.deepEqual(sorted(result.tickets.map(row => row.id)), sorted(ids), label);
      assert.equal(result.count, ids.length, `${label}: filtered count`);
    };
    await expectVisible(owner, {}, [mine, pending, intake, archive], 'operator ticket scope');
    await expectVisible(teammate, {}, [teammateOpen, pending, assignedPending, intake, archive], 'same queue, different owner');
    await expectVisible(other, {}, [intake, otherQueue], 'other queue');
    await expectVisible(noQueue, {}, [intake], 'queue-less intake only');
    await expectVisible(admin, {}, [...fixture.ticketIds], 'administrator scope');
    await expectVisible(owner, { status: 'open' }, [mine], 'open excludes unowned legacy tickets');
    await expectVisible(admin, { status: 'open' }, [mine, teammateOpen, legacyOpen], 'administrator can manage unowned legacy open');
    const date = new Date();
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    await expectVisible(owner, {
      status: 'pending', searchParam: marker, date: day, withUnreadMessages: 'true', queueIds: [first.id]
    }, [pending, intake], 'all filters narrow the same scope');
    for (let i = 0; i < 40; i++) {
      await Message.create({ id: `${marker}-repeat-${i}`, body: `Synthetic ${marker}`, ticketId: mine });
    }
    await expectVisible(owner, { searchParam: marker }, [mine, pending, intake, archive], 'pages count matching tickets, not messages');
    console.log('PASS: ticket list and counts agree with owner, team archive, intake, legacy and composed filter rules');

    const actor = await loadTicketActor(owner.id);
    assert.equal((await showTicket(archive, actor)).id, archive);
    await assert.rejects(showTicket(teammateOpen, actor), { statusCode: 404 });
    const archivedRead = await transcript({ params: { ticketId: String(archive) }, query: {}, user: owner }, { json: data => data });
    assert.deepEqual(archivedRead.messages.map(message => message.id), [`${marker}-${archive}`]);
    assert.equal((await Message.findByPk(`${marker}-${archive}`)).read, false);
    assert.equal((await Ticket.findByPk(archive)).unreadMessages, 1);
    await assert.rejects(transcript({ params: { ticketId: String(teammateOpen) }, query: {}, user: owner }), { statusCode: 404 });

    await owner.$set('whatsapp', whatsapp);
    const reusable = await ticket('closed', teammate.id, first.id);
    const { contactId } = await Ticket.findByPk(reusable);
    assert.equal((await createTicket({ contactId, status: 'open', userId: owner.id, actorId: owner.id })).ticket.id, reusable);

    const update = (user, ticketId, ticketData) => updateTicket({ ticketId, ticketData, actorId: user.id });
    const claim = (user, id) => update(user, id, { status: 'open', userId: user.id });
    for (const [id, label] of [[pending, 'pending claim'], [archive, 'archive reopen']]) {
      const results = await Promise.allSettled([claim(owner, id), claim(teammate, id)]);
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 1, `${label}: exactly one winner`);
      const winner = results[0].status === 'fulfilled' ? owner : teammate;
      const row = await Ticket.findByPk(id);
      assert.equal(row.userId, winner.id, `${label}: assignment matches winning claim`);
      assert.equal(row.status, 'open');
      assert.equal(row.queueId, first.id);
    }
    const routed = await ticket('pending', null, null);
    await claim(owner, routed);
    const { ticket: assigned } = await update(owner, routed, { queueId: first.id });
    assert.deepEqual([assigned.status, assigned.userId, assigned.queueId], ['open', owner.id, first.id]);
    const unroutedArchive = await ticket('closed', owner.id, null);
    await assert.rejects(claim(teammate, unroutedArchive), { statusCode: 404 });
    const { ticket: reopened } = await claim(owner, unroutedArchive).catch(error => {
      assert.fail(`owner can reopen their queue-less archive in place (${error.message})`);
    });
    assert.deepEqual([reopened.status, reopened.userId, reopened.queueId], ['open', owner.id, null], 'owner can reopen their queue-less archive in place');
    const recentUnrouted = await ticket('closed', owner.id, null);
    const recentContact = (await Ticket.findByPk(recentUnrouted)).contactId;
    const { ticket: recentReopened } = await createTicket({ contactId: recentContact, status: 'open', userId: owner.id, actorId: owner.id });
    assert.deepEqual([recentReopened.id, recentReopened.userId, recentReopened.queueId], [recentUnrouted, owner.id, null], 'recent create reuses the owner’s queue-less archive');
    const implicitHandoff = await ticket('open', owner.id, first.id);
    const { ticket: droppedAssignment } = await update(owner, implicitHandoff, { queueId: second.id });
    assert.deepEqual([droppedAssignment.status, droppedAssignment.userId, droppedAssignment.queueId], ['pending', null, second.id], 'handoff without a recipient returns to Pending');
    const adminClaim = await ticket('pending', null, first.id);
    await assert.rejects(claim(admin, adminClaim), { statusCode: 400 });
    await teammate.$set('queues', []);
    try {
      assert.equal((await showTicket(assignedPending, await loadTicketActor(teammate.id))).id, assignedPending);
      await assert.rejects(claim(teammate, assignedPending), { statusCode: 403 });
      assert.equal((await Ticket.findByPk(assignedPending)).status, 'pending');
    } finally {
      await teammate.$set('queues', [first]);
    }
    const staleMembership = await ticket('closed', teammate.id, first.id);
    const { contactId: staleContact } = await Ticket.findByPk(staleMembership);
    const afterLockedChange = async (Model, id, change, work, expectedError, label) => {
      const entered = Promise.withResolvers();
      const holder = await db.transaction();
      const row = await Model.findByPk(id, { transaction: holder, lock: holder.LOCK.UPDATE });
      const find = Model.findByPk;
      Model.findByPk = function(key, options) {
        if (Number(key) === id && options?.lock && options.transaction !== holder) entered.resolve();
        return find.call(this, key, options);
      };
      const checked = assert.rejects(work(), expectedError, label);
      try {
        await Promise.race([entered.promise, checked.then(() => assert.fail(`${label}: mutation did not reach the lock`))]);
        await change(row, holder);
        await holder.commit();
      } finally {
        Model.findByPk = find;
        if (!holder.finished) await holder.rollback();
        await checked;
      }
    };
    const removeOwner = (row, transaction) => row.$set('queues', [], { transaction });
    try {
      await afterLockedChange(User, owner.id, removeOwner, () => claim(owner, staleMembership), { statusCode: 404 }, 'claim sees committed membership removal');
      await owner.$set('queues', [first]);
      await afterLockedChange(User, owner.id, removeOwner, () => createTicket({ contactId: staleContact, status: 'open', userId: owner.id, actorId: owner.id }), { statusCode: 403 }, 'create sees committed membership removal');
    } finally {
      await owner.$set('queues', [first]);
    }
    const removing = await account('membership-removal', 'user');
    await removing.$set('queues', [second]);
    await afterLockedChange(User, removing.id, removeOwner, () => update(owner, mine, { userId: removing.id, queueId: second.id }), { statusCode: 400 }, 'handoff sees committed recipient membership removal');
    await afterLockedChange(User, removing.id, (row, transaction) => row.destroy({ transaction }), () => update(owner, mine, { userId: removing.id }), { statusCode: 400 }, 'handoff does not assign a deleted user');
    const disappearing = await queue('disappearing', '#671afc');
    await afterLockedChange(Queue, disappearing.id, (row, transaction) => row.destroy({ transaction }), () => update(owner, mine, { queueId: disappearing.id }), { statusCode: 404 }, 'handoff does not target a deleted queue');
    assert.equal((await Ticket.findByPk(mine)).userId, owner.id, 'rejected concurrent handoffs leave ownership untouched');
    assert.equal((await Ticket.findByPk(staleMembership)).status, 'closed');
    await assert.rejects(update(teammate, mine, { status: 'closed' }), { statusCode: 404 });
    await assert.rejects(update(owner, mine, { userId: teammate.id, queueId: second.id }), { statusCode: 400 });
    assert.equal((await Ticket.findByPk(mine)).queueId, first.id, 'invalid handoff does not move the ticket');
    await update(owner, mine, { userId: other.id, queueId: second.id });
    await assert.rejects(update(owner, mine, { status: 'closed' }), { statusCode: 404 });
    assert.equal((await Ticket.findByPk(mine)).userId, other.id, 'valid cross-queue handoff assigns the recipient');
    console.log('PASS: claims/reopens serialize and handoffs enforce destination membership');
    const returned = await update(teammate, teammateOpen, { status: 'pending', userId: null });
    assert.deepEqual([returned.ticket.status, returned.ticket.userId, returned.ticket.queueId], ['pending', null, first.id]);
    const unassigned = await update(other, mine, { queueId: first.id, userId: null });
    assert.deepEqual([unassigned.ticket.status, unassigned.ticket.userId, unassigned.ticket.queueId], ['pending', null, first.id]);
    await update(owner, reusable, { status: 'closed', userId: owner.id });
    assert.equal((await Ticket.findByPk(reusable)).status, 'closed');
    await assert.rejects(update(owner, legacyOpen, { status: 'closed', userId: null }), { statusCode: 404 });
    assert.equal((await Ticket.findByPk(legacyOpen)).status, 'open');
    const { ticket: closedLegacy } = await update(admin, legacyOpen, { status: 'closed' });
    assert.equal(closedLegacy.userId, null);
    const adminResolve = await ticket('open', teammate.id, first.id);
    await update(admin, adminResolve, { status: 'closed' });
    assert.equal((await Ticket.findByPk(adminResolve)).userId, teammate.id);
    assert.equal((await Ticket.findByPk(legacyOpen)).status, 'closed');
    console.log('PASS: scoped reads, archive reuse, Return, and maintenance close boundaries');
    const reply = { status: () => reply, json: data => data };
    const operator = { user: owner, query: { searchParam: 'other' }, params: { userId: String(teammate.id) } };
    await assert.rejects(directory.show(operator, reply), { statusCode: 404 });
    const { users } = await directory.index(operator, reply);
    assert.deepEqual(JSON.parse(JSON.stringify(users)), [{ id: other.id, name: other.name, queues: [{ id: second.id, name: second.name }] }]);
    const queueList = JSON.parse(JSON.stringify(await queues.index(operator, reply)));
    assert.equal(queueList.find(row => row.id === second.id).name, second.name);
    for (const row of queueList) assert.deepEqual(Object.keys(row).sort(), ['color', 'id', 'name']);
    assert.deepEqual((await dashboard.metrics(operator, reply)).operators.map(row => row.id), [owner.id]);
    assert.deepEqual((await connections.index(operator, reply)).map(row => row.id), [whatsapp.id]);
    assert.deepEqual(await connections.index({ user: other }, reply), []);
    const adminConnection = await connections.show({ user: admin, params: { whatsappId: String(whatsapp.id) } }, reply);
    assert.ok(adminConnection.queues.some(queue => queue.id === first.id));
    assert.ok(!('qrcode' in adminConnection) && !('session' in adminConnection));
    console.log('PASS: directory, queue and dashboard operator projections');

    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${server.address().port}`;
    const avatar = async () => {
      const response = await fetch(`${url}/public/default-avatar.png`);
      assert.equal(response.status, 200, 'default avatar works without a media volume');
      assert.match(response.headers.get('content-type'), /^image\/png/);
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      return bytes;
    };
    const defaultAvatar = await avatar();
    const tokens = new Map(await Promise.all([owner, teammate, other, noQueue, admin, secondAdmin].map(async user => {
      const response = await fetch(`${url}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, password: 'fixture-only' }), signal: AbortSignal.timeout(5000)
      });
      assert.equal(response.status, 200, 'fixture user login');
      return [user.id, (await response.json()).token];
    })));
    const access = user => tokens.get(user.id);
    const media = `${marker}-transcript.txt`;
    const mediaTicket = await ticket('open', owner.id, first.id);
    const mediaPath = resolve(upload.directory, media);
    await mkdir(upload.directory, { recursive: true });
    const reserved = resolve(upload.directory, 'default-avatar.png');
    await writeFile(reserved, 'synthetic collision sentinel', { flag: 'wx' });
    fixture.media.push(reserved);
    assert.deepEqual(await avatar(), defaultAvatar, 'public avatar never serves a colliding upload');
    console.log('PASS: fresh fallback avatar is independent of private upload storage');
    await writeFile(mediaPath, 'synthetic transcript file', { flag: 'wx' });
    fixture.media.push(mediaPath);
    await Message.create({ id: `${marker}-media`, ticketId: mediaTicket, body: media, mediaUrl: media });
    const ownerMedia = await fetch(`${url}/public/${media}`, { headers: { Cookie: `mediaAccess=${access(owner)}`, Range: 'bytes=0-8' } });
    assert.equal(ownerMedia.status, 206);
    assert.equal(await ownerMedia.text(), 'synthetic');
    assert.match(ownerMedia.headers.get('content-type'), /^text\/plain/);
    assert.equal(ownerMedia.headers.get('cache-control'), 'private, no-store');
    const adminMedia = await fetch(`${url}/public/${media}`, { headers: { Authorization: `Bearer ${access(admin)}` } });
    assert.equal(adminMedia.status, 200);
    assert.equal(await adminMedia.text(), 'synthetic transcript file');
    const teammateMedia = await fetch(`${url}/public/${media}`, { headers: { Cookie: `mediaAccess=${access(teammate)}` } });
    assert.equal(teammateMedia.status, 404);
    await teammateMedia.text();
    await update(owner, mediaTicket, { queueId: second.id, userId: other.id });
    const revokedMedia = await fetch(`${url}/public/${media}`, { headers: { Cookie: `mediaAccess=${access(owner)}` } });
    assert.equal(revokedMedia.status, 404);
    await revokedMedia.text();
    console.log('PASS: ticket media uses current scope and preserves authenticated range and download');
    if (browserBuild) {
      const { privateMediaFiles, verifyNativeMedia } = await import('./native-private-media.mjs');
      const nativeTicket = await ticket('open', owner.id, first.id);
      const files = {};
      for (const name of privateMediaFiles) {
        const stored = `${marker}-${name}`;
        const path = resolve(upload.directory, stored);
        const bytes = await readFile(resolve(repo, 'docs/redesign/phase-3a/fixtures', name));
        await writeFile(path, bytes, { flag: 'wx' });
        fixture.media.push(path);
        await Message.create({ id: stored, ticketId: nativeTicket, body: name, mediaUrl: stored });
        files[name] = { path: `/public/${stored}`, bytes };
      }
      await verifyNativeMedia({ app, frontendOrigin: env.FRONTEND_URL, build: browserBuild, output: browserOutput,
        login: { email: owner.email, password: 'fixture-only' }, files,
        handoff: () => update(owner, nativeTicket, { queueId: second.id, userId: other.id }) });
      console.log('PASS: browser-issued media cookie, native image/audio/video and document, range and handoff');
    }
    const request = async (user, method, path, body) => {
      const response = await fetch(`${url}${path}`, { method, headers: {
        Authorization: `Bearer ${access(user)}`, ...(body && { 'Content-Type': 'application/json' })
      }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(3000) });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : undefined };
    };
    const formerMember = await account('former-member', 'user');
    await formerMember.$set('queues', [first]);
    const overdue = await ticket('open', formerMember.id, first.id);
    await formerMember.$set('queues', []);
    const close = { status: 'closed', userId: formerMember.id };
    assert.deepEqual(await request(admin, 'PUT', `/tickets/${overdue}`, { ...close, queueId: second.id }),
      { status: 400, body: { error: 'ERR_INVALID_TICKET_ASSIGNEE' } }, 'moving the retained owner still requires destination membership');
    assert.deepEqual(await request(admin, 'PUT', `/tickets/${overdue}`, { ...close, userId: other.id }),
      { status: 400, body: { error: 'ERR_INVALID_TICKET_ASSIGNEE' } }, 'changing the owner still requires queue membership');
    const maintained = await request(admin, 'PUT', `/tickets/${overdue}`, close);
    assert.equal(maintained.status, 200, 'maintenance can echo the unchanged owner after queue membership removal');
    assert.deepEqual([maintained.body.status, maintained.body.userId, maintained.body.queueId], ['closed', formerMember.id, first.id]);
    console.log('PASS: administrator maintenance retains the owner without bypassing reassignment checks');
    const deletedOwner = await account('deleted-owner', 'user');
    const oldArchive = await ticket('closed', deletedOwner.id, first.id);
    const oldInbound = await ticket('closed', deletedOwner.id, first.id);
    const ownedOpen = await ticket('open', deletedOwner.id, first.id);
    await db.getQueryInterface().bulkUpdate('Tickets', { updatedAt: new Date('2020-01-01T00:00:00Z') }, { id: [oldArchive, oldInbound] });
    const staleDate = (await Ticket.findByPk(oldArchive)).updatedAt.getTime();
    assert(staleDate < Date.now() - 3_600_000, 'fixture archive predates reuse window');
    await load('services/UserServices/DeleteUserService')(deletedOwner.id);
    const archived = await Ticket.findByPk(oldArchive);
    assert.deepEqual([archived.status, archived.userId, archived.updatedAt.getTime()], ['closed', null, staleDate],
      'clearing the owner preserves a closed ticket’s age');
    const released = await Ticket.findByPk(ownedOpen);
    assert.deepEqual([released.status, released.userId], ['pending', null]);
    const archiveContactId = archived.contactId;
    const creation = { contactId: archiveContactId, status: 'open' };
    assert.deepEqual(await request(owner, 'POST', '/tickets', { ...creation, userId: deletedOwner.id }),
      { status: 403, body: { error: 'ERR_NO_PERMISSION' } });
    assert.deepEqual(await request(admin, 'POST', '/tickets', { ...creation, userId: deletedOwner.id }),
      { status: 400, body: { error: 'ERR_INVALID_TICKET_ASSIGNEE' } });
    assert.equal((await request(owner, 'GET', '/tickets')).status, 200, 'invalid assignment leaves caller session usable');
    assert.equal((await request(admin, 'GET', '/tickets')).status, 200, 'missing assignee leaves admin session usable');

    const replacement = await Whatsapp.create({ name: `${marker}-replacement`, status: 'DISCONNECTED' });
    try {
      await afterLockedChange(User, owner.id, (row, transaction) => row.update({ whatsappId: replacement.id }, { transaction }),
        () => createTicket({ ...creation, userId: owner.id, actorId: owner.id }),
        { statusCode: 409 }, 'create rejects a connection reassignment committed while waiting on account');
      assert.equal(await Ticket.count({ where: { contactId: archiveContactId } }), 1, 'no ticket written against stale assignment');
    } finally {
      await owner.reload();
      await owner.$set('whatsapp', whatsapp);
      await replacement.destroy();
    }
    const created = await request(owner, 'POST', '/tickets', { ...creation, userId: owner.id });
    if (created.status === 200) fixture.ticketIds.push(created.body.id);
    assert.equal(created.status, 200);
    assert.notEqual(created.body.id, oldArchive, 'manual creation does not reopen the old archive');
    const inboundContactId = (await Ticket.findByPk(oldInbound)).contactId;
    const newInbound = await findOrCreateTicket(await Contact.findByPk(inboundContactId), whatsapp.id, 1);
    fixture.ticketIds.push(newInbound.id);
    assert.notEqual(newInbound.id, oldInbound, 'inbound creation does not reopen the old archive');
    console.log('PASS: create authorization, current connection assignment, and archive age after owner deletion');

    const lowerArchive = await ticket('closed', other.id, second.id);
    const tiedContact = await Contact.findByPk((await Ticket.findByPk(lowerArchive)).contactId);
    const higherArchive = await Ticket.create({ contactId: tiedContact.id, whatsappId: whatsapp.id,
      status: 'closed', userId: owner.id, queueId: first.id, unreadMessages: 1 });
    fixture.ticketIds.push(higherArchive.id);
    const tiedAt = new Date();
    const resetArchive = (id, values) => db.getQueryInterface().bulkUpdate('Tickets',
      { ...values, updatedAt: tiedAt }, { id });
    await resetArchive([lowerArchive, higherArchive.id], {});
    const manualTie = await createTicket({ contactId: tiedContact.id, status: 'open', userId: owner.id, actorId: owner.id });
    assert.deepEqual([manualTie.ticket.id, manualTie.ticket.status, manualTie.ticket.userId, manualTie.ticket.queueId],
      [higherArchive.id, 'open', owner.id, first.id], 'manual reuse selects the higher-ID tied archive');
    await resetArchive(higherArchive.id, { status: 'closed', unreadMessages: 1 });
    const inboundTie = await findOrCreateTicket(tiedContact, whatsapp.id, 2);
    assert.deepEqual([inboundTie.id, inboundTie.status, inboundTie.userId, inboundTie.queueId, inboundTie.unreadMessages],
      [manualTie.ticket.id, 'pending', null, first.id, 2], 'inbound reuse selects the same higher-ID tied archive');
    const untouchedArchive = await Ticket.findByPk(lowerArchive);
    assert.deepEqual([untouchedArchive.status, untouchedArchive.userId, untouchedArchive.queueId, untouchedArchive.unreadMessages],
      ['closed', other.id, second.id, 1], 'the lower-ID archive keeps its routing and unread count');
    console.log('PASS: manual and inbound reuse choose the same highest-ID archive at a tied timestamp');

    const transport = backend(resolve(dist, 'libs/wbot-baileys'));
    const delays = backend(resolve(dist, 'helpers/antiBan'));
    const { getWbot } = transport;
    const { randomDelay, simulateTyping } = delays;
    const effects = [];
    let blockedDelay;
    let blockedSend;
    transport.getWbot = id => {
      assert.equal(id, whatsapp.id);
      return {
        readMessages: async keys => { effects.push({ keys }); },
        sendMessage: async (jid, { text }, options) => {
          effects.push({ jid, text, quoted: options.quoted?.key.id });
          if (blockedSend) { blockedSend.enter(); await blockedSend.release; }
        },
      };
    };
    delays.simulateTyping = async () => {};
    delays.randomDelay = () => {
      const gate = blockedDelay;
      if (!gate) return Promise.resolve();
      blockedDelay = undefined;
      gate.enter();
      return gate.release;
    };
    const gate = () => {
      const entrance = Promise.withResolvers(), release = Promise.withResolvers();
      const entered = () => new Promise((done, fail) => {
        const timeout = setTimeout(() => fail(new Error('synthetic transport did not reach the gate')), 2500);
        void entrance.promise.then(() => { clearTimeout(timeout); done(); });
      });
      return { entered, enter: entrance.resolve, release: release.promise, open: release.resolve };
    };
    try {
      const work = await ticket('open', owner.id, first.id);
      const direct = await Ticket.findByPk(work, { include: ['contact'] });
      await Message.create({ id: `${marker}-direct`, body: 'direct inbound', ticketId: work });
      assert.equal((await request(owner, 'POST', `/messages/${work}`, { body: 'owner reply', quotedMsg: { id: `${marker}-direct` } })).status, 200);
      assert.deepEqual(effects.splice(0), [{ jid: `${direct.contact.number}@s.whatsapp.net`, text: 'owner reply', quoted: `${marker}-direct` },
        { keys: [{ id: `${marker}-direct`, remoteJid: `${direct.contact.number}@s.whatsapp.net`, fromMe: false, participant: undefined }] }]);
      assert.equal((await Ticket.findByPk(work)).unreadMessages, 0);
      assert.equal((await Message.findByPk(`${marker}-direct`)).read, true);
      assert.equal((await request(owner, 'POST', `/messages/${work}`, { body: 'wrong quote', quotedMsg: { id: `${marker}-${mine}` } })).status, 400);
      const groupId = await ticket('open', owner.id, first.id);
      const group = await Ticket.findByPk(groupId, { include: ['contact'] });
      await group.update({ isGroup: true });
      await group.contact.update({ isGroup: true });
      await Message.create({ id: `${marker}-group`, body: 'group inbound', ticketId: groupId, contactId: direct.contact.id });
      await Message.create({ id: `${marker}-missing-sender`, body: 'legacy group inbound', ticketId: groupId });
      assert.equal((await request(owner, 'POST', `/messages/${groupId}/read`)).status, 200);
      assert.deepEqual(effects.splice(0), [{ keys: [{ id: `${marker}-group`, remoteJid: `${group.contact.number}@g.us`, fromMe: false,
        participant: `${direct.contact.number}@s.whatsapp.net` }] }]);
      assert.equal((await Message.findByPk(`${marker}-missing-sender`)).read, true);
      await Message.create({ id: `${marker}-group-list`, body: 'group list read', ticketId: groupId, contactId: direct.contact.id });
      assert.equal((await request(owner, 'GET', `/messages/${groupId}`)).status, 200);
      assert.deepEqual(effects.splice(0), [{ keys: [{ id: `${marker}-group-list`, remoteJid: `${group.contact.number}@g.us`, fromMe: false,
        participant: `${direct.contact.number}@s.whatsapp.net` }] }]);
      assert.equal((await Ticket.findByPk(groupId)).unreadMessages, 0);

      const reading = await ticket('open', owner.id, first.id);
      await Ticket.update({ unreadMessages: 0 }, { where: { id: reading } });
      const beforeTransfer = `${marker}-before-transfer`;
      await Message.create({ id: beforeTransfer, body: 'before transfer', ticketId: reading, read: true });
      const page = await request(owner, 'GET', `/messages/${reading}`);
      assert.equal(page.status, 200);
      assert.equal(page.body.count, 1);
      assert.deepEqual(page.body.messages.map(message => message.id), [beforeTransfer]);
      assert.deepEqual(await request(owner, 'PUT', `/tickets/${reading}`, { queueId: second.id, userId: other.id }),
        { status: 200, body: { id: reading } });
      assert.equal((await request(owner, 'GET', `/messages/${reading}`)).status, 404);
      const transferredPage = await request(other, 'GET', `/messages/${reading}`);
      assert.equal(transferredPage.status, 200);
      assert.equal(transferredPage.body.count, 1);
      assert.deepEqual(transferredPage.body.messages.map(message => message.id), [beforeTransfer]);

      const unlinked = await ticket('open', owner.id, first.id);
      await Ticket.update({ whatsappId: null, unreadMessages: 0 }, { where: { id: unlinked } });
      assert.deepEqual(await request(owner, 'POST', `/messages/${unlinked}`, { body: 'waiting for channel assignment' }),
        { status: 409, body: { error: 'ERR_WAPP_NOT_INITIALIZED' } });
      assert.equal((await Ticket.findByPk(unlinked)).whatsappId, null);
      assert.deepEqual(effects, []);

      const preSend = gate();
      blockedDelay = preSend;
      const rejected = request(owner, 'POST', `/messages/${work}`, { body: 'not after transfer' });
      try {
        await preSend.entered();
        const moved = await request(owner, 'PUT', `/tickets/${work}`, { queueId: second.id, userId: other.id });
        assert.deepEqual(moved, { status: 200, body: { id: work } });
      } finally { preSend.open(); }
      assert.equal((await rejected).status, 404);
      assert.equal((await request(owner, 'POST', `/messages/${work}/read`)).status, 404);
      assert.deepEqual(effects, []);

      const send = gate();
      blockedSend = send;
      const otherSend = request(other, 'POST', `/messages/${work}`, { body: 'before return' });
      let returned;
      try {
        await send.entered();
        returned = request(other, 'PUT', `/tickets/${work}`, { status: 'pending', userId: null });
        assert.equal((await Ticket.findByPk(work)).status, 'open');
      } finally { send.open(); blockedSend = undefined; }
      assert.equal((await otherSend).status, 200);
      assert.equal((await returned).status, 200);
      assert.equal((await Ticket.findByPk(work)).lastMessage, 'before return');
      assert.deepEqual(effects.splice(0).map(effect => effect.text), ['before return']);

      await whatsapp.update({ farewellMessage: 'synthetic farewell' });
      assert.equal((await request(owner, 'PUT', `/tickets/${groupId}`, { status: 'closed', userId: owner.id })).status, 200);
      assert.deepEqual(effects.splice(0).map(effect => effect.text), ['synthetic farewell']);
      const closing = await ticket('open', owner.id, first.id);
      const farewell = gate();
      blockedDelay = farewell;
      const closed = request(owner, 'PUT', `/tickets/${closing}`, { status: 'closed', userId: owner.id });
      try {
        await farewell.entered();
        assert.equal((await request(teammate, 'PUT', `/tickets/${closing}`, { status: 'open', userId: teammate.id })).status, 200);
      } finally { farewell.open(); }
      assert.deepEqual(await closed, { status: 200, body: { id: closing } });
      assert.deepEqual(effects, []);
      console.log('PASS: transcript before and after handoff, unlinked ticket send denied, outbound and farewell ordering, scoped quotes, and read receipts');
    } finally {
      Object.assign(transport, { getWbot });
      Object.assign(delays, { randomDelay, simulateTyping });
      await whatsapp.update({ farewellMessage: '' });
    }
    const attach = async (user, notificationOnly = false) => {
      const client = connect(url, {
        auth: { token: access(user) },
        reconnection: false,
        timeout: 2000
      });
      clients.push(client);
      await new Promise((done, fail) => {
        client.once('connect', done);
        client.once('connect_error', fail);
      });
      const events = [];
      client.on('appMessage', (data, targets) => events.push({ data, targets }));
      client.on('ticket', (data, targets) => events.push({ data, targets }));
      client.on('whatsappSession', data => events.push({ status: data.session }));
      client.on('whatsappPairing', pairing => events.push({ pairing }));
      client.emit('joinNotification');
      if (!notificationOnly) {
        client.emit('joinTickets', 'pending');
        client.emit('joinTickets', 'open');
        client.emit('joinChatBox', String(teammateOpen));
      }
      return { client, events };
    };
    const eventually = async (isReady, label) => {
      const until = Date.now() + 1500;
      while (!isReady() && Date.now() < until) await new Promise(done => setTimeout(done, 10));
      assert.ok(isReady(), label);
    };
    const a = await attach(owner);
    const b = await attach(teammate);
    const c = await attach(other);
    await eventually(() => [a, b, c].every(({ client }) => io.sockets.sockets.get(client.id)?.rooms.has('open')) &&
      [a, b].every(({ client }) => io.sockets.sockets.get(client.id)?.rooms.has(String(teammateOpen))), 'authorized room subscriptions settle');
    const write = phase => createMessage({ messageData: { id: `${marker}-${phase}`, ticketId: teammateOpen, body: phase } });
    await write('shared');
    await eventually(() => a.events.length && b.events.length, 'same-queue subscribers receive shared Pending event');
    await claim(owner, teammateOpen);
    await write('owned');
    await eventually(() => a.events.some(({ data }) => data.message?.body === 'owned') &&
      b.events.some(({ data }) => data.action === 'remove'), 'claim updates owner and removes former reader');
    assert.deepEqual(b.events.filter(({ data }) => data.message).map(({ data }) => data.message.body), ['shared']);
    assert.deepEqual(a.events.filter(({ data }) => data.message).map(({ data }) => data.message.body), ['shared', 'owned']);
    const heldMessage = await Message.create({ id: `${marker}-held`, ticketId: teammateOpen, body: 'handoff' });
    heldMessage.setDataValue('ticket', await showTicket(teammateOpen));
    await update(owner, teammateOpen, { queueId: second.id, userId: other.id });
    await publishMessageEvent(heldMessage, 'create');
    await eventually(() => c.events.some(({ data }) => data.message?.body === 'handoff') &&
      a.events.some(({ data, targets }) => data.action === 'remove' && targets.includes(String(teammateOpen))), 'handoff updates destination and exits prior owner');
    assert.deepEqual(c.events.filter(({ data }) => data.message).map(({ data }) => data.message.body), ['handoff']);
    assert.deepEqual(a.events.filter(({ data }) => data.message).map(({ data }) => data.message.body), ['shared', 'owned']);
    assert.deepEqual(a.events.findLast(({ data }) => data.action === 'remove').data, { action: 'remove', ticketId: teammateOpen });
    const handedMessage = c.events.find(({ data }) => data.message?.body === 'handoff').data;
    assert.equal(handedMessage.ticket.userId, other.id);
    assert.ok(!('ticket' in handedMessage.message) && !('greetingMessage' in handedMessage.ticket.queue));
    assert.equal((await request(admin, 'DELETE', `/tickets/${teammateOpen}`)).status, 200);
    await eventually(() => c.events.some(({ data, targets }) => data.action === 'delete' && data.ticketId === teammateOpen && targets.includes('open')), 'deletion removes the destination view');
    a.client.emit('joinTickets', 'closed');
    await eventually(() => io.sockets.sockets.get(a.client.id)?.rooms.has('closed'), 'archive subscription settles');
    const archiveToReuse = await ticket('closed', owner.id, first.id);
    const { contactId: reuseContact } = await Ticket.findByPk(archiveToReuse);
    await teammate.$set('whatsapp', whatsapp);
    const reused = await request(teammate, 'POST', '/tickets', { contactId: reuseContact, userId: teammate.id, status: 'open' });
    assert.equal(reused.body.id, archiveToReuse);
    await eventually(() => a.events.some(({ data, targets }) => data.action === 'remove' && data.ticketId === archiveToReuse && targets.includes('closed')), 'manual reopen removes the previous archive view');
    const inboundArchive = await ticket('closed', owner.id, null);
    const inboundContact = await Contact.findByPk((await Ticket.findByPk(inboundArchive)).contactId);
    await findOrCreateTicket(inboundContact, whatsapp.id, 1);
    await eventually(() => a.events.some(({ data, targets }) => data?.action === 'remove' &&
      data.ticketId === inboundArchive && targets.includes('closed')), 'inbound reopen removes the archive view');
    await eventually(() => c.events.some(({ data, targets }) => data?.ticket?.id === inboundArchive &&
      data.ticket.status === 'pending' && targets.includes('pending')), 'inbound reopen publishes newly visible intake');
    console.log('PASS: ordinary Socket.IO subscriptions deduplicate and follow claim and handoff scope');
    const requester = await attach(admin);
    const observer = await attach(secondAdmin);
    await eventually(() => io.sockets.sockets.get(requester.client.id)?.rooms.has('notification'), 'admin notification subscription settles');
    const searchTicket = await ticket('open', teammate.id, first.id);
    assert.equal((await request(admin, 'PUT', `/tickets/${searchTicket}`, { status: 'closed' })).status, 200);
    await eventually(() => requester.events.some(({ data, targets }) => data?.action === 'archive' && data.ticketId === searchTicket && targets.includes('notification')), 'closing invalidates unread without exposing the archive payload');
    assert(!requester.events.some(({ data, targets }) => data?.ticket?.id === searchTicket && targets.includes('notification')));
    assert.deepEqual(requester.events.find(({ data }) => data?.action === 'archive' && data.ticketId === searchTicket).data, {
      action: 'archive', ticketId: searchTicket, queueId: first.id,
      queue: { id: first.id, name: first.name, color: first.color }, unreadMessages: 0
    });
    assert(!requester.events.some(({ data, targets }) => data?.action === 'remove' && data.ticketId === searchTicket && targets.includes('notification')));
    const searchOnly = await attach(owner, true);
    await eventually(() => io.sockets.sockets.get(searchOnly.client.id)?.rooms.has('notification'), 'search subscription settles');
    assert.deepEqual([...io.sockets.sockets.get(searchOnly.client.id).rooms].sort(), [searchOnly.client.id, 'notification'].sort());
    assert.equal((await request(admin, 'PUT', `/tickets/${searchTicket}`, { queueId: second.id, userId: other.id })).status, 200);
    await eventually(() => searchOnly.events.some(({ data, targets }) => data?.action === 'remove' && data.ticketId === searchTicket && targets.includes('notification')), 'search removes an archive after actual scope loss');
    assert.deepEqual(searchOnly.events.find(({ data }) => data?.ticketId === searchTicket).data, { action: 'remove', ticketId: searchTicket });
    await eventually(() => requester.events.some(({ data, targets }) => data?.action === 'archive' && data.ticketId === searchTicket && data.queueId === second.id && targets.includes('notification')), 'authorized search receives only archive routing metadata');
    const removedQueue = await queue('removed', '#671afb');
    const unroutedByDeletion = await ticket('pending', null, removedQueue.id);
    await load('services/QueueService/DeleteQueueService')(removedQueue.id);
    await eventually(() => c.events.some(({ data, targets }) => data?.ticket?.id === unroutedByDeletion &&
      data.ticket.queueId === null && targets.includes('pending')), 'deleting a queue publishes newly visible intake');
    requestPairing(whatsapp.id, admin.id);
    await whatsapp.update({ status: 'qrcode', qrcode: 'synthetic-pairing-code' });
    const assertPairingRead = async (user, status) => {
      const response = await fetch(`${url}/whatsappsession/${whatsapp.id}`, { headers: { Authorization: `Bearer ${access(user)}` } });
      assert.equal(response.status, status);
      return response.json();
    };
    assert.deepEqual(await assertPairingRead(admin, 200), { qrcode: 'synthetic-pairing-code' });
    await assertPairingRead(secondAdmin, 404);
    await publishConnectionStatus(whatsapp);
    await eventually(() => requester.events.some(event => event.pairing) && observer.events.some(event => event.status) && a.events.some(event => event.status), 'pairing and authorized status arrive');
    assert.deepEqual(requester.events.find(event => event.pairing).pairing, { id: whatsapp.id, qrcode: 'synthetic-pairing-code', complete: false });
    assert.deepEqual(Object.keys(a.events.find(event => event.status).status).sort(), ['battery', 'id', 'isDefault', 'name', 'plugged', 'status', 'updatedAt']);
    assert.ok(!observer.events.some(event => event.pairing) && !a.events.some(event => event.pairing));
    await whatsapp.update({ status: 'CONNECTED', qrcode: '' });
    await publishConnectionStatus(whatsapp);
    await eventually(() => requester.events.some(event => event.pairing?.complete), 'pairing request closes on connection');
    await assertPairingRead(admin, 404);
    assert.ok(!observer.events.some(event => event.pairing));
    console.log('PASS: relevant status projection and requester-only pairing read, socket and completion');
  } finally {
    clients.forEach(client => client.disconnect());
    try {
      await Promise.all(fixture.media.map(path => unlink(path)));
      if (fixture.ticketIds.length) await Ticket.destroy({ where: { id: fixture.ticketIds } });
      if (fixture.contactIds.length) await Contact.destroy({ where: { id: fixture.contactIds } });
      if (fixture.userIds.length) await User.destroy({ where: { id: fixture.userIds } });
      if (fixture.queueIds.length) await Queue.destroy({ where: { id: fixture.queueIds } });
      if (fixture.whatsappId) await Whatsapp.destroy({ where: { id: fixture.whatsappId } });
    } finally {
      await new Promise(done => io.close(done));
      await db.close();
    }
  }
}

main().catch(error => {
  console.error(error.code === 'ERR_ASSERTION' ? `FAIL: ${error.message.split('\n')[0]}`
    : `FAIL: ticket scope check could not run (${error.name}: ${error.parent?.code || error.code || 'unknown'} ${error.parent?.sqlMessage?.match(/^Unknown column '[\w.]+'.*$/)?.[0] || ''})\n${error.stack?.split('\n').filter(line => /(?:ticket-scope-security\.cjs|native-private-media\.mjs):/.test(line)).join('\n')}`);
  process.exitCode = 1;
});
