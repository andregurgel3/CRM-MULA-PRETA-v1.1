const express = require('express');
const cors = require('cors');
const path = require('path');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ═══════════════════════════════════════════════════════════
// DATABASE SCHEMA
// ═══════════════════════════════════════════════════════════
const db = new Database(path.join(__dirname, 'mulapreta.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT DEFAULT '',
    av TEXT DEFAULT '',
    email TEXT UNIQUE NOT NULL,
    pw TEXT NOT NULL,
    accessLevel TEXT DEFAULT 'consultor',
    clients INTEGER DEFAULT 0,
    deals INTEGER DEFAULT 0,
    rev REAL DEFAULT 0,
    tgt REAL DEFAULT 0,
    meets INTEGER DEFAULT 0,
    calls INTEGER DEFAULT 0,
    emails INTEGER DEFAULT 0,
    tOk INTEGER DEFAULT 0,
    tPd INTEGER DEFAULT 0,
    isAdmin INTEGER DEFAULT 0,
    active INTEGER DEFAULT 1,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    type TEXT DEFAULT 'physical',
    active INTEGER DEFAULT 1,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS architects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    firm TEXT DEFAULT '',
    city TEXT DEFAULT '',
    status TEXT DEFAULT 'prospect',
    tier TEXT DEFAULT 'bronze',
    projects INTEGER DEFAULT 0,
    rev REAL DEFAULT 0,
    sat INTEGER DEFAULT 70,
    av TEXT DEFAULT '',
    lastC TEXT DEFAULT '',
    nextF TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT DEFAULT '09:00',
    dur INTEGER DEFAULT 60,
    type TEXT DEFAULT 'reuniao',
    loc TEXT DEFAULT '',
    parts TEXT DEFAULT '[]',
    arch TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    createdBy INTEGER DEFAULT 0,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    m TEXT NOT NULL,
    v REAL DEFAULT 0,
    t REAL DEFAULT 0,
    year TEXT DEFAULT '2026',
    storeId INTEGER DEFAULT 1,
    monthNum INTEGER DEFAULT 1,
    yearNum INTEGER DEFAULT 2026,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pipeline (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    s TEXT NOT NULL,
    n INTEGER DEFAULT 0,
    v REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS seasons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    period TEXT DEFAULT '',
    status TEXT DEFAULT 'upcoming',
    rules TEXT DEFAULT '[]',
    prizes TEXT DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS archpoints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    archId INTEGER NOT NULL,
    seasonId INTEGER NOT NULL,
    sales TEXT DEFAULT '[]',
    bonus INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS interactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    archId INTEGER NOT NULL,
    type TEXT DEFAULT 'note',
    date TEXT NOT NULL,
    time TEXT DEFAULT '09:00',
    userId INTEGER DEFAULT 0,
    title TEXT NOT NULL,
    notes TEXT DEFAULT '',
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    archId INTEGER,
    assignee INTEGER DEFAULT 0,
    due TEXT NOT NULL,
    priority TEXT DEFAULT 'medium',
    status TEXT DEFAULT 'pending',
    description TEXT DEFAULT '',
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS deals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    archId INTEGER,
    assignee INTEGER DEFAULT 0,
    value REAL DEFAULT 0,
    stage TEXT DEFAULT 'prospeccao',
    prob INTEGER DEFAULT 20,
    expected TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created TEXT DEFAULT '',
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER NOT NULL,
    period TEXT DEFAULT 'monthly',
    month TEXT DEFAULT '',
    quarter TEXT DEFAULT '',
    year TEXT DEFAULT '',
    target REAL DEFAULT 0,
    achieved REAL DEFAULT 0,
    description TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    archId INTEGER NOT NULL,
    userId INTEGER DEFAULT 0,
    date TEXT NOT NULL,
    text TEXT NOT NULL,
    createdAt TEXT DEFAULT (datetime('now'))
  );
`);

// Migration: add columns if missing (for existing databases)
function safeAddColumn(table, column, definition) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`Added column ${column} to ${table}`);
  } catch (e) {
    // Column already exists
  }
}
safeAddColumn('users', 'accessLevel', "TEXT DEFAULT 'consultor'");
safeAddColumn('sales', 'storeId', 'INTEGER DEFAULT 1');
safeAddColumn('sales', 'monthNum', 'INTEGER DEFAULT 1');
safeAddColumn('sales', 'yearNum', 'INTEGER DEFAULT 2026');

// ═══════════════════════════════════════════════════════════
// SEED DATA (only on first run)
// ═══════════════════════════════════════════════════════════
function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) {
    // Check stores exist (migration scenario)
    const storeCount = db.prepare('SELECT COUNT(*) as c FROM stores').get().c;
    if (storeCount === 0) seedStores();
    const settingsCount = db.prepare('SELECT COUNT(*) as c FROM settings').get().c;
    if (settingsCount === 0) seedSettings();
    return;
  }

  console.log('Seeding initial data...');
  seedStores();
  seedSettings();
  seedUsers();
  seedMinimalData();
  console.log('Seed complete.');
}

function seedStores() {
  const insert = db.prepare('INSERT INTO stores (name, code, type) VALUES (?, ?, ?)');
  insert.run('São Paulo', 'SP', 'physical');
  insert.run('Natal', 'Natal', 'physical');
  insert.run('Royalties', 'Royalties', 'royalty');
}

function seedSettings() {
  const insert = db.prepare('INSERT INTO settings (key, value, description) VALUES (?, ?, ?)');
  insert.run('royalties_markup', '3', 'Multiplicador para converter valor de royalties em valor representativo de vendas');
  insert.run('consultor_sales_window_months', '3', 'Quantos meses recentes o consultor pode ver de vendas');
  insert.run('app_name', 'Mula Preta CRM', 'Nome do aplicativo');
}

function seedUsers() {
  // Admin (you)
  db.prepare('INSERT INTO users (id, name, role, av, email, pw, isAdmin, accessLevel) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(0, 'Administrador', 'Admin', 'AD', 'admin@mulapreta.com', 'admin123', 1, 'admin');

  // Test users — one per access level
  const insert = db.prepare('INSERT INTO users (name, role, av, email, pw, accessLevel) VALUES (?, ?, ?, ?, ?, ?)');
  insert.run('Diretor Teste', 'Diretor', 'DT', 'diretor@mulapreta.com', 'diretor123', 'diretor');
  insert.run('Gerente Teste', 'Gerente', 'GT', 'gerente@mulapreta.com', 'gerente123', 'gerente');
  insert.run('Consultor Teste', 'Consultor', 'CT', 'consultor@mulapreta.com', 'consultor123', 'consultor');
}

function seedMinimalData() {
  // 1 architect for testing
  db.prepare('INSERT INTO architects (name, firm, city, status, tier, projects, rev, sat, av, lastC, nextF, notes, phone, email, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'Arquiteto Exemplo', 'Studio Exemplo', 'São Paulo', 'ativo', 'gold', 1, 0, 80, 'AE', '', '', 'Arquiteto de exemplo para teste.', '11999999999', 'exemplo@email.com', '[]'
  );

  // Pipeline (default 5 stages, all zeros)
  const pipeInsert = db.prepare('INSERT INTO pipeline (s, n, v) VALUES (?, ?, ?)');
  [['Prospecção',0,0],['Qualificação',0,0],['Proposta',0,0],['Negociação',0,0],['Fechamento',0,0]].forEach(function(r) { pipeInsert.run.apply(pipeInsert, r); });

  // 1 active season (empty)
  db.prepare('INSERT INTO seasons (name, period, status, rules, prizes) VALUES (?, ?, ?, ?, ?)').run(
    'Season 1 · 2026.1', 'Jan–Jun 2026', 'active', '[]', '[]'
  );
}
seedIfEmpty();

// ═══════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════
function parseJsonField(row, fields) {
  if (!row) return row;
  fields.forEach(function(f) {
    if (row[f] && typeof row[f] === 'string') {
      try { row[f] = JSON.parse(row[f]); } catch(e) {}
    }
  });
  return row;
}
function parseJsonRows(rows, fields) {
  return rows.map(function(r) { return parseJsonField(r, fields); });
}

// Permission helper
var ACCESS_LEVELS = ['consultor', 'gerente', 'diretor', 'admin'];
function levelOrder(level) { return ACCESS_LEVELS.indexOf(level || 'consultor'); }
function hasMinLevel(userLevel, minLevel) {
  return levelOrder(userLevel) >= levelOrder(minLevel);
}

// Get current month info
function currentMonthYear() {
  var now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

// ═══════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════
app.post('/api/login', function(req, res) {
  var user = db.prepare('SELECT * FROM users WHERE email = ? AND pw = ? AND active = 1').get(req.body.email, req.body.pw);
  if (!user) return res.status(401).json({ error: 'Credenciais inválidas' });
  if (user.isAdmin) user.accessLevel = 'admin';
  res.json(user);
});

// ═══════════════════════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════════════════════
app.get('/api/settings', function(req, res) {
  var rows = db.prepare('SELECT * FROM settings').all();
  var obj = {};
  rows.forEach(function(r) { obj[r.key] = r.value; });
  res.json(obj);
});
app.put('/api/settings/:key', function(req, res) {
  var key = req.params.key;
  var value = String(req.body.value);
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  res.json({ key: key, value: value });
});

// ═══════════════════════════════════════════════════════════
// STORES
// ═══════════════════════════════════════════════════════════
app.get('/api/stores', function(req, res) {
  res.json(db.prepare('SELECT * FROM stores WHERE active = 1 ORDER BY id').all());
});
app.post('/api/stores', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO stores (name, code, type) VALUES (?, ?, ?)').run(b.name, b.code, b.type || 'physical');
  res.json(db.prepare('SELECT * FROM stores WHERE id = ?').get(r.lastInsertRowid));
});
app.put('/api/stores/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE stores SET name = ?, code = ?, type = ? WHERE id = ?').run(b.name, b.code, b.type || 'physical', req.params.id);
  res.json(db.prepare('SELECT * FROM stores WHERE id = ?').get(req.params.id));
});
app.delete('/api/stores/:id', function(req, res) {
  db.prepare('UPDATE stores SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// USERS (Team)
// ═══════════════════════════════════════════════════════════
app.get('/api/users', function(req, res) {
  res.json(db.prepare('SELECT * FROM users WHERE isAdmin = 0 AND active = 1 ORDER BY name').all());
});
app.post('/api/users', function(req, res) {
  var b = req.body;
  var av = b.av || (b.name || '').split(' ').map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  var r = db.prepare('INSERT INTO users (name, role, av, email, pw, accessLevel, clients, deals, rev, tgt, meets, calls, emails, tOk, tPd) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(b.name, b.role||'', av, b.email, b.pw||'123456', b.accessLevel||'consultor', b.clients||0, b.deals||0, b.rev||0, b.tgt||0, b.meets||0, b.calls||0, b.emails||0, b.tOk||0, b.tPd||0);
  res.json(db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid));
});
app.put('/api/users/:id', function(req, res) {
  var b = req.body; var id = req.params.id;
  var av = b.av || (b.name || '').split(' ').map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  db.prepare('UPDATE users SET name=?, role=?, av=?, email=?, pw=?, accessLevel=?, clients=?, deals=?, rev=?, tgt=?, meets=?, calls=?, emails=?, tOk=?, tPd=? WHERE id=?').run(b.name, b.role||'', av, b.email, b.pw||'123456', b.accessLevel||'consultor', b.clients||0, b.deals||0, b.rev||0, b.tgt||0, b.meets||0, b.calls||0, b.emails||0, b.tOk||0, b.tPd||0, id);
  res.json(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
});
app.delete('/api/users/:id', function(req, res) {
  var id = req.params.id;
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  db.prepare('DELETE FROM goals WHERE userId = ?').run(id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// ARCHITECTS
// ═══════════════════════════════════════════════════════════
app.get('/api/architects', function(req, res) {
  res.json(parseJsonRows(db.prepare('SELECT * FROM architects ORDER BY name').all(), ['tags']));
});
app.post('/api/architects', function(req, res) {
  var b = req.body;
  var av = b.av || (b.name || '').split(' ').map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  var r = db.prepare('INSERT INTO architects (name, firm, city, status, tier, projects, rev, sat, av, lastC, nextF, notes, phone, email, tags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(b.name, b.firm||'', b.city||'', b.status||'prospect', b.tier||'bronze', b.projects||0, b.rev||0, b.sat||70, av, b.lastC||'', b.nextF||'', b.notes||'', b.phone||'', b.email||'', JSON.stringify(b.tags||[]));
  res.json(parseJsonField(db.prepare('SELECT * FROM architects WHERE id = ?').get(r.lastInsertRowid), ['tags']));
});
app.post('/api/architects/bulk', function(req, res) {
  var items = req.body;
  var insert = db.prepare('INSERT INTO architects (name, firm, city, status, tier, projects, rev, sat, av, lastC, nextF, notes, tags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  var tx = db.transaction(function(list) {
    list.forEach(function(b) {
      var av = (b.name || '').split(' ').map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
      insert.run(b.name||'', b.firm||'', b.city||'', b.status||'prospect', b.tier||'bronze', b.projects||0, b.rev||0, b.sat||70, av, b.lastC||'', b.nextF||'', b.notes||'', JSON.stringify(b.tags||[]));
    });
  });
  tx(items);
  res.json(parseJsonRows(db.prepare('SELECT * FROM architects ORDER BY name').all(), ['tags']));
});
app.put('/api/architects/:id', function(req, res) {
  var b = req.body; var id = req.params.id;
  var av = b.av || (b.name || '').split(' ').map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  db.prepare('UPDATE architects SET name=?, firm=?, city=?, status=?, tier=?, projects=?, rev=?, sat=?, av=?, lastC=?, nextF=?, notes=?, phone=?, email=?, tags=? WHERE id=?').run(b.name, b.firm||'', b.city||'', b.status||'prospect', b.tier||'bronze', b.projects||0, b.rev||0, b.sat||70, av, b.lastC||'', b.nextF||'', b.notes||'', b.phone||'', b.email||'', JSON.stringify(b.tags||[]), id);
  res.json(parseJsonField(db.prepare('SELECT * FROM architects WHERE id = ?').get(id), ['tags']));
});
app.delete('/api/architects/:id', function(req, res) {
  var id = req.params.id;
  db.prepare('DELETE FROM architects WHERE id = ?').run(id);
  db.prepare('DELETE FROM interactions WHERE archId = ?').run(id);
  db.prepare('DELETE FROM comments WHERE archId = ?').run(id);
  db.prepare('UPDATE tasks SET archId = NULL WHERE archId = ?').run(id);
  db.prepare('UPDATE deals SET archId = NULL WHERE archId = ?').run(id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// EVENTS
// ═══════════════════════════════════════════════════════════
app.get('/api/events', function(req, res) {
  res.json(parseJsonRows(db.prepare('SELECT * FROM events ORDER BY date, time').all(), ['parts']));
});
app.post('/api/events', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO events (title, date, time, dur, type, loc, parts, arch, notes, createdBy) VALUES (?,?,?,?,?,?,?,?,?,?)').run(b.title, b.date, b.time||'09:00', b.dur||60, b.type||'reuniao', b.loc||'', JSON.stringify(b.parts||[]), b.arch||'', b.notes||'', b.createdBy||0);
  res.json(parseJsonField(db.prepare('SELECT * FROM events WHERE id = ?').get(r.lastInsertRowid), ['parts']));
});
app.put('/api/events/:id', function(req, res) {
  var b = req.body; var id = req.params.id;
  db.prepare('UPDATE events SET title=?, date=?, time=?, dur=?, type=?, loc=?, parts=?, arch=?, notes=? WHERE id=?').run(b.title, b.date, b.time||'09:00', b.dur||60, b.type||'reuniao', b.loc||'', JSON.stringify(b.parts||[]), b.arch||'', b.notes||'', id);
  res.json(parseJsonField(db.prepare('SELECT * FROM events WHERE id = ?').get(id), ['parts']));
});
app.delete('/api/events/:id', function(req, res) {
  db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// SALES (with store + month/year as numbers for filtering)
// ═══════════════════════════════════════════════════════════
var MONTH_MAP = { 'Jan':1, 'Fev':2, 'Mar':3, 'Abr':4, 'Mai':5, 'Jun':6, 'Jul':7, 'Ago':8, 'Set':9, 'Out':10, 'Nov':11, 'Dez':12 };

function inferMonthNum(m) {
  return MONTH_MAP[m] || 1;
}
function inferYearNum(yearStr) {
  if (!yearStr) return 2026;
  var match = String(yearStr).match(/(\d{4})/);
  return match ? parseInt(match[1]) : 2026;
}

app.get('/api/sales', function(req, res) {
  res.json(db.prepare('SELECT * FROM sales ORDER BY yearNum, monthNum').all());
});
app.post('/api/sales', function(req, res) {
  var b = req.body;
  if (Array.isArray(b)) {
    var insert = db.prepare('INSERT INTO sales (m, v, t, year, storeId, monthNum, yearNum) VALUES (?,?,?,?,?,?,?)');
    var tx = db.transaction(function(list) {
      list.forEach(function(s) {
        insert.run(s.m, s.v||0, s.t||0, s.year||'2026', s.storeId||1, s.monthNum || inferMonthNum(s.m), s.yearNum || inferYearNum(s.year));
      });
    });
    tx(b);
    res.json(db.prepare('SELECT * FROM sales ORDER BY yearNum, monthNum').all());
  } else {
    var r = db.prepare('INSERT INTO sales (m, v, t, year, storeId, monthNum, yearNum) VALUES (?,?,?,?,?,?,?)').run(b.m, b.v||0, b.t||0, b.year||'2026', b.storeId||1, b.monthNum || inferMonthNum(b.m), b.yearNum || inferYearNum(b.year));
    res.json(db.prepare('SELECT * FROM sales WHERE id = ?').get(r.lastInsertRowid));
  }
});
app.put('/api/sales/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE sales SET m=?, v=?, t=?, year=?, storeId=?, monthNum=?, yearNum=? WHERE id=?').run(b.m, b.v||0, b.t||0, b.year||'2026', b.storeId||1, b.monthNum || inferMonthNum(b.m), b.yearNum || inferYearNum(b.year), req.params.id);
  res.json(db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id));
});
app.delete('/api/sales/:id', function(req, res) {
  db.prepare('DELETE FROM sales WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// PIPELINE
// ═══════════════════════════════════════════════════════════
app.get('/api/pipeline', function(req, res) {
  res.json(db.prepare('SELECT * FROM pipeline ORDER BY id').all());
});
app.put('/api/pipeline/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE pipeline SET s=?, n=?, v=? WHERE id=?').run(b.s, b.n||0, b.v||0, req.params.id);
  res.json(db.prepare('SELECT * FROM pipeline WHERE id = ?').get(req.params.id));
});

// ═══════════════════════════════════════════════════════════
// SEASONS
// ═══════════════════════════════════════════════════════════
app.get('/api/seasons', function(req, res) {
  res.json(parseJsonRows(db.prepare('SELECT * FROM seasons ORDER BY id').all(), ['rules', 'prizes']));
});
app.post('/api/seasons', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO seasons (name, period, status, rules, prizes) VALUES (?,?,?,?,?)').run(b.name, b.period||'', b.status||'upcoming', JSON.stringify(b.rules||[]), JSON.stringify(b.prizes||[]));
  res.json(parseJsonField(db.prepare('SELECT * FROM seasons WHERE id = ?').get(r.lastInsertRowid), ['rules', 'prizes']));
});
app.put('/api/seasons/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE seasons SET name=?, period=?, status=?, rules=?, prizes=? WHERE id=?').run(b.name, b.period||'', b.status||'upcoming', JSON.stringify(b.rules||[]), JSON.stringify(b.prizes||[]), req.params.id);
  res.json(parseJsonField(db.prepare('SELECT * FROM seasons WHERE id = ?').get(req.params.id), ['rules', 'prizes']));
});
app.delete('/api/seasons/:id', function(req, res) {
  var id = req.params.id;
  db.prepare('DELETE FROM seasons WHERE id = ?').run(id);
  db.prepare('DELETE FROM archpoints WHERE seasonId = ?').run(id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// ARCH POINTS
// ═══════════════════════════════════════════════════════════
app.get('/api/archpoints', function(req, res) {
  res.json(parseJsonRows(db.prepare('SELECT * FROM archpoints ORDER BY id').all(), ['sales']));
});
app.post('/api/archpoints', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO archpoints (archId, seasonId, sales, bonus) VALUES (?,?,?,?)').run(b.archId, b.seasonId, JSON.stringify(b.sales||[]), b.bonus||0);
  res.json(parseJsonField(db.prepare('SELECT * FROM archpoints WHERE id = ?').get(r.lastInsertRowid), ['sales']));
});
app.put('/api/archpoints/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE archpoints SET archId=?, seasonId=?, sales=?, bonus=? WHERE id=?').run(b.archId, b.seasonId, JSON.stringify(b.sales||[]), b.bonus||0, req.params.id);
  res.json(parseJsonField(db.prepare('SELECT * FROM archpoints WHERE id = ?').get(req.params.id), ['sales']));
});
app.delete('/api/archpoints/:id', function(req, res) {
  db.prepare('DELETE FROM archpoints WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// INTERACTIONS
// ═══════════════════════════════════════════════════════════
app.get('/api/interactions', function(req, res) {
  res.json(db.prepare('SELECT * FROM interactions ORDER BY date DESC, time DESC').all());
});
app.post('/api/interactions', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO interactions (archId, type, date, time, userId, title, notes) VALUES (?,?,?,?,?,?,?)').run(b.archId, b.type||'note', b.date, b.time||'09:00', b.userId||0, b.title, b.notes||'');
  if (b.archId) {
    db.prepare('UPDATE architects SET lastC = ? WHERE id = ?').run(b.date, b.archId);
  }
  res.json(db.prepare('SELECT * FROM interactions WHERE id = ?').get(r.lastInsertRowid));
});
app.put('/api/interactions/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE interactions SET type=?, date=?, time=?, title=?, notes=? WHERE id=?').run(b.type||'note', b.date, b.time||'09:00', b.title, b.notes||'', req.params.id);
  res.json(db.prepare('SELECT * FROM interactions WHERE id = ?').get(req.params.id));
});
app.delete('/api/interactions/:id', function(req, res) {
  db.prepare('DELETE FROM interactions WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// TASKS
// ═══════════════════════════════════════════════════════════
function taskWithDesc(t) { if (t) t.desc = t.description; return t; }
app.get('/api/tasks', function(req, res) {
  var rows = db.prepare('SELECT * FROM tasks ORDER BY due').all();
  res.json(rows.map(taskWithDesc));
});
app.post('/api/tasks', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO tasks (title, archId, assignee, due, priority, status, description) VALUES (?,?,?,?,?,?,?)').run(b.title, b.archId || null, b.assignee||0, b.due, b.priority||'medium', b.status||'pending', b.desc || b.description || '');
  res.json(taskWithDesc(db.prepare('SELECT * FROM tasks WHERE id = ?').get(r.lastInsertRowid)));
});
app.put('/api/tasks/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE tasks SET title=?, archId=?, assignee=?, due=?, priority=?, status=?, description=? WHERE id=?').run(b.title, b.archId || null, b.assignee||0, b.due, b.priority||'medium', b.status||'pending', b.desc || b.description || '', req.params.id);
  res.json(taskWithDesc(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id)));
});
app.delete('/api/tasks/:id', function(req, res) {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// DEALS
// ═══════════════════════════════════════════════════════════
app.get('/api/deals', function(req, res) {
  res.json(db.prepare('SELECT * FROM deals ORDER BY id DESC').all());
});
app.post('/api/deals', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO deals (title, archId, assignee, value, stage, prob, expected, notes, created) VALUES (?,?,?,?,?,?,?,?,?)').run(b.title, b.archId || null, b.assignee||0, b.value||0, b.stage||'prospeccao', b.prob||20, b.expected||'', b.notes||'', b.created||'');
  res.json(db.prepare('SELECT * FROM deals WHERE id = ?').get(r.lastInsertRowid));
});
app.put('/api/deals/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE deals SET title=?, archId=?, assignee=?, value=?, stage=?, prob=?, expected=?, notes=? WHERE id=?').run(b.title, b.archId || null, b.assignee||0, b.value||0, b.stage||'prospeccao', b.prob||20, b.expected||'', b.notes||'', req.params.id);
  res.json(db.prepare('SELECT * FROM deals WHERE id = ?').get(req.params.id));
});
app.delete('/api/deals/:id', function(req, res) {
  db.prepare('DELETE FROM deals WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// GOALS
// ═══════════════════════════════════════════════════════════
function goalWithDesc(g) { if (g) g.desc = g.description; return g; }
app.get('/api/goals', function(req, res) {
  var rows = db.prepare('SELECT * FROM goals ORDER BY userId, period').all();
  res.json(rows.map(goalWithDesc));
});
app.post('/api/goals', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO goals (userId, period, month, quarter, year, target, achieved, description) VALUES (?,?,?,?,?,?,?,?)').run(b.userId, b.period||'monthly', b.month||'', b.quarter||'', b.year||'', b.target||0, b.achieved||0, b.desc || b.description || '');
  res.json(goalWithDesc(db.prepare('SELECT * FROM goals WHERE id = ?').get(r.lastInsertRowid)));
});
app.put('/api/goals/:id', function(req, res) {
  var b = req.body;
  db.prepare('UPDATE goals SET userId=?, period=?, month=?, quarter=?, year=?, target=?, achieved=?, description=? WHERE id=?').run(b.userId, b.period||'monthly', b.month||'', b.quarter||'', b.year||'', b.target||0, b.achieved||0, b.desc || b.description || '', req.params.id);
  res.json(goalWithDesc(db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id)));
});
app.delete('/api/goals/:id', function(req, res) {
  db.prepare('DELETE FROM goals WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// COMMENTS
// ═══════════════════════════════════════════════════════════
app.get('/api/comments', function(req, res) {
  res.json(db.prepare('SELECT * FROM comments ORDER BY date DESC').all());
});
app.post('/api/comments', function(req, res) {
  var b = req.body;
  var r = db.prepare('INSERT INTO comments (archId, userId, date, text) VALUES (?,?,?,?)').run(b.archId, b.userId||0, b.date, b.text);
  res.json(db.prepare('SELECT * FROM comments WHERE id = ?').get(r.lastInsertRowid));
});
app.delete('/api/comments/:id', function(req, res) {
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════
// SERVE FRONTEND
// ═══════════════════════════════════════════════════════════
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', function(req, res) {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', function() {
  console.log('Mula Preta CRM running on port ' + PORT);
});
