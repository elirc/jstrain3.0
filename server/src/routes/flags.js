import { Router } from 'express';
import db from '../db/connection.js';
import { evaluateFlag, evaluateAllFlags, logFlagChange } from '../services/flagService.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/flags — list all flags (admin)
router.get('/', (req, res) => {
  const flags = db.prepare('SELECT * FROM flags ORDER BY created_at DESC').all();
  const flagsWithRules = flags.map((flag) => {
    const rules = db.prepare('SELECT * FROM flag_rules WHERE flag_id = ?').all(flag.id);
    return { ...flag, rules };
  });
  res.json(flagsWithRules);
});

// GET /api/flags/evaluate — evaluate all flags for current user
router.get('/evaluate', optionalAuth, (req, res) => {
  const userContext = req.user || {};
  const result = evaluateAllFlags(userContext);
  res.json(result);
});

// GET /api/flags/audit-log — audit trail
router.get('/audit-log', (req, res) => {
  const logs = db.prepare(
    `SELECT fal.*, f.key as flag_key, f.name as flag_name
     FROM flag_audit_log fal
     JOIN flags f ON f.id = fal.flag_id
     ORDER BY fal.created_at DESC
     LIMIT 100`
  ).all();
  res.json(logs);
});

// POST /api/flags — create flag
router.post('/', (req, res) => {
  const { key, name, description, flag_type, enabled, rollout_percentage, default_value, rules } = req.body;

  if (!key || !name) {
    return res.status(400).json({ error: 'key and name are required' });
  }

  try {
    const result = db.prepare(
      `INSERT INTO flags (key, name, description, flag_type, enabled, rollout_percentage, default_value)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(key, name, description || '', flag_type || 'boolean', enabled ? 1 : 0, rollout_percentage || 0, default_value || 'false');

    // Insert rules if provided
    if (rules && Array.isArray(rules)) {
      const insertRule = db.prepare(
        'INSERT INTO flag_rules (flag_id, attribute, operator, value) VALUES (?, ?, ?, ?)'
      );
      for (const rule of rules) {
        insertRule.run(result.lastInsertRowid, rule.attribute, rule.operator, rule.value);
      }
    }

    logFlagChange(result.lastInsertRowid, 'created', 'admin', null, JSON.stringify({ key, name, enabled }));

    const flag = db.prepare('SELECT * FROM flags WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(flag);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Flag key already exists' });
    }
    throw err;
  }
});

// PATCH /api/flags/:id — update flag
router.patch('/:id', (req, res) => {
  const flag = db.prepare('SELECT * FROM flags WHERE id = ?').get(req.params.id);
  if (!flag) return res.status(404).json({ error: 'Flag not found' });

  const updates = {};
  const allowed = ['name', 'description', 'flag_type', 'enabled', 'rollout_percentage', 'default_value'];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      updates[field] = field === 'enabled' ? (req.body[field] ? 1 : 0) : req.body[field];
    }
  }

  if (Object.keys(updates).length === 0 && !req.body.rules) {
    return res.status(400).json({ error: 'No valid fields to update' });
  }

  if (Object.keys(updates).length > 0) {
    const setClauses = Object.keys(updates).map((k) => `${k} = ?`).join(', ');
    db.prepare(`UPDATE flags SET ${setClauses}, updated_at = datetime('now') WHERE id = ?`).run(
      ...Object.values(updates),
      flag.id
    );

    logFlagChange(flag.id, 'updated', 'admin', JSON.stringify(flag), JSON.stringify(updates));
  }

  // Update rules if provided
  if (req.body.rules && Array.isArray(req.body.rules)) {
    db.prepare('DELETE FROM flag_rules WHERE flag_id = ?').run(flag.id);
    const insertRule = db.prepare(
      'INSERT INTO flag_rules (flag_id, attribute, operator, value) VALUES (?, ?, ?, ?)'
    );
    for (const rule of req.body.rules) {
      insertRule.run(flag.id, rule.attribute, rule.operator, rule.value);
    }
  }

  const updated = db.prepare('SELECT * FROM flags WHERE id = ?').get(flag.id);
  const rules = db.prepare('SELECT * FROM flag_rules WHERE flag_id = ?').all(flag.id);
  res.json({ ...updated, rules });
});

// POST /api/flags/:id/kill — activate kill switch
router.post('/:id/kill', (req, res) => {
  const flag = db.prepare('SELECT * FROM flags WHERE id = ?').get(req.params.id);
  if (!flag) return res.status(404).json({ error: 'Flag not found' });

  db.prepare("UPDATE flags SET kill_switch = 1, updated_at = datetime('now') WHERE id = ?").run(flag.id);
  logFlagChange(flag.id, 'kill_switch_activated', 'admin', '0', '1');

  const updated = db.prepare('SELECT * FROM flags WHERE id = ?').get(flag.id);
  res.json(updated);
});

// DELETE /api/flags/:id/kill — deactivate kill switch
router.delete('/:id/kill', (req, res) => {
  const flag = db.prepare('SELECT * FROM flags WHERE id = ?').get(req.params.id);
  if (!flag) return res.status(404).json({ error: 'Flag not found' });

  db.prepare("UPDATE flags SET kill_switch = 0, updated_at = datetime('now') WHERE id = ?").run(flag.id);
  logFlagChange(flag.id, 'kill_switch_deactivated', 'admin', '1', '0');

  const updated = db.prepare('SELECT * FROM flags WHERE id = ?').get(flag.id);
  res.json(updated);
});

export default router;
