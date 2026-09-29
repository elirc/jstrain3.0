import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', '..', 'data', 'store.db');

export function createDatabase(dbPath = process.env.DB_PATH || DB_PATH) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const database = new Database(dbPath);
  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');
  return database;
}

let defaultDatabase;
function getDefaultDatabase() {
  if (!defaultDatabase) defaultDatabase = createDatabase();
  return defaultDatabase;
}

// Keep route imports side-effect free. The production database is opened only
// when the executable path initializes it or a default route is actually used.
const db = new Proxy({}, {
  get(_target, property) {
    const value = getDefaultDatabase()[property];
    return typeof value === 'function' ? value.bind(getDefaultDatabase()) : value;
  },
});

export function initializeDatabase(database = db) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  database.exec(schema);
}

export function closeDefaultDatabase() {
  if (defaultDatabase) {
    defaultDatabase.close();
    defaultDatabase = undefined;
  }
}

export default db;
