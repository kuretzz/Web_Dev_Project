const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { requireAuth, requireRole, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const signToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

// GET /api/auth/has-head-admin
router.get('/has-head-admin', async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'head_admin' AND is_active = 1"
    );
    res.json({
      success: true,
      hasHeadAdmin: Number(rows[0]?.count || 0) > 0,
    });
  } catch (error) {
    console.error('GET /api/auth/has-head-admin error:', error);
    res.status(500).json({ success: false, message: 'Failed to check head admin status' });
  }
});

// POST /api/auth/setup-head-admin (allowed only when no active head_admin exists yet)
router.post('/setup-head-admin', async (req, res) => {
  try {
    const { full_name, email, password } = req.body;

    if (!full_name || !email || !password || String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and password (min 6 chars) are required.',
      });
    }

    const [existingHead] = await db.query(
      "SELECT id FROM users WHERE role = 'head_admin' LIMIT 1"
    );
    if (existingHead.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A Head Admin account already exists.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [existingEmail] = await db.query('SELECT id FROM users WHERE email = ?', [
      normalizedEmail,
    ]);
    if (existingEmail.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email address is already registered.',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const [result] = await db.query(
      "INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'head_admin', 1)",
      [String(full_name).trim(), normalizedEmail, passwordHash]
    );

    const user = {
      id: result.insertId,
      full_name: String(full_name).trim(),
      email: normalizedEmail,
      role: 'head_admin',
    };

    const token = signToken(user);

    res.status(201).json({
      success: true,
      token,
      user,
    });
  } catch (error) {
    console.error('POST /api/auth/setup-head-admin error:', error);
    res.status(500).json({ success: false, message: 'Failed to create head admin account' });
  }
});

// POST /api/auth/register (public customer sign up)
// POST /api/auth/register (public customer sign up)
router.post('/register', async (req, res) => {
  try {
    const fullName = String(req.body.full_name || '').trim()
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = String(req.body.password || '')

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' })
    }

    if (!/^[a-z0-9._%+-]{3,}@gmail\.com$/.test(email)) {
      return res
        .status(400)
        .json({ message: 'Please use a valid Gmail address ending in @gmail.com.' })
    }

    const strongPassword =
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password)

    if (!strongPassword) {
      return res.status(400).json({
        message:
          'Password must be at least 8 characters with uppercase, lowercase, number, and special character.',
      })
    }

    const [existing] = await db.query('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [
      email,
    ])
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ message: 'This Gmail address is already registered. Please sign in instead.' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const [result] = await db.query(
      "INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'customer', 1)",
      [fullName, email, passwordHash]
    )

    const user = {
      id: result.insertId,
      full_name: fullName,
      email,
      role: 'customer',
      is_active: 1,
    }

    const token = jwt.sign(
      { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    )

    return res.status(201).json({ success: true, token, user })
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res
        .status(409)
        .json({ message: 'This Gmail address is already registered. Please sign in instead.' })
    }
    console.error('Register error:', err)
    return res.status(500).json({ message: 'Server error during registration.' })
  }
})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [rows] = await db.query(
      'SELECT id, full_name, email, password_hash, role, is_active FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const dbUser = rows[0];
    if (!dbUser.is_active) {
      return res.status(403).json({
        success: false,
        message: 'This account is inactive. Please contact an administrator.',
      });
    }

    const isMatch = await bcrypt.compare(String(password), dbUser.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const user = {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      role: dbUser.role,
    };

    const token = signToken(user);

    res.json({
      success: true,
      token,
      user,
    });
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    res.status(500).json({ success: false, message: 'Failed to sign in' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, full_name, email, role, is_active FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'Session is no longer valid.' });
    }

    res.json({
      success: true,
      user: rows[0],
    });
  } catch (error) {
    console.error('GET /api/auth/me error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch current user' });
  }
});

// GET /api/auth/staff (Head Admin only: list staff admins)
router.get('/staff', requireAuth, requireRole('head_admin'), async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, full_name, email, role, is_active, created_at FROM users WHERE role = 'staff_admin' ORDER BY created_at DESC"
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('GET /api/auth/staff error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch staff admins' });
  }
});

// POST /api/auth/staff (Head Admin only: promote an existing registered account to staff_admin by email)
router.post('/staff', requireAuth, requireRole('head_admin'), async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !String(email).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Registered email address is required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [rows] = await db.query(
      'SELECT id, full_name, email, role, is_active FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No account found with that email. Ask them to register first via Customer Sign Up.',
      });
    }

    const targetUser = rows[0];
    if (targetUser.role === 'head_admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot change the role of a Head Admin account.',
      });
    }

    await db.query(
      "UPDATE users SET role = 'staff_admin', is_active = 1, created_by = ? WHERE id = ?",
      [req.user.id, targetUser.id]
    );

    res.status(200).json({
      success: true,
      data: {
        id: targetUser.id,
        full_name: targetUser.full_name,
        email: targetUser.email,
        role: 'staff_admin',
        is_active: 1,
      },
    });
  } catch (error) {
    console.error('POST /api/auth/staff error:', error);
    res.status(500).json({ success: false, message: 'Failed to promote user to staff admin' });
  }
});

// PATCH /api/auth/staff/:id/status (Head Admin only: activate/deactivate staff admin)
router.patch('/staff/:id/status', requireAuth, requireRole('head_admin'), async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    const isActive = req.body.is_active ? 1 : 0;

    const [rows] = await db.query(
      "SELECT id, role FROM users WHERE id = ? AND role = 'staff_admin'",
      [staffId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Staff admin not found.' });
    }

    await db.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, staffId]);
    res.json({ success: true, data: { id: staffId, is_active: isActive } });
  } catch (error) {
    console.error('PATCH /api/auth/staff/:id/status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update staff status' });
  }
});

module.exports = router;