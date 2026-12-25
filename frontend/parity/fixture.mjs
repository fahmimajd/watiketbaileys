import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';

const avatar = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32"%3E%3Ccircle cx="16" cy="16" r="16" fill="%236366f1"/%3E%3C/svg%3E';
const queues = [{ id: 11, name: 'Fixture Sales', color: '#167365' }, { id: 12, name: 'Fixture Support', color: '#8054a6' }];
const operator = { id: 21, name: 'Fixture Operator', email: 'operator@fixture.invalid', profile: 'user', queues: queues.slice(0, 1) };
const admin = { id: 22, name: 'Fixture Admin', email: 'admin@fixture.invalid', profile: 'admin', queues };
const users = [operator, admin];
const connections = ['Fixture Main', 'Fixture Backup'].map((name, i) => ({ id: i + 31, name, status: i ? 'DISCONNECTED' : 'CONNECTED', isDefault: !i, queues: [queues[i]] }));
const stamp = '2025-01-15T12:00:00.000Z';
export const names = ['Fixture Avery', 'Fixture Bailey', 'Fixture Casey', 'Fixture Drew', 'Fixture Ellis'];

export function createFixture({ maintenanceCutoff, inbox = false, conversation = false, olderLocation = false, reactions = false } = {}) {
  const requests = [], socket = [], unexpected = [];
  const ws = new WebSocketServer({ noServer: true });
  const token = user => `synthetic-${user.profile}`;
  const validToken = value => users.some(user => token(user) === value);
  const legacySocketAuth = process.env.PARITY_LEGACY_SOCKET_AUTH === '1';
  const statuses = maintenanceCutoff === undefined ? ['open', 'open', 'pending', 'closed', 'open'] : Array(6).fill('open');
  const tickets = statuses.map((status, i) => {
    const queue = i === 1 ? null : queues[maintenanceCutoff === undefined && i === 4 ? 1 : 0];
    const user = maintenanceCutoff === undefined ? (i === 2 ? null : i === 4 ? admin : operator) : (i < 3 ? operator : null);
    const contact = { id: 51 + i, name: names[i] ?? 'Fixture Frankie', number: `000000000${i}`, profilePicUrl: avatar, extraInfo: [{ id: 1, name: 'Reference', value: `SYN-${101 + i}` }] };
    const whatsapp = connections[i === 4 ? 1 : 0];
    const updatedAt = maintenanceCutoff === undefined ? stamp : new Date(maintenanceCutoff + i % 3 - 1).toISOString();
    return { id: 101 + i, status, contact, contactId: contact.id, user, userId: user?.id ?? null, queue, queueId: queue?.id ?? null, whatsapp, whatsappId: whatsapp.id, updatedAt, createdAt: stamp, lastMessage: i === 0 ? 'Can you check the delivery window?' : 'Synthetic ticket preview', unreadMessages: 0, isGroup: false };
  });
  if (inbox) {
    tickets[0].contact.profilePicUrl = avatar.replace('%236366f1', '%23157d66');
    Object.assign(tickets[1].contact, { name: 'Bailey Montgomery-Sandoval, International Dispatch Coordinator', profilePicUrl: null });
    Object.assign(tickets[1], { lastMessage: 'Can we confirm the revised pickup window for shipment 042 before the warehouse closes today?', unreadMessages: 3,
      whatsapp: { ...connections[0], name: 'Warehouse dispatch, after-hours line' } });
    tickets[2].contact.profilePicUrl = 'data:image/png,invalid';
    tickets[4].queue = { ...queues[1], name: 'Fixture Support and International Logistics' };
    for (let i = 0; i < 12; i++) {
      const ticket = tickets[i % 2 ? 4 : 0];
      const name = ['Jordan Reyes', 'Maya Chen', 'Samira Patel', 'Lucas Meyer', 'Amara Okafor', 'Alex Morgan'][i % 6];
      tickets.push({ ...ticket, id: 201 + i, contactId: 61 + i,
        contact: { ...ticket.contact, id: 61 + i, name: i < 6 ? name : `${name} (dispatch)`, profilePicUrl: null },
        lastMessage: ['Pickup confirmed for tomorrow.', 'Please send the booking reference.', 'The gate code has changed.'][i % 3] });
    }
  }
  const message = (ticket, id, body, fromMe = false, read = fromMe) => ({ id, body, fromMe, read, ticketId: ticket.id, contact: ticket.contact, createdAt: stamp, updatedAt: stamp, ack: fromMe ? 3 : 0, isDeleted: false, mediaType: 'chat' });
  const replies = ['Hello! Can you check the delivery window?', 'I can check that. Do you have your reference?', 'Yes, it is SYN-101. Thanks for your help.', 'I found the booking. The window is 2 to 4 pm.', 'Great, I will be available then.'];
  const history = new Map(tickets.map(ticket => [ticket.id, Array.from({ length: ticket.id === 101 ? 20 : 2 }, (_, i) => message(ticket, `${ticket.id}-${i}`, `${replies[i % replies.length]} [${i + 1}]`, i % 2 === 1, true))]));
  if (conversation) {
    const thread = history.get(101);
    tickets[4].isGroup = true;
    const ticket = tickets[0];
    thread[17].ack = 99;
    thread[19].ack = 4;
    const add = (body, fromMe = false, fields) => thread.push({
      ...message(ticket, `101-${thread.length}`, body, fromMe), ...fields,
    });
    add('The dispatch window has changed. Please confirm the updated booking reference before you leave the warehouse.\n\nBring one copy for the gate and another for the receiving desk.\n\nReference: ' + 'SYN-REFERENCE-'.repeat(12));
    add('I’ll use the updated reference.\nThe driver has the new arrival window.', true, { quotedMsg: thread.at(-1), ack: 2 });
    add('Photo of the loading bay', false, { mediaType: 'image', mediaUrl: '/conversation-media/bay.png' });
    add('Receiving desk instructions', true, { mediaType: 'audio', mediaUrl: '/conversation-media/note.ogg', ack: 1 });
    add('Gate walkthrough', false, { mediaType: 'video', mediaUrl: '/conversation-media/gate.webm' });
    add('dispatch-note.txt', true, { mediaType: 'document', mediaUrl: '/conversation-media/note.txt', ack: 0 });
    add('sticker.png', false, { mediaType: 'sticker', mediaUrl: '/conversation-media/bay.png' });
    add('/conversation-media/bay.png|/conversation-media/note.txt|North entrance', false, { mediaType: 'location' });
    add('BEGIN:VCARD\nFN:Fixture Receiving Desk\nTEL:+0000000055\nEND:VCARD', false, { mediaType: 'vcard' });
    add('[Media gagal diunduh. Foto belum tersedia.]');
    add('Synthetic deleted message', true, { isDeleted: true });
    add('Please use gate 4 at the north entrance.');
    add('Confirmed. We will arrive at 14:30.', true);
  }
  if (reactions) for (const id of [101, 104]) Object.assign(history.get(id).at(-1), { canReact: true, reactions: [], reactionVersion: 0 });
  let reactionReply, failReaction = false;
  function reactTo(id, next, broadcast = true) {
    const item = history.get(id).at(-1);
    const message = { id: item.id, ticketId: id, reactions: next, reactionVersion: item.reactionVersion + 1 };
    Object.assign(item, message);
    if (broadcast) emit('appMessage', { action: 'update', reactionsOnly: true, message }, [String(id)]);
    return message;
  }

  let serial = 0, refreshStatus = 200, rejectNext = false, paging = false;
  let inboxReply, inboxAccept, inboxSearch;
  let conversationMutation;
  const allowedQueries = new Set(['pageNumber', 'status', 'showAll', 'queueIds', 'withUnreadMessages']);
  const safeBody = body => body && Object.fromEntries(Object.entries(body).map(([key, value]) => [key,
    value === null || typeof value === 'boolean' || (Number.isInteger(value) && ['userId', 'queueId', 'whatsappId', 'contactId', 'read'].includes(key)) || (key === 'status' && ['open', 'closed', 'pending'].includes(value)) || (key === 'mediaUrl' && value === '') ? value : key === 'quotedMsg' && /^(10[1-5]-\d+|older-\d+)$/.test(value?.id) ? { id: value.id } : '[redacted]']));

  async function rest(req, res, url) {
    const path = url.pathname.replace(/\/$/, '');
    const { method } = req;
    const auth = users.find(user => req.headers.authorization === `Bearer ${token(user)}`);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    let body;
    if (chunks.length && req.headers['content-type']?.includes('application/json')) body = JSON.parse(Buffer.concat(chunks));
    const query = Object.fromEntries(Array.from(url.searchParams, ([key, value]) => [key,
      allowedQueries.has(key) && /^(?:\d+|open|pending|closed|true|false|\[\d*(?:,\d+)*\])$/.test(value) ? value : '[redacted]']));
    const send = (status, response, known = true) => {
      const entry = { method, path: known ? path : '[unhandled fixture path]', query, ...(body ? { body: safeBody(body) } : {}), authorization: auth ? 'synthetic-bearer' : 'none', status };
      requests.push(entry);
      if (!known) unexpected.push({ method, path: '[unhandled fixture path]' });
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(response));
    };
    if (method === 'POST' && path === '/auth/login') {
      const user = users.find(u => u.email === body?.email && body?.password === 'fixture-only-password');
      return user ? send(200, { user, token: token(user) }) : send(401, { error: 'ERR_INVALID_CREDENTIALS' });
    }
    if (method === 'POST' && path === '/auth/refresh_token') return auth && refreshStatus === 200 ? send(200, { user: auth, token: token(auth) }) : send(401, { error: 'ERR_SESSION_EXPIRED' });
    if (!auth) return send(401, { error: 'ERR_SESSION_EXPIRED' });
    if (method === 'DELETE' && path === '/auth/logout') return send(200, {});
    if (method === 'GET' && path === '/whatsapp') return send(200, connections);
    if (method === 'GET' && path === '/queue') return send(200, queues);
    if (method === 'GET' && path === `/users/${auth.id}`) return send(200, auth);
    if (conversation && method === 'GET' && path === '/users') {
      const search = url.searchParams.get('searchParam')?.toLowerCase() || '';
      return send(200, { users: users.filter(user => user.name.toLowerCase().includes(search)) });
    }
    if (conversation && method === 'POST' && path === '/contact') {
      return send(200, { id: 70, name: 'Fixture Receiving Desk', number: '0000000055', profilePicUrl: avatar });
    }
    if (conversation && method === 'POST' && path === '/tickets' && body?.contactId === 70) return send(200, tickets[1]);
    if (method === 'GET' && path === '/contacts') return send(200, { contacts: [], count: 0, hasMore: false });
    if (method === 'GET' && /^\/contacts\/\d+$/.test(path)) {
      const contact = tickets.find(ticket => ticket.contact.id === Number(path.split('/')[2]))?.contact;
      if (contact) return send(200, contact);
    }
    if (method === 'GET' && path === '/settings') return send(200, []);
    if (method === 'GET' && path === '/tickets') {
      if (rejectNext) { rejectNext = false; return send(403, { error: 'ERR_SESSION_EXPIRED' }); }
      const { status, withUnreadMessages, showAll, queueIds } = query;
      const search = url.searchParams.get('searchParam');
      if (inboxReply && status === inboxReply.status) {
        const { release } = inboxReply;
        inboxReply = undefined;
        if (await release === 'error') return send(500, { message: 'Could not load tickets. Try again.' });
      }
      const filter = queueIds ? JSON.parse(queueIds) : [];
      const result = tickets.filter(t => withUnreadMessages === 'true' ? t.unreadMessages > 0 :
        (!status || t.status === status) && (showAll === 'true' || !t.userId || t.userId === auth.id) &&
        (!t.queueId || !filter.length || filter.includes(t.queueId)) &&
        (!inbox || !search || `${t.contact.name} ${t.contact.number} ${t.lastMessage}`.toLowerCase().includes(search)));
      if (inboxSearch && search === inboxSearch.term) {
        const { started, release } = inboxSearch;
        inboxSearch = undefined;
        const snapshot = structuredClone(result);
        started(snapshot.map(ticket => ticket.id));
        await release;
        return send(200, { tickets: snapshot, count: snapshot.length, hasMore: false });
      }
      if (paging && status === 'open' && auth.id === operator.id && withUnreadMessages !== 'true') {
        const extra = (i) => ({ ...tickets[0], id: 200 + i, contact: { ...tickets[0].contact, name: `Fixture page row ${i + 1}` } });
        const first = query.pageNumber !== '2';
        return send(200, { tickets: first ? [...result, ...Array.from({ length: 40 - result.length }, (_, i) => extra(i))] : [extra(40)], count: 41, hasMore: first });
      }
      return send(200, { tickets: result, count: result.length, hasMore: false });
    }
    const id = Number(path.split('/')[2]);
    const ticket = tickets.find(t => t.id === id);
    if (method === 'GET' && /^\/tickets\/\d+$/.test(path)) return ticket ? send(200, ticket) : send(404, { error: 'ERR_NO_TICKET_FOUND' });
    if (ticket && method === 'PUT' && path === `/tickets/${id}`) {
      if (inboxAccept && id === 103) await inboxAccept;
      if (conversationMutation) await conversationMutation;
      const previousStatus = ticket.status;
      Object.assign(ticket, body, { user: users.find(user => user.id === body.userId) ?? null });
      send(200, ticket);
      emit('ticket', { action: 'delete', ticketId: id }, [previousStatus]);
      return emit('ticket', { action: 'update', ticket }, [String(id), ticket.status, 'notification']);
    }
    if (conversation && ticket && method === 'DELETE' && path === `/tickets/${id}` && auth === admin) {
      tickets.splice(tickets.indexOf(ticket), 1);
      send(200, {});
      return emit('ticket', { action: 'delete', ticketId: id }, [String(id), ticket.status, 'notification']);
    }
    if (conversation && (method === 'DELETE' || path.endsWith('/retry-media'))) {
      const item = history.get(101).find(message => message.id === path.split('/')[2]);
      if (item && !item.isDeleted && ((method === 'DELETE' && item.fromMe) ||
          (method === 'POST' && auth === admin && item.body.startsWith('[Media gagal diunduh.')))) {
        Object.assign(item, method === 'DELETE' ? { isDeleted: true } : { mediaType: 'image', mediaUrl: '/conversation-media/bay.png', body: 'Recovered loading bay photo' });
        send(200, {});
        return emit('appMessage', { action: 'update', message: item }, ['101']);
      }
    }
    if (reactions && method === 'PUT' && /^\/messages\/(101|104)-\d+\/reaction$/.test(path)) {
      const ticketId = Number(path.split('/')[2].split('-')[0]);
      const target = tickets.find(ticket => ticket.id === ticketId);
      if (target.status !== 'open' || auth !== operator && auth !== admin) return send(403, { error: 'ERR_NO_PERMISSION' });
      if (path.split('/')[2] !== history.get(ticketId).at(-1).id) return send(404, { error: 'ERR_NO_MESSAGE_FOUND' });
      if (reactionReply) { const pending = reactionReply; reactionReply = null; await pending; }
      if (failReaction) { failReaction = false; return send(502, { error: 'ERR_SENDING_REACTION' }); }
      const message = reactTo(ticketId, body.emoji ? [{ emoji: body.emoji, count: 1, fromMe: true }] : []);
      return send(200, message);
    }
    if (ticket && method === 'GET' && path === `/messages/${id}`) {
      const messages = query.pageNumber === '2' ? Array.from({ length: 8 }, (_, i) => ({ ...message(ticket, `older-${i}`, `Earlier conversation [${i + 1}]`, i % 2 === 1, true), createdAt: '2025-01-14T12:00:00.000Z' })) : history.get(id);
      if (olderLocation && id === 101 && query.pageNumber === '2') {
        Object.assign(messages[1], { fromMe: false, ack: 0, mediaType: 'location',
          body: '/conversation-media/older-location.png|/conversation-media/note.txt|Older location' });
      }
      return send(200, { messages, count: id === 101 && !conversation ? 28 : messages.length, ticket, hasMore: id === 101 && query.pageNumber === '1' });
    }
    if (conversation && method === 'GET' && path === '/messages/999') return send(404, { error: 'ERR_NO_TICKET_FOUND' });
    if (ticket && method === 'POST' && path === `/messages/${id}/read`) {
      send(200, {});
      clearUnread(id);
      return;
    }
    if (ticket && method === 'POST' && path === `/messages/${id}`) {
      if (body?.body?.includes('fixture failure')) return send(400, { error: 'ERR_SENDING_WAPP_MSG' });
      send(200, {});
      return deliver(id, body.body, true);
    }
    send(404, { error: 'UNHANDLED_FIXTURE_REQUEST' }, false);
  }

  const roomsBySocket = new Map();
  const knownRoom = /^(open|pending|closed|notification|\d+)$/;
  function upgrade(req, channel, head, origin) {
    const url = new URL(req.url, origin);
    if (req.headers.origin !== origin || req.headers.host !== new URL(origin).host || url.pathname !== '/socket.io/' || url.searchParams.get('EIO') !== '4' || url.searchParams.get('transport') !== 'websocket') return channel.destroy();
    if (legacySocketAuth ? !validToken(url.searchParams.get('token')) : url.searchParams.has('token')) {
      unexpected.push({ event: '[unexpected socket credential transport]' });
      return channel.destroy();
    }
    ws.handleUpgrade(req, channel, head, client => {
      const connection = ++serial;
      const log = (event, room) => socket.push({ connection, event, ...(room ? { room } : {}) });
      const rooms = new Set();
      const send = frame => client.send(frame);
      let connected = false;
      let pong = true;
      const timer = setInterval(() => {
        if (!pong) return client.terminate();
        pong = false;
        send('2');
      }, 5000);
      send(`0${JSON.stringify({ sid: `engine-${connection}`, upgrades: [], pingInterval: 5000, pingTimeout: 5000, maxPayload: 100000 })}`);
      client.on('message', data => {
        const frame = data.toString();
        if (frame === '3') { pong = true; return; }
        if (frame.startsWith('40') && !connected) {
          let authenticated = legacySocketAuth && frame === '40';
          if (!legacySocketAuth && frame.length > 2) {
            try {
              authenticated = validToken(JSON.parse(frame.slice(2))?.token);
            } catch {
              authenticated = false;
            }
          }
          if (!authenticated) {
            unexpected.push({ event: '[invalid socket authentication]' });
            send('44{"message":"ERR_SOCKET_TOKEN"}');
            return client.close();
          }
          connected = true;
          roomsBySocket.set(client, rooms);
          log('connect');
          send(`40{"sid":"socket-${connection}"}`);
          return;
        }
        if (frame === '41') return client.close();
        if (!connected || !frame.startsWith('42')) return;
        const [event, argument] = JSON.parse(frame.slice(2));
        const room = event === 'joinNotification' ? 'notification' : String(argument);
        if (!['joinNotification', 'joinTickets', 'joinChatBox', 'leaveRoom'].includes(event) || !knownRoom.test(room)) {
          unexpected.push({ event: '[unhandled socket event]' });
          return;
        }
        log(event, room);
        if (event === 'leaveRoom') rooms.delete(room);
        else rooms.add(room);
      });
      client.on('close', () => { clearInterval(timer); roomsBySocket.delete(client); if (connected) log('disconnect'); });
    });
  }
  function emit(event, data, targets) {
    socket.push({ event, action: data.action, ticketId: data.ticket?.id ?? data.ticketId ?? data.message?.ticketId, ...(data.message ? { fromMe: data.message.fromMe, read: data.message.read } : {}), targets });
    for (const [client, rooms] of roomsBySocket) {
      if (targets.some(room => rooms.has(room))) client.send(`42${JSON.stringify([event, data, targets])}`);
    }
  }
  function broadcast(event, data) {
    socket.push({ event, action: data.action });
    for (const client of roomsBySocket.keys()) client.send(`42${JSON.stringify([event, data])}`);
  }
  function deliver(id, body, fromMe = false) {
    const ticket = tickets.find(t => t.id === id);
    if (!fromMe) ticket.unreadMessages++;
    ticket.lastMessage = body;
    const next = message(ticket, `live-${history.get(id).length}`, body, fromMe);
    history.get(id).push(next);
    emit('appMessage', { action: 'create', ticket, contact: ticket.contact, message: next }, [String(id), ticket.status, 'notification']);
  }
  function clearUnread(id) {
    const ticket = tickets.find(t => t.id === id);
    if (!ticket.unreadMessages) return;
    ticket.unreadMessages = 0;
    emit('ticket', { action: 'updateUnread', ticketId: id }, [String(id), ticket.status, 'notification']);
  }
  return {
    rest, upgrade, emit, broadcast, deliver, clearUnread, requests, socket, unexpected,
    rooms: () => [...roomsBySocket.values()].map(rooms => [...rooms].sort()),
    drop: () => { for (const client of ws.clients) client.terminate(); },
    failRefresh: () => { refreshStatus = 401; },
    rejectListOnce: () => { rejectNext = true; },
    enablePaging: () => { paging = true; },
    holdInboxList(status, release) { inboxReply = { status, release }; },
    holdInboxSearch(term, started, release) { inboxSearch = { term, started, release }; },
    holdInboxAccept(release) { inboxAccept = release; },
    holdConversationMutation(release) { conversationMutation = release; },
    reactTo,
    holdReaction(release) { reactionReply = release; },
    rejectReaction() { failReaction = true; },
  };
}

export function checkRedaction(fixture) {
  const trace = JSON.stringify([fixture.requests, fixture.socket, fixture.unexpected]);
  assert.doesNotMatch(trace, /fixture\.invalid|fixture-only-password|synthetic-(?:admin|user)|fixture failure|delivery window|Fixture Avery/);
}
