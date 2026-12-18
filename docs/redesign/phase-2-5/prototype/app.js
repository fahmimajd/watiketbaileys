const $ = selector => document.querySelector(selector);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="icons.svg#${name}"></use></svg>`;
const mark = '<span class="mark" aria-hidden="true"></span>';
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const button = (action, name, glyph, text = false, extra = '') => `<button type="button" class="${text ? 'action' : 'icon-button'}" data-action="${action}" aria-label="${name}" title="${name}" ${extra}>${glyph ? icon(glyph) : ''}${text ? `<span>${name}</span>` : ''}</button>`;
const narrow = matchMedia('(max-width: 859px)');
const wide = matchMedia('(min-width: 1480px)');
const compact = matchMedia('(max-width: 1099px)');
const options = new URLSearchParams(location.search);
let failNextSend = options.get('send') === 'error';
let failNextTicket = options.get('ticketAction') === 'error';
const offline = options.get('connection') === 'offline';
const pause = () => new Promise(resolve => setTimeout(resolve, 260));
const operatorOnly = options.get('role') === 'operator';
const allowedLoad = ['empty', 'loading', 'error'];
const state = {
  dark: options.get('theme') === 'dark', collapsed: options.get('nav') === 'collapsed' || compact.matches,
  auth: options.get('view') === 'login', thread: options.get('view') === 'conversation', inspector: false,
  view: 'active', queues: [], query: '', area: 'tickets', selected: '101', all: !operatorOnly,
  sign: options.has('sign') ? options.get('sign') !== 'off' : localStorage.getItem('signOption') !== 'false',
  operator: 'Dina Lestari', ticketBusy: false,
  load: allowedLoad.includes(options.get('state')) ? options.get('state') : '', notice: null,
};
const queues = ['Administrasi', 'Pengaduan', 'Informasi'];
state.queues = [...queues];
const agents = { Dina: ['Dina Lestari', queues], Sari: ['Sari Wibowo', ['Informasi', 'Administrasi']] };
const answers = [
  ['jam', 'Halo {name}, loket buka Senin–Jumat mulai pukul 08.00.'],
  ['berkas', 'Mohon bawa dokumen asli, {name}, agar petugas dapat mencocokkannya.'],
];
const connection = 'WhatsApp Layanan';
const connectionOptions = [connection, 'WhatsApp Cadangan'];
const rows = [
  ['Ratri Wulandari', 'Pindah domisili dari luar Kebumen', 'Baik, saya siapkan dokumennya. Terima kasih, Bu.', 0, 'Dina', '10:42', 0],
  ['Bayu Pratama', 'Lampu jalan padam', 'Lokasinya di depan balai desa, dekat pertigaan.', 1, 'Dina', '10:36', 3],
  ['Nia Kusumastuti', 'Jam layanan kecamatan', 'Untuk hari Jumat, apakah loket buka sampai siang?', 2, 'Sari', '10:28', 1],
  ['Arif Setiawan', 'Salinan kartu keluarga', 'Sudah saya unggah berkasnya, Bu.', 0, 'Dina', '10:14', 0],
  ['Dewi Lestari', 'Jadwal perekaman KTP', 'Kalau datang hari Senin harus daftar dulu?', 0, 'Sari', '10:03', 0],
  ['Fajar Nugroho', 'Laporan saluran air', 'Airnya mulai surut sejak tadi pagi.', 1, 'Dina', '09:58', 0],
  ['Siti Rahmawati', 'Informasi layanan desa', 'Boleh minta alamat loketnya, Pak?', 2, 'Sari', '09:46', 0],
  ['Rahmat Hidayat', 'Pengambilan dokumen', 'Apakah boleh diwakilkan oleh keluarga?', 0, 'Dina', '09:31', 0],
  ['Lina Kartika', 'Pembaruan data keluarga', 'Ada satu nama yang perlu diperbaiki.', 0, 'Sari', '09:20', 0],
  ['Agus Santoso', 'Pengaduan sampah', 'Sudah ditangani, terima kasih informasinya.', 1, 'Dina', '09:12', 0],
  ['Maya Puspitasari', 'Layanan keliling', 'Apakah jadwalnya sama minggu depan?', 2, 'Sari', '08:55', 0],
  ['Teguh Widodo', 'Surat keterangan', 'Saya akan datang setelah pukul sembilan.', 0, 'Dina', '08:43', 0],
  ['Yuni Anggraeni', 'Lokasi pelayanan', 'Terima kasih, lokasinya sudah ketemu.', 2, 'Sari', '08:32', 0],
  ['Dian Saputra', 'Perbaikan trotoar', 'Foto lokasinya sudah saya siapkan.', 1, 'Dina', '08:21', 0],
  ['Wahyu Kurniawan', 'Nomor antrean', 'Apakah bisa cek nomor antrean dari rumah?', 2, 'Sari', '08:15', 0],
  ['Indah Pertiwi', 'Syarat akta kelahiran', 'Apakah saya perlu membawa dokumen asli?', 0, '', '10:38', 2, 'queue'],
  ['Bagus Riyanto', 'Kerusakan rambu', 'Rambunya miring setelah hujan tadi.', 1, '', '10:21', 1, 'queue'],
  ['Rina Astuti', 'Layanan hari libur', 'Baik, saya datang Selasa. Terima kasih.', 2, 'Dina', 'Kemarin', 0, 'resolved'],
].map(([name, subject, summary, queue, owner, time, unread, status = 'active'], index) => ({ id: String(101 + index), contact: String(101 + index), name, subject, summary, queue: queues[queue], owner, time, unread, status, connection }));
const contacts = new Map(rows.map(row => [row.contact, { name: row.name, number: `000000000${row.id}`, notes: '' }]));
contacts.set('200', { name: 'Reno Prakoso', number: '000000000200', notes: '' });
let nextId = 201;
const scenario = rows.find(row => row.id === options.get('ticket') && (row.status !== 'active' || !operatorOnly || row.owner === 'Dina'));
if (scenario) Object.assign(state, { selected: scenario.id, view: scenario.status, thread: true });
const messages = new Map([['101', [
  ['in', 'Selamat pagi. Saya baru pindah ke Kebumen. Apa yang perlu saya bawa untuk mengurus pindah domisili?', '10:24'],
  ['out', 'Selamat pagi, Bu Ratri. Apakah Ibu sudah punya surat pindah dari daerah asal?', '10:26'],
  ['in', 'Sudah, Bu. Saya juga masih punya kartu keluarga dari alamat lama.', '10:28'],
  ['out', 'Baik. Bawa surat pindah, kartu keluarga, dan KTP asli ke loket administrasi. Ini daftar yang bisa Ibu cek sebelum berangkat.', '10:31', 'Daftar-berkas-domisili.pdf'],
  ['in', 'Kalau besok pagi saya ke loket, apakah perlu mengambil nomor antrean online?', '10:37'],
  ['out', 'Tidak perlu. Nomor antrean bisa diambil di loket mulai pukul 08.00. Bawa dokumen aslinya untuk dicocokkan, ya, Bu.', '10:40'],
  ['in', rows[0].summary, '10:42'],
]]]);
const failedMedia = '[Media gagal diunduh. Contoh gambar]';
if (options.get('scenario') === 'media') messages.set('101', [
  ['in', failedMedia, '10:30'], ['out', 'Menunggu pengiriman', '10:31', '', '', '', 0],
  ['out', 'Pesan dikirim', '10:32', '', '', '', 1], ['out', 'Pesan diterima', '10:33', '', '', '', 2],
  ['out', 'Pesan dibaca', '10:34', '', '', '', 3], ['out', 'Konfirmasi dibaca', '10:35', '', '', '', 4],
  ['in', '', '10:36', 'Contoh-video.mp4'], ['in', '', '10:37', 'Contoh-suara.wav'],
  ['in', '', '10:38', 'Lokasi contoh'], ['in', '', '10:39', 'Kontak contoh'],
]);
const drafts = new Map();
const current = () => rows.find(row => row.id === state.selected);
const draft = () => {
  if (!drafts.has(state.selected)) drafts.set(state.selected, { text: '', quote: '', files: [], recording: 0, busy: false, answers: false });
  return drafts.get(state.selected);
};
const thread = () => {
  if (!messages.has(state.selected)) messages.set(state.selected, [['in', current().summary, current().time]]);
  return messages.get(state.selected);
};
const avatar = (name, classes = '') => `<span class="avatar ${classes}" aria-hidden="true">${esc(name.split(' ').slice(0, 2).map(part => part[0]).join(''))}</span>`;
const destinations = [
  ['dashboard', 'Dasbor', 'layout-dashboard'], ['connections', 'Koneksi', 'unplug'], ['tickets', 'Percakapan', 'inbox'],
  ['contacts', 'Kontak', 'contact-round'], ['quickAnswers', 'Jawaban cepat', 'messages-square'],
  ['users', 'Pengguna', 'users'], ['queues', 'Antrean', 'list-tree'], ['settings', 'Pengaturan', 'settings'],
];
const nav = () => `<nav aria-label="Navigasi utama">${destinations.map(([id, label, glyph], index) => {
  if (operatorOnly && index >= 5) return '';
  const warning = id === 'connections' && offline;
  return `${index === 5 ? '<p class="nav-group"><span>Administrasi</span></p>' : ''}<button type="button" class="nav-link" data-area="${id}" aria-label="${label}${warning ? ', gangguan koneksi' : ''}" title="${label}" ${state.area === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span>${warning ? '<b class="connection-warning" aria-hidden="true">!</b>' : ''}</button>`;
}).join('')}</nav>`;
const brand = () => `<div class="brand">${mark}<span class="wordmark">Lawet <span>Kebumen</span></span></div>`;
const themeButton = () => button('theme', state.dark ? 'Gunakan tema terang' : 'Gunakan tema gelap', state.dark ? 'sun' : 'moon');
const unreadRows = () => rows.filter(row => row.unread && (row.owner === 'Dina' || row.status === 'queue'));
const notificationButton = () => button('notifications', `Pemberitahuan (${unreadRows().length})`, 'bell', false, 'aria-haspopup="dialog"');
const profileButton = () => `<button type="button" class="operator" data-action="profile" aria-label="Akun ${esc(state.operator)}" aria-haspopup="dialog">${avatar(state.operator)}<span><strong>${esc(state.operator)}</strong><small>${operatorOnly ? 'Petugas layanan' : 'Administrator'}</small></span></button>`;
const sidebar = () => `<aside class="sidebar"><header>${brand()}${button('nav', state.collapsed ? 'Lebarkan navigasi' : 'Ciutkan navigasi', 'panel-left', false, `aria-expanded="${!state.collapsed}"`)}</header>${nav()}<footer>${profileButton()}${themeButton()}${notificationButton()}</footer></aside>`;
const mode = { active: 'Aktif', queue: 'Antrean', resolved: 'Selesai', search: 'Cari' };
const inScope = row => !row.queue || !state.queues.length || state.queues.includes(row.queue);
const scopedStatus = (row, status) => row.status === status && (status !== 'active' || state.all || row.owner === 'Dina');
function matches(row, query) {
  const number = query.replace(/\D/g, '');
  return row.name.toLowerCase().includes(query) || (number && contacts.get(row.contact).number.includes(number)) ||
    (messages.get(row.id) || [['in', row.summary]]).some(([, text]) => text.toLowerCase().includes(query));
}
const visibleRows = () => {
  const query = state.query.trim().toLowerCase();
  return state.load ? [] : rows.filter(row => inScope(row) && (state.view === 'search' ? query && matches(row, query) : scopedStatus(row, state.view)));
};
const tabCount = id => state.load ? 0 : rows.filter(row => inScope(row) && scopedStatus(row, id)).length;
const tabs = () => Object.entries(mode).map(([id, label]) => {
  const count = ['active', 'queue'].includes(id) ? tabCount(id) : null;
  return `<button type="button" id="tab-${id}" role="tab" data-view="${id}" aria-controls="ticket-results" aria-selected="${state.view === id}" tabindex="${state.view === id ? 0 : -1}">${id === 'search' ? icon('search') : ''}${label}${count === null ? '' : ` <span class="count"${count ? '' : ' hidden'}>${count}</span>`}</button>`;
}).join('');
const rowMarkup = row => {
  const pending = row.status === 'queue';
  const active = row.status === 'active';
  const owner = row.owner === 'Dina' ? 'Anda' : row.owner || 'Belum ditangani';
  const contents = `${avatar(row.name)}<span class="ticket-copy"><span class="ticket-top"><strong title="${esc(row.name)}">${esc(row.name)}</strong><time>${row.time}</time></span>
    <span class="ticket-middle"><span class="truncate" title="${esc(row.summary)}">${esc(row.summary)}</span>${row.unread ? `<span class="unread-count" aria-label="${row.unread} belum dibaca">${row.unread}</span>` : ''}</span>
    <span class="ticket-meta truncate">${[!active && mode[row.status], row.queue || 'Tanpa antrean', row.connection, active ? owner : pending && 'Belum ditangani'].filter(Boolean).join(' · ')}</span></span>`;
  return `<li>${pending ? `<div class="ticket pending${row.unread ? ' unread' : ''}">${contents}<button type="button" class="action" data-action="accept:${row.id}" aria-label="Ambil ${esc(row.name)}" ${state.ticketBusy ? 'disabled' : ''}>Ambil</button></div>` : `<button type="button" class="ticket${row.unread ? ' unread' : ''}" data-ticket="${row.id}" ${state.selected === row.id ? 'aria-current="true"' : ''}>${contents}</button>`}</li>`;
};
function results() {
  if (state.load === 'loading') return '<div class="skeleton" role="status"><p>Memuat percakapan…</p>' + '<i aria-hidden="true"></i>'.repeat(8) + '</div>';
  if (state.load === 'error') return `<div class="list-state" role="alert">${icon('circle-exclamation-point')}<strong>Daftar gagal dimuat</strong><p>Coba muat ulang daftar percakapan.</p>${button('retry', 'Muat ulang', 'loader-circle', true)}</div>`;
  const list = visibleRows();
  if (!list.length) {
    const heading = state.view === 'search' ? (state.query.trim() ? 'Tidak ada hasil' : 'Cari percakapan') : 'Belum ada percakapan';
    const hint = state.view === 'search' && !state.query.trim() ? 'Masukkan nama, nomor, atau isi pesan.' : 'Ubah kata kunci atau pilihan unit layanan.';
    return `<div class="list-state" role="status">${icon(state.view === 'search' ? 'search' : 'inbox')}<strong>${heading}</strong><p>${hint}</p></div>`;
  }
  return `<ul class="tickets">${list.map(rowMarkup).join('')}</ul>`;
}
const inbox = () => `<section class="inbox" aria-labelledby="inbox-heading">
  <div class="inbox-head"><div class="inbox-title">${button('drawer', 'Menu', 'menu', false, 'aria-haspopup="dialog"')}<h1 id="inbox-heading">Kotak masuk</h1><span class="mobile-notifications">${notificationButton()}</span>${state.view === 'search' ? '' : button('new', 'Baru', 'plus', true, 'aria-haspopup="dialog"')}</div>
  <div class="inbox-controls"><div role="tablist" aria-label="Tampilan kotak masuk">${tabs()}</div></div>
  <div class="filter-row"><button id="queue-filter" type="button" class="action outlined" data-action="queues" aria-haspopup="dialog">${icon('list-filter')}<span>Unit layanan <small id="queue-count">${state.queues.length}/${queues.length}</small></span></button>${!operatorOnly && state.view !== 'search' ? `<label class="check"><input type="checkbox" id="show-all" ${state.all ? 'checked' : ''}> Semua</label>` : ''}</div>
  ${state.view === 'search' ? '<label class="search"><span class="sr-only">Cari nama, nomor, atau isi pesan</span>' + icon('search') + '<input id="search-tickets" type="search" placeholder="Nama, nomor, atau isi pesan"></label>' : ''}</div>
  <div class="ticket-scroll" id="ticket-results" role="tabpanel" aria-labelledby="tab-${state.view}" aria-busy="${state.load === 'loading'}">${results()}</div>
  <footer class="inbox-foot"><span id="shown-count">${visibleRows().length} percakapan</span><span>Data simulasi</span></footer></section>`;
const contactIdentity = row => {
  const { number, notes } = contacts.get(row.contact);
  return `<div class="contact-identity">${avatar(row.name, 'large')}<strong>${esc(row.name)}</strong><small>Kontak WhatsApp · nomor contoh</small><span>${esc(number)}</span>${button('edit-contact','Edit kontak','pen',true,'aria-haspopup="dialog"')}</div><dl class="contact-fields"><div><dt>Informasi tambahan</dt><dd>${esc(notes || '—')}</dd></div><div><dt>Nomor kasus</dt><dd>LK-${row.id}</dd></div><div><dt>Topik</dt><dd>${esc(row.subject)}</dd></div><div><dt>Unit layanan</dt><dd>${row.queue || 'Tanpa antrean'}</dd></div><div><dt>Status</dt><dd>${mode[row.status]}</dd></div></dl><p class="contact-note">Panggilan telepon tidak tersedia dalam simulasi.</p>`;
};
const statusMeta = [ ['clock','Menunggu pengiriman'], ['check','Terkirim'], ['check-check','Diterima'], ['check-check','Dibaca'], ['check-check','Dibaca'] ];
const audioFile = 'Pesan suara simulasi.wav';
const media = file => `<button type="button" class="file" data-file="${esc(file)}">${icon(/\.(wav|mp4)$/.test(file) ? 'play' : 'file-text')}<span>${esc(file)}</span></button>`;
const messageMarkup = ([dir, text, time, file, quote, signature, ack = 3, deleted], index) => `<li class="message ${dir}"><div class="message-line"><article class="bubble"><span class="sr-only">${dir === 'in' ? esc(current().name) : 'Anda'}</span>${deleted ? '<p class="deleted">Pesan dihapus</p>' : `${quote ? `<blockquote>${esc(quote)}</blockquote>` : ''}${signature ? `<strong class="signature">${esc(signature)}:</strong>` : ''}${text ? `<p>${esc(text)}</p>` : ''}${file ? media(file) : ''}`}</article></div><div class="message-time"><time>${time}</time>${dir === 'out' ? `<span class="ack ${ack >= 3 ? 'read' : ''}" title="${statusMeta[ack][1]}" role="img" aria-label="${statusMeta[ack][1]}">${icon(statusMeta[ack][0])}</span>` : ''}${button(`message:${index}`, 'Opsi pesan', 'chevron-down', false, `aria-haspopup="dialog" ${deleted ? 'disabled' : ''}`)}</div></li>`;
const preview = d => `${d.quote ? `<div class="staged"><div>${icon('corner-up-left')}<span><strong>Kutipan</strong><small>${esc(d.quote)}</small></span></div>${button('remove-quote', 'Hapus kutipan', 'x', false, current().status !== 'active' || d.busy ? 'disabled' : '')}</div>` : ''}${d.files.length ? `<div class="staged"><div class="attachments">${d.files.map(media).join('')}</div>${button('remove-file', 'Batalkan lampiran', 'x', false, d.busy ? 'disabled' : '')}</div>` : ''}`;
const primaryActions = { active: ['resolve', 'Selesaikan', 'check'], queue: ['accept', 'Ambil percakapan', 'plus'], resolved: ['reopen', 'Buka kembali', 'switch'] };
const secondaryActions = () => button('return', 'Kembalikan', 'corner-up-left', true, state.ticketBusy ? 'disabled' : '') + button('transfer', 'Alihkan', 'switch', true, state.ticketBusy ? 'disabled aria-haspopup="dialog"' : 'aria-haspopup="dialog"');
const deleteTicketButton = () => button('delete-ticket', 'Hapus percakapan', 'x', true, `${state.ticketBusy ? 'disabled ' : ''}aria-haspopup="dialog"`);
const completion = d => d.busy ? '<button type="submit" class="send" disabled>Memproses…</button>' : d.files.length || d.text ? `<button type="submit" class="send" ${!d.files.length && !d.text.trim() ? 'disabled' : ''}>${icon('arrow-up')}<span>${d.files.length ? 'Kirim berkas' : 'Kirim'}</span></button>` : d.recording ? `${button('cancel-audio', 'Batal rekam', 'x')}<small id="record-clock" role="timer">0:00</small>${button('send-audio', 'Kirim audio', 'check', true, 'disabled')}` : button('record', 'Rekam audio simulasi', 'mic');
const signButton = () => `<button type="button" class="action sign" data-action="sign" aria-pressed="${state.sign}" aria-label="Tanda tangan" title="Tambahkan nama petugas pada balasan teks">${icon('pen')}<span>Sign ${state.sign ? 'ON' : 'OFF'}</span></button>`;
const composer = row => {
  const d = draft(), inactive = row.status !== 'active';
  const blocked = inactive || d.busy || d.recording;
  return `<footer class="composer"><form id="compose" aria-busy="${d.busy}" novalidate><div id="staged">${preview(d)}</div><div class="text-entry"${d.files.length ? ' hidden' : ''}><label class="sr-only" for="message">Tulis balasan</label><textarea id="message" rows="2" ${blocked ? 'disabled' : ''} placeholder="${inactive ? row.status === 'queue' ? 'Ambil percakapan sebelum membalas.' : 'Percakapan ini sudah selesai.' : 'Tulis balasan…'}">${esc(d.text)}</textarea><div id="quick-list">${quickList(d)}</div></div>${inactive ? `<p class="compose-channel closed-note">${row.status === 'queue' ? 'Ambil percakapan sebelum membalas.' : 'Percakapan ini sudah selesai.'}</p>` : ''}<div class="compose-tools"><input id="attachment" type="file" multiple hidden><div class="compose-options"${d.files.length ? ' hidden' : ''}>${button('emoji', 'Pilih emoji', 'smile', false, `${blocked ? 'disabled' : ''} aria-haspopup="dialog"`)}${button('attach', 'Lampirkan berkas', 'paperclip', false, blocked ? 'disabled' : '')}${signButton()}</div><span class="compose-channel">${d.recording ? 'Rekaman simulasi · tanpa mikrofon' : 'Balasan WhatsApp'}</span><div id="completion">${inactive ? '' : completion(d)}</div></div></form></footer>`;
};
function quickList(d) {
  if (!d.answers || !d.text.startsWith('/') || d.busy) return '';
  const query = d.text.slice(1).toLowerCase();
  const items = answers.flatMap(([key, body], i) => key.includes(query) ? [`<li><button type="button" class="action" data-answer="${i}"><strong>/${key}</strong><span>${esc(body.replaceAll('{name}', current().name))}</span></button></li>`] : []);
  return items.length ? `<ul aria-label="Jawaban cepat" class="quick-list">${items.join('')}</ul>` : '';
}
const conversation = row => `<section class="conversation" aria-labelledby="thread-title">
  <header class="thread-head">${button('back', 'Kembali ke kotak masuk', 'arrow-left')}${avatar(row.name)}<div class="thread-title"><h2 id="thread-title" tabindex="-1">${esc(row.name)}</h2><p>LK-${row.id} · ${row.queue || 'Tanpa antrean'} · ${row.owner || 'Belum ditangani'} · ${row.connection}</p></div><div class="thread-actions">
  ${row.status === 'active' ? `<span class="thread-secondary">${secondaryActions()}</span>${!operatorOnly ? `<span class="thread-secondary">${button('ticket-more','Opsi lainnya','ellipsis',false,'aria-haspopup="dialog"')}</span>` : ''}${button('ticket-actions','Aksi','ellipsis',true,'aria-haspopup="dialog"')}` : ''}${button('inspector', 'Detail kontak', 'panel-right', true, `aria-expanded="${state.inspector}" aria-haspopup="${wide.matches ? 'false' : 'dialog'}"`)}${button(...primaryActions[row.status], true, state.ticketBusy ? 'disabled aria-busy="true"' : '')}</div></header>
  <div class="transcript" id="transcript" tabindex="0" aria-label="Riwayat pesan"><div class="thread-inner"><div class="case-context"><span class="case-ref">${mode[row.status]}</span><strong>${esc(row.subject)}</strong></div><div class="date-rule"><span>Rabu, 15 Januari 2025</span></div><ol>${thread().map(messageMarkup).join('')}</ol></div></div>
  ${composer(row)}</section>`;
const extraContent = {
  dashboard: () => [['Percakapan aktif', rows.filter(row => row.status === 'active').length], ['Menunggu petugas', rows.filter(row => row.status === 'queue').length], ['Selesai', rows.filter(row => row.status === 'resolved').length]],
  connections: () => [['WhatsApp Layanan', offline ? 'Gangguan koneksi (simulasi)' : 'Contoh koneksi; tidak terhubung']], contacts: () => [...contacts.values()].slice(0, 6).map(contact => [contact.name, contact.number]),
  quickAnswers: () => answers.map(([key, body]) => [`/${key}`, body]),
  users: () => [['Dina Lestari', 'Petugas layanan'], ['Sari Wibowo', 'Petugas layanan']], queues: () => queues.map(queue => [queue, `${rows.filter(row => row.queue === queue).length} contoh`]),
  settings: () => [['Tema tampilan', state.dark ? 'Gelap' : 'Terang']],
};
const other = () => `<section class="other"><header>${button('drawer', 'Menu', 'menu', true, 'aria-haspopup="dialog"')}<h1 id="section-title" tabindex="-1">${destinations.find(([id]) => id === state.area)[1]}</h1></header><p>Pratinjau navigasi · data simulasi</p><dl>${extraContent[state.area]().map(([title, value]) => `<div><dt>${esc(title)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section>`;
const login = () => `<main id="content" class="login"><header>${brand()}${themeButton()}</header><div class="login-body"><section class="login-identity">${mark}<h1>Lawet<br>Kebumen</h1><p>Ruang komunikasi pelayanan masyarakat</p></section><section class="login-panel" aria-labelledby="login-heading"><h2 id="login-heading">Masuk ke Lawet</h2><p>Konsep layar masuk. Jangan masukkan akun asli.</p><form id="login-form"><label for="demo-email">Email contoh</label><input id="demo-email" type="email" value="petugas@example.test" readonly><label for="demo-password">Kata sandi contoh</label><input id="demo-password" type="password" value="demonstrasi" readonly><button type="submit" class="send">Masuk ke demo</button></form></section></div><footer>Lawet Kebumen <span aria-hidden="true">·</span> Prototipe lokal</footer></main>`;
const dialogHead = (id, title) => `<header><h2 id="${id}-title">${title}</h2>${button(`close:${id}`, 'Tutup', 'x')}</header>`;
const openers = new Map();
function openDialog(id, html, trigger) {
  const dialog = $(`#${id}`);
  if (!dialog.open) openers.set(dialog, trigger);
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  (dialog.querySelector('[autofocus]') || dialog.querySelector('button'))?.focus();
}
function dismiss(id) {
  const dialog = $(`#${id}`);
  openers.delete(dialog);
  if (dialog.open) dialog.close();
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('cancel', event => {
    if (dialog.querySelector('[aria-busy="true"]')) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const opener = openers.get(dialog);
    openers.delete(dialog);
    if (dialog.id === 'contact-drawer' && !wide.matches && opener) {
      state.inspector = false;
      $('[data-action="inspector"]')?.setAttribute('aria-expanded', 'false');
    }
    if (dialog.id === 'operation' && opener?.matches('[data-action="edit-contact"]') && syncInspector('[data-action="edit-contact"]')) return;
    if (opener?.isConnected && opener.checkVisibility()) opener.focus();
    else if (opener?.closest('.thread-actions') && state.selected) $('[data-action="ticket-actions"]')?.checkVisibility() ? $('[data-action="ticket-actions"]').focus() : $('[data-action="transfer"]')?.focus();
    else if (opener?.closest('.composer') && state.thread) $('#message')?.focus();
  });
}
const operation = (title, body, trigger) => openDialog('operation', dialogHead('operation', title) + body, trigger);
const cancel = () => '<button type="button" class="action outlined" data-action="close:operation">Batal</button>';
const operationForm = (id, fields, label) => `<form id="${id}" class="dialog-form" aria-busy="false">${fields}<p role="alert" class="form-error"></p><div class="dialog-actions">${cancel()}<button type="submit" class="send">${label}</button></div></form>`;
const choices = (values, empty, current = '') => `${empty === null ? '' : `<option value="">${empty}</option>`}${values.map(value => {
  const [id, label] = Array.isArray(value) ? value : [value, value];
  return `<option value="${esc(id)}" ${current === id ? 'selected' : ''}>${esc(label)}</option>`;
}).join('')}`;
const transferDialog = trigger => operation('Alihkan percakapan', operationForm('transfer-form',
  `<label for="assignee">Petugas</label><select id="assignee" autofocus>${choices(Object.entries(agents).map(([id, [name]]) => [id, name]), 'Tanpa petugas')}</select><label for="transfer-queue">Unit layanan</label><select id="transfer-queue">${choices(queues, 'Tidak diubah')}</select>${operatorOnly ? '' : `<label for="transfer-connection">Koneksi WhatsApp</label><select id="transfer-connection">${choices(connectionOptions, null, current().connection)}</select>`}<small>Pilih petugas atau unit layanan. Tanpa petugas, pemilihan unit mengembalikan kasus ke antrean.</small>`, 'Alihkan'), trigger);
const confirmation = (id, title, text, trigger) => operation(title, operationForm(id, `<p>${text}</p>`, 'Hapus'), trigger);
function contactForm(context, trigger) {
  const item = context === 'edit' ? contacts.get(current().contact) : { name: $('#contact-search').value.trim(), number: '', notes: '' };
  operation(context === 'edit' ? 'Edit kontak' : 'Tambah kontak contoh', operationForm(`contact-${context}-form`,
    `<label for="contact-name">Nama</label><input id="contact-name" required maxlength="60" value="${esc(item.name)}" autofocus><label for="contact-number">Nomor contoh (diawali 000)</label><input id="contact-number" required inputmode="numeric" pattern="000[0-9]{6,12}" value="${esc(item.number)}"><label for="contact-notes">Informasi tambahan</label><textarea id="contact-notes" maxlength="200">${esc(item.notes)}</textarea>`, context === 'add' ? 'Simpan dan buat percakapan' : 'Simpan'), trigger);
}
let contactSelection = '';
function newTicketDialog(trigger) {
  contactSelection = '';
  openDialog('new-ticket', `${dialogHead('new-ticket', 'Percakapan baru')}<form id="new-form" class="dialog-form" aria-busy="false"><label for="contact-search">Cari kontak contoh</label><input id="contact-search" type="search" autofocus maxlength="60" placeholder="Nama atau nomor, minimal 3 karakter"><div id="contact-matches"></div><p role="alert" class="form-error"></p><div class="dialog-actions"><button type="button" class="action outlined" data-action="close:new-ticket">Batal</button><button class="send" type="submit" disabled>Buat percakapan</button></div></form>`, trigger);
}
function updateContactMatches() {
  const query = $('#contact-search').value.trim().toLowerCase();
  const items = query.length < 3 ? '' : [...contacts].filter(([, item]) => item.name.toLowerCase().includes(query) || item.number.includes(query)).map(([id, item]) => `<button type="button" class="action" data-contact="${id}">${esc(item.name)} · ${esc(item.number)}</button>`).join('') + button('add-contact', 'Tambah kontak contoh', 'plus', true, 'aria-haspopup="dialog"');
  $('#contact-matches').innerHTML = items;
  $('#new-form .send').disabled = !contactSelection;
}
function render({ bottom = false, focus = '' } = {}) {
  const listTop = $('#ticket-results')?.scrollTop || 0;
  const threadTop = $('#transcript')?.scrollTop || 0;
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
  document.title = `${state.auth ? 'Masuk' : 'Ruang layanan'} | Lawet Kebumen`;
  const row = current();
  $('#app').innerHTML = state.auth ? login() : `<main class="workspace ${state.collapsed ? 'collapsed' : ''} ${state.thread ? 'show-thread' : ''} ${state.inspector && row && wide.matches ? 'with-inspector' : ''}" id="content">${sidebar()}${state.area === 'tickets' ? `${inbox()}${row ? conversation(row) : '<div class="thread-empty"><p>Pilih percakapan untuk melihat riwayat pesan.</p></div>'}${state.inspector && row && wide.matches ? `<aside class="inspector" aria-label="Detail kontak">${dialogHead('inline-inspector', 'Detail kontak')}<div class="inspector-content">${contactIdentity(row)}</div></aside>` : ''}` : other()}</main>`;
  if (row && drafts.get(row.id)?.recording) tickRecording(drafts.get(row.id));
  if ($('#search-tickets')) $('#search-tickets').value = state.query;
  if ($('#ticket-results')) $('#ticket-results').scrollTop = listTop;
  if ($('#transcript')) $('#transcript').scrollTop = bottom ? $('#transcript').scrollHeight : threadTop;
  if (focus) $(focus)?.focus();
}
function refreshList() {
  $('#ticket-results').innerHTML = results();
  $('#ticket-results').setAttribute('aria-busy', String(state.load === 'loading'));
  $('#shown-count').textContent = `${visibleRows().length} percakapan`;
}
function refreshCounts() {
  for (const id of ['active', 'queue']) {
    const badge = $(`#tab-${id} .count`);
    const count = tabCount(id);
    badge.textContent = count;
    badge.hidden = !count;
  }
}
function toast(kind, title, detail) {
  const node = $('#toast');
  node.className = `toast ${kind}`;
  node.innerHTML = `${icon(kind === 'success' ? 'circle-check' : 'circle-exclamation-point')}<div><strong>${title}</strong><p>${detail}</p></div>${button('toast-close', 'Tutup pemberitahuan', 'x')}`;
  node.hidden = false;
  const announcer = $(kind === 'success' ? '#polite' : '#urgent');
  announcer.textContent = `${title}. ${detail}`;
  state.notice = document.activeElement;
}
function showInspector(trigger) {
  state.inspector = true;
  if (wide.matches) return render({ focus: '[data-action="close:inline-inspector"]' });
  trigger.setAttribute('aria-expanded', 'true');
  openDialog('contact-drawer', dialogHead('contact-drawer', 'Detail kontak') + `<div class="inspector-content">${contactIdentity(current())}</div>`, trigger);
}
function setView(view, focus = '') {
  state.view = view;
  state.load = '';
  if (view !== 'search') state.query = '';
  render({ focus });
  $('#ticket-results').scrollTop = 0;
}
function selectTicket(id) {
  if (state.selected !== id) state.inspector = false;
  state.selected = id;
  current().unread = 0;
  state.thread = true;
  state.load = '';
  const focus = !narrow.matches && visibleRows().includes(current()) && current().status !== 'queue' ? `[data-ticket="${id}"]` : '#thread-title';
  render({ bottom: true, focus });
}
function navTo(area) {
  dismiss('drawer');
  state.area = area;
  state.thread = false;
  state.inspector = false;
  render({ focus: area === 'tickets' ? `#tab-${state.view}` : '#section-title' });
}
function renderComposer(focus = '#message') {
  $('.composer').outerHTML = composer(current());
  const d = draft();
  if (d.recording) tickRecording(d);
  if (focus) ($(focus)?.checkVisibility() && !$(focus).disabled ? $(focus) : $('.compose-tools button:not([disabled])'))?.focus();
}
function updateTyping() {
  const d = draft();
  $('#quick-list').innerHTML = quickList(d);
  $('#completion').innerHTML = completion(d);
}
function setText(text) {
  const d = draft();
  d.text = text;
  d.answers = false;
  $('#message').value = text;
  updateTyping();
  $('#message').focus();
}
function tickRecording(d) {
  const display = $('#record-clock');
  if (!display || !d.recording) return;
  const elapsed = (Date.now() - d.recording) / 1000;
  const seconds = Math.floor(elapsed);
  display.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('[data-action="send-audio"]').disabled = elapsed < 1.5;
}
setInterval(() => { if ($('#record-clock')) tickRecording(draft()); }, 150);
function threadExit(title, id) {
  dismiss('operation');
  dismiss('contact-drawer');
  Object.assign(state, { selected: '', thread: false, inspector: false });
  render({ focus: `#tab-${state.view}` });
  toast('success', title, `Kasus LK-${id} diperbarui dalam simulasi.`);
}
const ticketControls = '.thread-actions > button:is([data-action="resolve"], [data-action="accept"], [data-action="reopen"]), [data-action^="accept:"], [data-action="return"], [data-action="transfer"], [data-action="delete-ticket"]';
function setTicketBusy(busy) {
  state.ticketBusy = busy;
  for (const control of document.querySelectorAll(ticketControls)) {
    control.disabled = busy;
    if (!busy) control.removeAttribute('aria-busy');
  }
}
async function ticketAction(action, row, trigger) {
  const next = { return: 'queue', resolve: 'resolved', accept: 'active', reopen: 'active' }[action];
  const permitted = { return: 'active', resolve: 'active', accept: 'queue', reopen: 'resolved' }[action];
  if (state.ticketBusy || row.status !== permitted) return;
  const screen = () => `${state.auth}:${state.area}:${state.view}:${state.selected}:${state.thread}`;
  const initial = screen();
  const operation = $('#operation');
  const menuOpener = openers.get(operation);
  if (operation.open) operation.close();
  setTicketBusy(true);
  await pause();
  setTicketBusy(false);
  const stayed = screen() === initial;
  if (failNextTicket) {
    failNextTicket = false;
    if (stayed && !document.querySelector('dialog[open]') && document.activeElement === document.body) {
      const retry = trigger.isConnected ? trigger : $(`.thread-actions [data-action="${action}"]`) || $(`[data-action="accept:${row.id}"]`);
      (retry?.checkVisibility() ? retry : menuOpener?.isConnected ? menuOpener : $('[data-action="ticket-actions"]'))?.focus();
    }
    toast('error', 'Tindakan gagal', 'Status percakapan tidak berubah. Coba lagi.');
    return;
  }
  row.status = next;
  row.owner = next === 'queue' ? '' : 'Dina';
  const title = { return: 'Percakapan dikembalikan', resolve: 'Percakapan diselesaikan', accept: 'Percakapan diambil', reopen: 'Percakapan dibuka kembali' }[action];
  const finish = () => {
    if (stayed && screen() === initial) {
      const dialog = $('dialog[open]');
      if (dialog) {
        dialog.addEventListener('close', finish, { once: true });
        return;
      }
      if (next !== 'active') return threadExit(title, row.id);
      Object.assign(state, { area: 'tickets', view: 'active' });
      selectTicket(row.id);
      $('#thread-title').focus();
    } else {
      if ($('#ticket-results')) { refreshCounts(); refreshList(); }
      const label = `Pemberitahuan (${unreadRows().length})`;
      for (const button of document.querySelectorAll('[data-action="notifications"]')) button.ariaLabel = button.title = label;
    }
    toast('success', title, `Kasus LK-${row.id} diperbarui dalam simulasi.`);
  };
  finish();
}
async function busyForm(form, work) {
  if (form.ariaBusy === 'true') return;
  const fields = [...form.querySelectorAll('input, select, textarea, button')];
  const enabled = fields.filter(el => !el.disabled);
  const close = form.closest('dialog').querySelector('header button');
  const error = form.querySelector('[role="alert"]');
  error.textContent = '';
  form.ariaBusy = 'true';
  for (const el of [...enabled, close]) el.disabled = true;
  await pause();
  for (const el of [...enabled, close]) el.disabled = false;
  form.ariaBusy = 'false';
  const message = work();
  if (message) {
    error.textContent = message;
    form.querySelector('[type="submit"]').focus();
  }
}
function readFixtureFile(file, control) {
  let html;
  if (file === 'Foto-contoh.png') html = '<img class="fixture-photo" src="fixture-photo.svg" alt="Ilustrasi loket layanan">';
  else if (/\.(wav|mp4)$/.test(file)) html = '<p>Kontrol pemutaran lokal · tanpa media asli.</p>' + button('play-demo','Putar contoh','play',true,'aria-pressed="false"');
  else if (file === 'Lokasi contoh') html = '<p>Lokasi fiktif · Loket layanan Kebumen</p><small>Tautan peta eksternal tidak dibuka dalam simulasi.</small>';
  else if (file === 'Kontak contoh') html = '<p>Reno Prakoso · 000000000200</p><small>Kontak simulasi.</small>' + button('contact-ticket','Buka percakapan kontak','plus',true);
  else html = '<small>Pratinjau nama berkas. Unduhan tersedia hanya di aplikasi produksi.</small>';
  openDialog('preview', `${dialogHead('preview', 'Pratinjau lampiran')}<div class="preview-body">${icon('file-text')}<p>${esc(file)}</p>${html}</div>`, control);
}
let selectedMessage;
function messageActions(index, control) {
  const msg = thread()[index];
  if (msg[7]) return;
  selectedMessage = index;
  const description = current().status === 'active' ? '' : '<small>Kutipan dapat digunakan setelah percakapan aktif.</small>';
  operation('Opsi pesan', `<div class="dialog-list">${button('quote','Kutip pesan','corner-up-left',true)}${description}${msg[0] === 'out' ? button('delete-message','Hapus pesan','x',true,'aria-haspopup="dialog"') : ''}${!operatorOnly && msg[0] === 'in' && !msg[3] && msg[1].includes('[Media gagal diunduh.') ? button('retry-media','Coba unduh ulang media','loader-circle',true) : ''}</div>`, control);
}
function createTicket(contactId) {
  const duplicate = rows.find(row => row.contact === contactId && row.connection === connection && row.status !== 'resolved');
  const newOpener = openers.get($('#new-ticket'));
  if (duplicate) {
    dismiss('new-ticket');
    newOpener?.focus();
    toast('error', 'Kontak sudah memiliki percakapan terbuka', `Kasus LK-${duplicate.id} tersedia dalam simulasi.`);
    return;
  }
  const id = String(nextId++), contact = contacts.get(contactId);
  dismiss('operation');
  dismiss('new-ticket');
  rows.unshift({ id, contact: contactId, name: contact.name, subject: 'Percakapan baru', summary: 'Belum ada pesan', queue: '', owner: 'Dina', time: '10:43', unread: 0, status: 'active', connection });
  messages.set(id, []);
  Object.assign(state, { view: 'active', inspector: false });
  selectTicket(id);
  $('#thread-title').focus();
  toast('success', 'Percakapan dibuat', `Kasus LK-${id} tersedia dalam simulasi.`);
}
function notificationDialog(control) {
  const unread = unreadRows();
  operation('Pemberitahuan', unread.length ? `<ul class="tickets notification-list">${unread.map(rowMarkup).join('')}</ul>` : '<p class="dialog-list">Tidak ada percakapan belum dibaca.</p>', control);
}
const account = () => `<div class="dialog-list">${button('edit-profile','Edit profil','pen',true,'aria-haspopup="dialog"')}${button('login','Keluar dari demo','log-out',true)}</div>`;
document.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control || control.disabled) return;
  const { action, area, ticket, view, file, contact, answer, emoji } = control.dataset;
  if (ticket) {
    dismiss('operation');
    state.area = 'tickets';
    return selectTicket(ticket);
  }
  if (area) return navTo(area);
  if (view) return setView(view, view === 'search' ? '#search-tickets' : `#tab-${view}`);
  if (file) return readFixtureFile(file, control);
  if (answer !== undefined) return setText(answers[answer][1].replaceAll('{name}', current().name));
  if (emoji) {
    dismiss('operation');
    return setText(draft().text + emoji);
  }
  if (contact) {
    contactSelection = contact;
    $('#contact-search').value = contacts.get(contact).name;
    $('#contact-matches').innerHTML = '';
    $('#new-form .send').disabled = false;
    return $('#new-form .send').focus();
  }
  if (!action) return;
  if (action.startsWith('message:')) return messageActions(Number(action.split(':')[1]), control);
  if (action.startsWith('accept:')) return ticketAction('accept', rows.find(row => row.id === action.split(':')[1]), control);
  if (action.startsWith('close:')) {
    const id = action.split(':')[1];
    if (id !== 'inline-inspector') return $(`#${id}`).close();
    state.inspector = false;
    return render({ focus: '[data-action="inspector"]' });
  }
  switch (action) {
    case 'theme':
      state.dark = !state.dark;
      document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
      if (state.area === 'settings') $('.other dd').textContent = state.dark ? 'Gelap' : 'Terang';
      control.outerHTML = themeButton();
      ($(`#drawer[open] [data-action="theme"]`) || $('[data-action="theme"]')).focus();
      break;
    case 'nav': state.collapsed = !state.collapsed; render({ focus: '[data-action="nav"]' }); break;
    case 'drawer': openDialog('drawer', dialogHead('drawer', 'Navigasi') + brand() + nav() + `<footer>${profileButton()}${themeButton()}</footer>`, control); break;
    case 'back':
      state.thread = false;
      state.inspector = false;
      render({ focus: visibleRows().includes(current()) && current().status !== 'queue' ? `[data-ticket="${state.selected}"]` : `#tab-${state.view}` });
      break;
    case 'inspector':
      if (state.inspector && wide.matches) { state.inspector = false; render({ focus: '[data-action="inspector"]' }); }
      else showInspector(control);
      break;
    case 'edit-contact': contactForm('edit', control); break;
    case 'attach': $('#attachment').click(); break;
    case 'remove-file': draft().files = []; renderComposer('[data-action="attach"]'); break;
    case 'remove-quote': draft().quote = ''; renderComposer(); break;
    case 'sign':
      state.sign = !state.sign;
      localStorage.setItem('signOption', String(state.sign));
      control.outerHTML = signButton();
      $('[data-action="sign"]').focus();
      break;
    case 'emoji':
      operation('Pilih emoji', `<div class="emoji-grid">${[['🙂','Senyum'],['😊','Senyum hangat'],['🙏','Terima kasih'],['👍','Jempol'],['✅','Centang'],['👋','Lambaian'],['📄','Dokumen'],['📍','Lokasi'],['🕒','Jam'],['💬','Pesan'],['💡','Ide'],['🎉','Perayaan']].map(([emoji, label]) => `<button type="button" data-emoji="${emoji}" aria-label="${label}" class="action">${emoji}</button>`).join('')}</div>`, control);
      break;
    case 'record': draft().recording = Date.now(); renderComposer('[data-action="cancel-audio"]'); break;
    case 'cancel-audio': draft().recording = 0; renderComposer('[data-action="record"]'); break;
    case 'send-audio': send('audio'); break;
    case 'quote': {
      const msg = thread()[selectedMessage];
      draft().quote = msg[1] || msg[3];
      dismiss('operation');
      renderComposer(current().status === 'active' ? '#message' : `[data-action="message:${selectedMessage}"]`);
      break;
    }
    case 'delete-message': confirmation('delete-message-form', 'Hapus pesan?', 'Pesan tetap tampil sebagai pesan dihapus dalam riwayat simulasi.', control); break;
    case 'retry-media': {
      const dialog = $('#operation');
      const msg = thread()[selectedMessage];
      const index = selectedMessage;
      dialog.innerHTML = dialogHead('operation','Memulihkan media') + '<p class="dialog-list" role="status" aria-busy="true">Memuat media contoh…</p>';
      dialog.querySelector('button').disabled = true;
      pause().then(() => {
        msg[1] = '';
        msg[3] = 'Foto-contoh.png';
        dismiss('operation');
        render({ focus: `[data-action="message:${index}"]` });
      });
      break;
    }
    case 'play-demo': {
      const play = control.getAttribute('aria-pressed') === 'false';
      control.setAttribute('aria-pressed', String(play));
      control.querySelector('span').textContent = play ? 'Jeda contoh' : 'Putar contoh';
      break;
    }
    case 'contact-ticket': dismiss('preview'); createTicket('200'); break;
    case 'retry':
      state.load = 'loading';
      $('#toast').hidden = true;
      $(`#tab-${state.view}`).focus();
      refreshList();
      setTimeout(() => {
        if (state.load !== 'loading') return;
        state.load = '';
        if ($('#ticket-results')) { refreshCounts(); refreshList(); }
      }, 650);
      break;
    case 'accept': case 'return': case 'resolve': case 'reopen': ticketAction(action, current(), control); break;
    case 'ticket-actions': operation('Aksi percakapan', `<div class="dialog-list">${secondaryActions()}${operatorOnly ? '' : deleteTicketButton()}</div>`, control); break;
    case 'ticket-more': operation('Opsi percakapan', `<div class="dialog-list">${deleteTicketButton()}</div>`, control); break;
    case 'delete-ticket': if (!operatorOnly) confirmation('delete-ticket-form','Hapus percakapan?','Kasus ini akan hilang dari daftar simulasi.',control); break;
    case 'transfer': transferDialog(control); break;
    case 'queues': operation('Unit layanan', `<div class="dialog-list">${queues.map(queue => `<label class="check"><input type="checkbox" name="queue" value="${queue}" ${state.queues.includes(queue) ? 'checked' : ''}>${queue}</label>`).join('')}<small>Tanpa pilihan, semua unit ditampilkan.</small></div>`, control); break;
    case 'notifications': notificationDialog(control); break;
    case 'profile': operation('Akun', account(), control); break;
    case 'edit-profile': operation('Edit profil contoh', operationForm('profile-form', `<label for="profile-name">Nama tampilan</label><input id="profile-name" required maxlength="60" value="${esc(state.operator)}" autofocus><small>Pengaturan akun dan kata sandi tidak dikirim.</small>`, 'Simpan'), control); break;
    case 'toast-close': $('#toast').hidden = true; if (state.notice?.isConnected && state.notice.checkVisibility()) state.notice.focus(); break;
    case 'new': newTicketDialog(control); break;
    case 'add-contact': contactForm('add', control); break;
    case 'login': dismiss('operation'); dismiss('drawer'); state.auth = true; render({ focus: '#demo-email' }); break;
  }
});
document.addEventListener('input', event => {
  const { id, value } = event.target;
  if (id === 'search-tickets') {
    if (!value.trim() && state.query) return setView('active', '#tab-active');
    state.query = value;
    refreshList();
  }
  if (id === 'contact-search') { contactSelection = ''; updateContactMatches(); }
  if (id === 'message') {
    const d = draft();
    d.text = value;
    d.answers = value.startsWith('/');
    updateTyping();
  }
});
document.addEventListener('change', event => {
  const { id, name, value, checked, files } = event.target;
  if (name === 'queue') {
    state.queues = [...$('#operation').querySelectorAll('input:checked')].map(input => input.value);
    $('#queue-count').textContent = `${state.queues.length}/${queues.length}`;
    refreshCounts(); refreshList();
  }
  if (id === 'show-all') { state.all = checked; refreshCounts(); refreshList(); }
  if (id === 'assignee') {
    const select = $('#transfer-queue');
    select.innerHTML = choices(agents[value]?.[1] || queues, 'Tidak diubah', value ? select.value : '');
  }
  if (id === 'attachment' && files.length && current().status === 'active' && !draft().busy && !draft().recording) {
    draft().files = Array.from(files, file => file.name);
    renderComposer('#staged [data-file]');
  }
});
document.addEventListener('paste', event => {
  const file = event.clipboardData?.files[0];
  if (event.target.id !== 'message' || !file || current().status !== 'active' || draft().busy || draft().recording) return;
  event.preventDefault();
  draft().files = [file.name];
  renderComposer('#staged [data-file]');
});
document.addEventListener('keydown', event => {
  if (event.target.closest('.inspector') && event.key === 'Escape') { $('[data-action="close:inline-inspector"]').click(); return; }
  if (event.target.id === 'message' && !event.isComposing) {
    const d = draft();
    if (event.key === 'Escape' && d.answers) { d.answers = false; updateTyping(); }
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send('text'); }
  }
  const view = event.target.dataset.view;
  if (!view || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const keys = Object.keys(mode), index = keys.indexOf(view);
  const next = keys[event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1 : (keys.length + index + (event.key === 'ArrowRight' ? 1 : -1)) % keys.length];
  setView(next, `#tab-${next}`);
});
async function send(kind) {
  const row = current(), d = draft();
  const text = d.text.trim();
  if (row.status !== 'active' || d.busy || (kind === 'text' && (!text || d.recording || d.files.length))) return;
  if (kind === 'audio' && (!d.recording || Date.now() - d.recording < 1500)) return;
  const list = thread();
  const payload = kind === 'text' ? [['out', text, '10:43', '', d.quote, state.sign ? state.operator : '', 1]] : (kind === 'audio' ? [audioFile] : d.files).map(name => ['out', '', '10:43', name, '', '', 1]);
  if (!payload.length) return;
  d.busy = true;
  renderComposer();
  const refreshComposer = focus => renderComposer(!$('dialog[open]') && (document.activeElement === document.body || document.activeElement.closest('.composer')) ? focus : '');
  await pause();
  d.busy = false;
  if (failNextSend) {
    failNextSend = false;
    if (current() === row && state.area === 'tickets' && !state.auth) {
      refreshComposer(kind === 'text' ? '#message' : '#completion .send');
      toast('error', 'Balasan tidak terkirim', 'Draf tetap tersedia. Tekan Kirim untuk mencoba lagi.');
    }
    return;
  }
  list.push(...payload);
  if (kind === 'text') Object.assign(d, { text: '', quote: '', answers: false });
  if (kind === 'file') d.files = [];
  if (kind === 'audio') d.recording = 0;
  row.time = '10:43';
  row.summary = kind === 'text' ? text : payload.at(-1)[3];
  if (!rows.includes(row)) return;
  rows.splice(rows.indexOf(row), 1);
  rows.unshift(row);
  if (current() === row && state.area === 'tickets' && !state.auth) {
    const transcript = $('#transcript');
    transcript.querySelector('ol').insertAdjacentHTML('beforeend', payload.map((msg, index) => messageMarkup(msg, list.length - payload.length + index)).join(''));
    if (!$('dialog[open]')) transcript.scrollTop = transcript.scrollHeight;
    refreshComposer('#message');
    if (!document.activeElement.closest('#ticket-results')) refreshList();
    toast('success', 'Balasan terkirim', 'Pesan ditambahkan ke riwayat simulasi.');
  } else if ($('#ticket-results') && !document.activeElement.matches('.ticket')) refreshList();
}
document.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  switch (form.id) {
    case 'login-form': state.auth = false; render({ bottom: true, focus: `#tab-${state.view}` }); break;
    case 'compose': send(draft().files.length ? 'file' : 'text'); break;
    case 'new-form': if (contactSelection) busyForm(form, () => createTicket(contactSelection)); break;
    case 'contact-add-form': case 'contact-edit-form': {
      const name = $('#contact-name').value.trim(), number = $('#contact-number').value, notes = $('#contact-notes').value.trim();
      const editing = form.id === 'contact-edit-form';
      const contactId = editing ? current().contact : String(nextId++);
      return busyForm(form, () => {
        if (!name) return 'Isi nama kontak.';
        if ([...contacts].some(([id, item]) => id !== contactId && item.number === number)) return 'Nomor contoh sudah digunakan.';
        contacts.set(contactId, { name, number, notes });
        if (!editing) return createTicket(contactId);
        for (const row of rows) if (row.contact === contactId) row.name = name;
        dismiss('operation');
        dismiss('contact-drawer');
        render({ focus: '.inspector [data-action="edit-contact"]' });
        if (!wide.matches) {
          showInspector($('[data-action="inspector"]'));
          $('#contact-drawer [data-action="edit-contact"]').focus();
        }
      });
    }
    case 'profile-form': {
      const name = $('#profile-name').value.trim();
      return busyForm(form, () => {
        if (!name) return 'Isi nama tampilan.';
        state.operator = name;
        dismiss('operation');
        for (const item of document.querySelectorAll('[data-action="profile"]')) item.outerHTML = profileButton();
        ($('#drawer[open] [data-action="profile"]') || $('[data-action="profile"]')).focus();
      });
    }
    case 'transfer-form': {
      const row = current(), assignee = $('#assignee').value, queue = $('#transfer-queue').value;
      const connection = $('#transfer-connection')?.value;
      return busyForm(form, () => {
        if (!assignee && !queue && (!connection || connection === row.connection)) return 'Pilih petugas, unit layanan, atau koneksi lain.';
        if (failNextTicket) { failNextTicket = false; return 'Pengalihan gagal. Pilihan Anda belum berubah.'; }
        if (assignee) row.owner = assignee;
        if (queue) {
          row.queue = queue;
          if (!assignee) { row.status = 'queue'; row.owner = ''; }
        }
        if (connection) row.connection = connection;
        threadExit('Percakapan dialihkan', row.id);
      });
    }
    case 'delete-ticket-form': {
      const row = current();
      return busyForm(form, () => {
        if (operatorOnly) return 'Tidak ada izin menghapus percakapan.';
        rows.splice(rows.indexOf(row), 1);
        messages.delete(row.id);
        drafts.delete(row.id);
        threadExit('Percakapan dihapus', row.id);
      });
    }
    case 'delete-message-form': {
      const index = selectedMessage, msg = thread()[index];
      return busyForm(form, () => {
        if (msg[0] !== 'out') return 'Hanya pesan Anda yang dapat dihapus.';
        msg[7] = true;
        dismiss('operation');
        render({ focus: '#transcript' });
      });
    }
  }
});
function syncInspector(focus = '[data-action="close:inline-inspector"]') {
  if (!state.inspector || $('#operation').open) return false;
  const popup = $('#contact-drawer').open;
  if (wide.matches ? !popup && $('.inspector') : popup) return false;
  if (narrow.matches) state.thread = true;
  dismiss('contact-drawer');
  render({ focus: wide.matches ? `.inspector ${focus}` : '[data-action="inspector"]' });
  if (!wide.matches) {
    showInspector($('[data-action="inspector"]'));
    $(`#contact-drawer ${focus}`)?.focus();
  }
  return true;
}
wide.addEventListener('change', () => syncInspector());
narrow.addEventListener('change', () => {
  if (narrow.matches && !state.thread && (state.inspector || document.activeElement.closest('.conversation') || [...openers.values()].some(opener => opener?.closest('.conversation')))) {
    state.thread = true;
    $('.workspace')?.classList.add('show-thread');
  }
  if (!narrow.matches && $('#drawer').open && !$('#operation').open) {
    dismiss('drawer');
    $('[data-action="nav"]')?.focus();
  }
});
render({ bottom: true });
if (state.load === 'error') toast('error', 'Daftar gagal dimuat', 'Muat ulang kotak masuk untuk melanjutkan.');
