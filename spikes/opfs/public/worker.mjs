const scope = 'prompt-souko-phase02-opfs-probe';
const fixture = '合成データ🌱\n2行目';
let db;
let sqliteVersion;

function reply(state, result) {
  self.postMessage({ state, result });
}

function snapshot() {
  return {
    sqliteVersion,
    vfs: db.dbVfsName(),
    crossOriginIsolated: self.crossOriginIsolated,
    integrity: db.selectValue('PRAGMA integrity_check'),
    rows: db.selectObjects('SELECT id, body, revisions FROM probe ORDER BY id')
  };
}

function run({ data: command }) {
  try {
    if (command === 'write') {
      db.exec({
        sql: `INSERT INTO probe VALUES (1, ?, 1)
              ON CONFLICT(id) DO UPDATE SET revisions = revisions + 1`,
        bind: [fixture]
      });
    } else if (command === 'rollback') {
      const cancelled = new Error('検証用の取消');
      try {
        db.transaction(() => {
          db.exec("INSERT INTO probe VALUES (2, 'cancelled', 1)");
          throw cancelled;
        });
      } catch (error) {
        if (error !== cancelled) throw error;
      }
    }
    reply('ready', { command, ...snapshot() });
  } catch (error) {
    reply('error', { error: error.message });
  }
}

try {
  if (!self.isSecureContext || !navigator.storage?.getDirectory) {
    throw new Error(`OPFS Workerの要件を満たしていません（secureContext=${self.isSecureContext}, getDirectory=${typeof navigator.storage?.getDirectory}）。`);
  }
  const { default: init } = await import('./vendor/index.mjs');
  const sqlite = await init();
  sqliteVersion = sqlite.version.libVersion;
  const pool = await sqlite.installOpfsSAHPoolVfs({
    directory: scope,
    preserveOnInitFailure: true
  });
  db = new pool.OpfsSAHPoolDb('/probe.sqlite3');
  db.exec('CREATE TABLE IF NOT EXISTS probe(id INTEGER PRIMARY KEY, body TEXT NOT NULL, revisions INTEGER NOT NULL)');
  self.onmessage = run;
  reply('ready', snapshot());
} catch (error) {
  db?.close();
  reply('error', { error: error.message });
}
