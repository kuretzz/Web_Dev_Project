const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const router = express.Router();
const db = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'produce');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeBase = path
      .basename(file.originalname || 'produce', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

// POST /api/produce/upload (Admin/Staff upload produce photo)
router.post(
  '/upload',
  requireAuth,
  requireRole('head_admin', 'staff_admin'),
  (req, res) => {
    upload.single('image')(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || 'Image upload failed',
        });
      }
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No image file provided',
        });
      }

      const protocol = req.protocol;
      const host = req.get('host');
      const imageUrl = `${protocol}://${host}/uploads/produce/${req.file.filename}`;

      return res.status(201).json({
        success: true,
        image_url: imageUrl,
        data: { image_url: imageUrl },
      });
    });
  }
);

// GET /api/produce (supports ?search= and ?category=)
router.get('/', async (req, res) => {
  try {
    const { search, category } = req.query;
    let sql = 'SELECT * FROM produce_items WHERE 1=1';
    const params = [];

    if (search && search.trim() !== '') {
      sql += ' AND (name LIKE ? OR farm_or_coop LIKE ? OR description LIKE ?)';
      const keyword = `%${search.trim()}%`;
      params.push(keyword, keyword, keyword);
    }

    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }

    sql += ' ORDER BY created_at DESC, id DESC';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET /api/produce error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch produce items' });
  }
});

// POST /api/produce (Admin/Staff add produce with price, unit, MOQ, stock)
router.post('/', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const {
      name,
      category,
      farm_or_coop,
      description,
      price,
      unit = 'kg',
      min_order_qty = 1,
      stock = 0,
      harvest_date,
      image_url,
    } = req.body;

    if (!name || !category || !farm_or_coop || price === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, farm_or_coop, and price are required',
      });
    }

    const numericPrice = Number(price);
    const numericMoq = Number(min_order_qty);
    const numericStock = Number(stock);

    if (numericPrice <= 0 || numericMoq < 1 || numericStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price must be > 0, MOQ must be >= 1, and stock must be >= 0',
      });
    }

    const [result] = await db.query(
      `INSERT INTO produce_items
        (name, category, farm_or_coop, description, price, unit, min_order_qty, stock, harvest_date, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        category.trim(),
        farm_or_coop.trim(),
        description || '',
        numericPrice,
        unit.trim() || 'kg',
        numericMoq,
        numericStock,
        harvest_date || null,
        image_url || null,
      ]
    );

    const [created] = await db.query('SELECT * FROM produce_items WHERE id = ?', [
      result.insertId,
    ]);

    res.status(201).json({ success: true, data: created[0] });
  } catch (error) {
    console.error('POST /api/produce error:', error);
    res.status(500).json({ success: false, message: 'Failed to create produce item' });
  }
});

// PUT /api/produce/:id (Admin/Staff update produce details, price, MOQ, stock)
router.put('/:id', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      category,
      farm_or_coop,
      description,
      price,
      unit = 'kg',
      min_order_qty = 1,
      stock = 0,
      harvest_date,
      image_url,
    } = req.body;

    const [existing] = await db.query('SELECT * FROM produce_items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Produce item not found' });
    }

    await db.query(
      `UPDATE produce_items
       SET name = ?, category = ?, farm_or_coop = ?, description = ?,
           price = ?, unit = ?, min_order_qty = ?, stock = ?,
           harvest_date = ?, image_url = ?
       WHERE id = ?`,
      [
        name.trim(),
        category.trim(),
        farm_or_coop.trim(),
        description || '',
        Number(price),
        unit.trim() || 'kg',
        Number(min_order_qty),
        Number(stock),
        harvest_date || null,
        image_url || null,
        id,
      ]
    );

    const [updated] = await db.query('SELECT * FROM produce_items WHERE id = ?', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (error) {
    console.error('PUT /api/produce/:id error:', error);
    res.status(500).json({ success: false, message: 'Failed to update produce item' });
  }
});

// DELETE /api/produce/:id
router.delete('/:id', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db.query('SELECT id FROM produce_items WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Produce item not found' });
    }

    await db.query('DELETE FROM produce_items WHERE id = ?', [id]);
    res.json({ success: true, message: 'Produce item deleted' });
  } catch (error) {
    console.error('DELETE /api/produce/:id error:', error);
    res.status(500).json({
      success: false,
      message: 'Cannot delete produce item referenced by existing orders',
    });
  }
});

module.exports = router;