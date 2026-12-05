const express = require('express');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const router = express.Router();
const db = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

const uploadBufferToCloudinary = (fileBuffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'agrikonek/produce',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      }
    );
    stream.end(fileBuffer);
  });

// POST /api/produce/upload (Admin/Staff upload produce photo)
router.post(
  '/upload',
  requireAuth,
  requireRole('head_admin', 'staff_admin'),
  (req, res) => {
    upload.single('image')(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || 'Image upload failed',
        });
      }
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'No image file provided',
        });
      }

      try {
        const uploaded = await uploadBufferToCloudinary(req.file.buffer);
        const imageUrl = uploaded.secure_url;

        return res.status(201).json({
          success: true,
          image_url: imageUrl,
          data: { image_url: imageUrl },
        });
      } catch (uploadError) {
        console.error('Cloudinary upload error:', uploadError);
        return res.status(500).json({
          success: false,
          message: 'Failed to upload image to cloud storage',
        });
      }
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