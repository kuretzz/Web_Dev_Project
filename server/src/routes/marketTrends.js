const express = require('express');
const db = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/market-trends (publicly viewable by farmers, customers, and admins)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         mt.id,
         mt.produce_name,
         mt.category,
         mt.period_label,
         mt.avg_price,
         mt.demand_volume,
         mt.notes,
         mt.created_at,
         u.full_name AS updated_by_name,
         u.role AS updated_by_role
       FROM market_trends mt
       LEFT JOIN users u ON mt.updated_by = u.id
       ORDER BY mt.id ASC`
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET /api/market-trends error:', error);
    res.status(500).json({ success: false, message: 'Failed to load market trends' });
  }
});

// POST /api/market-trends (Head Admin & Staff Admin only)
router.post('/', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const { produce_name, category, period_label, avg_price, demand_volume, notes } = req.body;

    if (!produce_name || !String(produce_name).trim() || !period_label || !String(period_label).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Produce name and period label are required.',
      });
    }

    const priceNum = Number(avg_price);
    const demandNum = Number(demand_volume ?? 0);

    if (Number.isNaN(priceNum) || priceNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Average price must be greater than 0.',
      });
    }

    if (Number.isNaN(demandNum) || demandNum < 0) {
      return res.status(400).json({
        success: false,
        message: 'Demand volume cannot be negative.',
      });
    }

    const [result] = await db.query(
      `INSERT INTO market_trends
         (produce_name, category, period_label, avg_price, demand_volume, notes, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        String(produce_name).trim(),
        String(category || 'Vegetables').trim(),
        String(period_label).trim(),
        priceNum,
        demandNum,
        notes && String(notes).trim() ? String(notes).trim() : null,
        req.user.id,
      ]
    );

    const [rows] = await db.query(
      `SELECT
         mt.id,
         mt.produce_name,
         mt.category,
         mt.period_label,
         mt.avg_price,
         mt.demand_volume,
         mt.notes,
         mt.created_at,
         u.full_name AS updated_by_name,
         u.role AS updated_by_role
       FROM market_trends mt
       LEFT JOIN users u ON mt.updated_by = u.id
       WHERE mt.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('POST /api/market-trends error:', error);
    res.status(500).json({ success: false, message: 'Failed to save market trend entry' });
  }
});

// DELETE /api/market-trends/:id (Head Admin & Staff Admin only)
router.delete('/:id', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const trendId = Number(req.params.id);
    const [existing] = await db.query('SELECT id FROM market_trends WHERE id = ?', [trendId]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Market trend record not found.' });
    }

    await db.query('DELETE FROM market_trends WHERE id = ?', [trendId]);
    res.json({ success: true, message: 'Market trend entry deleted.' });
  } catch (error) {
    console.error('DELETE /api/market-trends/:id error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete market trend entry' });
  }
});

module.exports = router;