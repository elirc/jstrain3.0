import { Router } from 'express';
import db from '../db/connection.js';
import { assignBucket, trackEvent, getResults } from '../services/experimentService.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/experiments — list all experiments
router.get('/', (req, res) => {
  const experiments = db.prepare('SELECT * FROM experiments ORDER BY created_at DESC').all();
  const result = experiments.map((exp) => {
    const variants = db.prepare('SELECT * FROM experiment_variants WHERE experiment_id = ?').all(exp.id);
    return { ...exp, variants };
  });
  res.json(result);
});

// GET /api/experiments/:id — single experiment with results
router.get('/:id', (req, res) => {
  const experiment = db.prepare('SELECT * FROM experiments WHERE id = ?').get(req.params.id);
  if (!experiment) return res.status(404).json({ error: 'Experiment not found' });

  const results = getResults(experiment.id);
  res.json({ ...experiment, ...results });
});

// POST /api/experiments — create experiment
router.post('/', (req, res) => {
  const { key, name, description, variants } = req.body;

  if (!key || !name || !variants || !Array.isArray(variants)) {
    return res.status(400).json({ error: 'key, name, and variants are required' });
  }

  try {
    const result = db.prepare(
      'INSERT INTO experiments (key, name, description) VALUES (?, ?, ?)'
    ).run(key, name, description || '');

    const insertVariant = db.prepare(
      'INSERT INTO experiment_variants (experiment_id, key, name, traffic_percentage) VALUES (?, ?, ?, ?)'
    );
    for (const v of variants) {
      insertVariant.run(result.lastInsertRowid, v.key, v.name, v.traffic_percentage);
    }

    const experiment = db.prepare('SELECT * FROM experiments WHERE id = ?').get(result.lastInsertRowid);
    const savedVariants = db.prepare('SELECT * FROM experiment_variants WHERE experiment_id = ?').all(experiment.id);
    res.status(201).json({ ...experiment, variants: savedVariants });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Experiment key already exists' });
    }
    throw err;
  }
});

// PATCH /api/experiments/:id — update experiment status
router.patch('/:id', (req, res) => {
  const experiment = db.prepare('SELECT * FROM experiments WHERE id = ?').get(req.params.id);
  if (!experiment) return res.status(404).json({ error: 'Experiment not found' });

  const { status } = req.body;
  if (!['draft', 'running', 'concluded'].includes(status)) {
    return res.status(400).json({ error: 'status must be draft, running, or concluded' });
  }

  const concludedAt = status === 'concluded' ? new Date().toISOString() : null;
  db.prepare('UPDATE experiments SET status = ?, concluded_at = ? WHERE id = ?').run(status, concludedAt, experiment.id);

  const updated = db.prepare('SELECT * FROM experiments WHERE id = ?').get(experiment.id);
  res.json(updated);
});

// POST /api/experiments/assign — assign user to experiment bucket
router.post('/assign', optionalAuth, (req, res) => {
  if (!req.user) {
    return res.json({ variantKey: null, experimentId: null, variantId: null });
  }

  const { experimentKey } = req.body;
  if (!experimentKey) return res.status(400).json({ error: 'experimentKey is required' });

  const assignment = assignBucket(experimentKey, req.user.id);
  if (!assignment) {
    return res.json({ variantKey: null, experimentId: null, variantId: null });
  }

  res.json(assignment);
});

// POST /api/experiments/track — track experiment event
router.post('/track', requireAuth, (req, res) => {
  const { experimentId, variantId, eventType, metadata } = req.body;

  if (!experimentId || !variantId || !eventType) {
    return res.status(400).json({ error: 'experimentId, variantId, and eventType are required' });
  }

  trackEvent(experimentId, variantId, req.user.id, eventType, metadata || {});
  res.json({ success: true });
});

export default router;
