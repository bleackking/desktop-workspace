/**
 * SQLite 迁移定义。
 * 每个迁移在单独事务内执行，后续版本仅允许追加，不修改已发布迁移。
 */
import type Database from 'better-sqlite3'

export interface DatabaseMigration {
  version: number
  description: string
  migrate: (database: Database.Database) => void
}

export const DATABASE_MIGRATIONS: DatabaseMigration[] = [
  {
    version: 1,
    description: '创建应用迁移记录表',
    migrate(database) {
      database.exec(
        'CREATE TABLE IF NOT EXISTS app_migrations (version INTEGER PRIMARY KEY, description TEXT NOT NULL, applied_at TEXT NOT NULL);',
      )
    },
  },
  {
    version: 2,
    description: '创建条目、分类、标签及关联表',
    migrate(database) {
      database.exec(
        `CREATE TABLE categories (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE, color TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE items (id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('note', 'todo')), title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', content_format TEXT NOT NULL DEFAULT 'markdown', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived', 'deleted')), todo_status TEXT CHECK(todo_status IN ('pending', 'completed')), priority TEXT NOT NULL DEFAULT 'none' CHECK(priority IN ('none', 'low', 'medium', 'high')), category_id TEXT REFERENCES categories(id) ON DELETE SET NULL, is_favorite INTEGER NOT NULL DEFAULT 0, due_at TEXT, completed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT, deleted_at TEXT, revision INTEGER NOT NULL DEFAULT 1); CREATE TABLE item_tags (item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE, created_at TEXT NOT NULL, PRIMARY KEY (item_id, tag_id)); CREATE INDEX idx_items_status_updated_at ON items(status, updated_at DESC); CREATE INDEX idx_items_category_id ON items(category_id); CREATE INDEX idx_items_due_at ON items(due_at); CREATE INDEX idx_item_tags_tag_id ON item_tags(tag_id);`,
      )
      const now = new Date().toISOString()
      const insert = database.prepare(
        'INSERT OR IGNORE INTO categories (id, name, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      insert.run('4e5435f8-f980-4e12-86cc-62a529497591', '工作', '#3978f6', 1, now, now)
      insert.run('f678ef0b-4d66-4e86-9f18-50a340b6b0ee', '学习', '#4fc18f', 2, now, now)
      insert.run('36cad037-64be-4ea6-a7c5-68bc3fb2bfad', '生活', '#f4a700', 3, now, now)
    },
  },
  {
    version: 3,
    description: '创建提醒规则与提醒实例表',
    migrate(database) {
      database.exec(
        `CREATE TABLE reminder_rules (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('once', 'recurring')), timezone TEXT NOT NULL, scheduled_at TEXT, recurrence_json TEXT, status TEXT NOT NULL CHECK(status IN ('active', 'paused', 'cancelled', 'completed')), source_text TEXT, parse_snapshot TEXT, next_trigger_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE reminder_instances (id TEXT PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES reminder_rules(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, trigger_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('scheduled', 'fired', 'completed', 'dismissed', 'snoozed', 'cancelled', 'missed')), fired_at TEXT, handled_at TEXT, snoozed_from_id TEXT, notification_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE INDEX idx_reminder_instances_schedule ON reminder_instances(status, trigger_at); CREATE INDEX idx_reminder_rules_item ON reminder_rules(item_id);`,
      )
    },
  },
  {
    version: 4,
    description: '创建应用设置与桌面便签状态表',
    migrate(database) {
      database.exec(`
        CREATE TABLE settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE sticky_window_states (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL UNIQUE REFERENCES items(id) ON DELETE CASCADE,
          x INTEGER,
          y INTEGER,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          display_id TEXT,
          always_on_top INTEGER NOT NULL DEFAULT 1,
          opacity REAL NOT NULL DEFAULT 1 CHECK(opacity >= 0.8 AND opacity <= 1),
          theme TEXT NOT NULL DEFAULT 'yellow'
            CHECK(theme IN ('yellow', 'blue', 'green', 'pink', 'white')),
          is_minimal INTEGER NOT NULL DEFAULT 0,
          is_open INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX idx_sticky_window_states_open ON sticky_window_states(is_open);
      `)
    },
  },
  {
    version: 5,
    description: '为条目启用 FTS5 全文检索',
    migrate(database) {
      database.exec(`
        CREATE VIRTUAL TABLE items_fts USING fts5(
          title,
          content,
          content='items',
          content_rowid='rowid',
          tokenize='trigram'
        );
        CREATE TRIGGER items_fts_insert AFTER INSERT ON items BEGIN
          INSERT INTO items_fts(rowid, title, content)
          VALUES (new.rowid, new.title, new.content);
        END;
        CREATE TRIGGER items_fts_delete AFTER DELETE ON items BEGIN
          INSERT INTO items_fts(items_fts, rowid, title, content)
          VALUES ('delete', old.rowid, old.title, old.content);
        END;
        CREATE TRIGGER items_fts_update AFTER UPDATE OF title, content ON items BEGIN
          INSERT INTO items_fts(items_fts, rowid, title, content)
          VALUES ('delete', old.rowid, old.title, old.content);
          INSERT INTO items_fts(rowid, title, content)
          VALUES (new.rowid, new.title, new.content);
        END;
        INSERT INTO items_fts(rowid, title, content)
        SELECT rowid, title, content FROM items;
      `)
    },
  },
  {
    version: 6,
    description: '为分类增加图标字段',
    migrate(database) {
      // 为既有分类补充默认图标，保证升级后可直接显示。
      database.exec("ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT 'briefcase';")
      database.prepare('UPDATE categories SET icon = ? WHERE name = ?').run('book', '学习')
      database.prepare('UPDATE categories SET icon = ? WHERE name = ?').run('coffee', '生活')
    },
  },
  {
    version: 7,
    description: '将桌面便签透明度下限调整为 45%',
    migrate(database) {
      database.exec(`
        CREATE TABLE sticky_window_states_next (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL UNIQUE REFERENCES items(id) ON DELETE CASCADE,
          x INTEGER,
          y INTEGER,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          display_id TEXT,
          always_on_top INTEGER NOT NULL DEFAULT 1,
          opacity REAL NOT NULL DEFAULT 1 CHECK(opacity >= 0.45 AND opacity <= 1),
          theme TEXT NOT NULL DEFAULT 'yellow'
            CHECK(theme IN ('yellow', 'blue', 'green', 'pink', 'white')),
          is_minimal INTEGER NOT NULL DEFAULT 0,
          is_open INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
        INSERT INTO sticky_window_states_next (
          id, item_id, x, y, width, height, display_id, always_on_top, opacity,
          theme, is_minimal, is_open, updated_at
        ) SELECT
          id, item_id, x, y, width, height, display_id, always_on_top, opacity,
          theme, is_minimal, is_open, updated_at
        FROM sticky_window_states;
        DROP TABLE sticky_window_states;
        ALTER TABLE sticky_window_states_next RENAME TO sticky_window_states;
        CREATE INDEX idx_sticky_window_states_open ON sticky_window_states(is_open);
      `)
    },
  },
  {
    version: 8,
    description: '为条目增加日历排期时间',
    migrate(database) {
      database.exec(`
        ALTER TABLE items ADD COLUMN scheduled_start_at TEXT;
        ALTER TABLE items ADD COLUMN scheduled_end_at TEXT;
        CREATE INDEX idx_items_schedule ON items(scheduled_start_at, scheduled_end_at);
      `)
    },
  },
]
