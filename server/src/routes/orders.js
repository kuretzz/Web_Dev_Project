const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');

const LBS_PER_KG = 2.2046226218;
const DELIVERY_FEE = 25;

function normalizeUnit(unit) {
  const raw = String(unit || 'kg').trim().toLowerCase();
  if (raw === 'lb' || raw === 'lbs' || raw === 'pound' || raw === 'pounds') return 'lbs';
  return 'kg';
}

function convertWeight(value, fromUnit, toUnit) {
  const num = Number(value || 0);
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (!Number.isFinite(num) || from === to) return num;
  if (from === 'kg' && to === 'lbs') return num * LBS_PER_KG;
  if (from === 'lbs' && to === 'kg') return num / LBS_PER_KG;
  return num;
}

// GET /api/orders (Customers see their own orders; Head/Staff Admins see all orders)
router.get('/', requireAuth, async (req, res) => {
  try {
    let ordersSql = 'SELECT * FROM orders';
    const params = [];

    if (req.user.role === 'customer') {
      ordersSql += ' WHERE user_id = ?';
      params.push(req.user.id);
    }

    ordersSql += ' ORDER BY created_at DESC, id DESC';

    const [orders] = await db.query(ordersSql, params);
    const [items] = await db.query(`
      SELECT oi.*, pi.image_url
      FROM order_items oi
      LEFT JOIN produce_items pi ON pi.id = oi.produce_id
    `);

    const itemsByOrder = items.reduce((acc, item) => {
      if (!acc[item.order_id]) acc[item.order_id] = [];
      acc[item.order_id].push(item);
      return acc;
    }, {});

    // Assign per-customer chronological sequence numbers (1 = oldest order of that user)
    // while keeping `order.id` as the global database primary key.
    const customerSequenceByOrderId = new Map();
    if (req.user.role === 'customer') {
      const chronological = [...orders].sort((a, b) => {
        const timeDiff = new Date(a.created_at) - new Date(b.created_at);
        return timeDiff !== 0 ? timeDiff : Number(a.id) - Number(b.id);
      });
      chronological.forEach((ord, idx) => {
        customerSequenceByOrderId.set(ord.id, idx + 1);
      });
    }

    const data = orders.map((order) => ({
      ...order,
      ...(customerSequenceByOrderId.has(order.id)
        ? { customer_order_number: customerSequenceByOrderId.get(order.id) }
        : {}),
      items: itemsByOrder[order.id] || [],
    }));

    res.json({ success: true, data });
  } catch (error) {
    console.error('GET /api/orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch orders' });
  }
});

// GET /api/orders/summary (Head/Staff Admin only: Sales & inventory waste-prevention report)
router.get('/summary', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  try {
    const [[salesStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
        COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completed_orders
      FROM orders
    `);

    const [[inventoryStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_skus,
        COALESCE(SUM(stock), 0) AS total_remaining_stock,
        COALESCE(SUM(CASE WHEN stock <= 10 THEN 1 ELSE 0 END), 0) AS low_stock_items
      FROM produce_items
    `);

    const [topProduce] = await db.query(`
      SELECT
        oi.produce_id,
        oi.produce_name,
        COALESCE(SUM(oi.quantity), 0) AS total_qty_sold,
        COALESCE(SUM(oi.subtotal), 0) AS total_sales
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status != 'Cancelled'
      GROUP BY oi.produce_id, oi.produce_name
      ORDER BY total_qty_sold DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        sales: salesStats,
        inventory: inventoryStats,
        topProduce,
      },
    });
  } catch (error) {
    console.error('GET /api/orders/summary error:', error);
    res.status(500).json({ success: false, message: 'Failed to load summary report' });
  }
});

// POST /api/orders (Create order, enforce MOQ & stock, auto-deduct stock)
router.post('/', optionalAuth, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const {
      buyer_name,
      buyer_type = 'consumer',
      fulfillment_method = 'delivery',
      hub_or_address,
      delivery_address,
      items,
    } = req.body;

    const resolvedAddress = String(hub_or_address || delivery_address || '').trim();

    if (!buyer_name || !resolvedAddress || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Buyer name, fulfillment address/hub, and at least one item are required',
      });
    }

    await connection.beginTransaction();

    let produceSubtotal = 0;
    const preparedItems = [];

    for (const entry of items) {
      const produceId = Number(entry.produce_id);
      const rawQty = Number(entry.quantity);

      if (!produceId || !rawQty || rawQty <= 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: 'Each item must have a valid produce_id and positive quantity',
        });
      }

      const [rows] = await connection.query(
        'SELECT * FROM produce_items WHERE id = ? FOR UPDATE',
        [produceId]
      );

      if (rows.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: `Produce item #${produceId} not found`,
        });
      }

      const produce = rows[0];
      const baseUnit = normalizeUnit(produce.unit);
      const orderUnit = normalizeUnit(entry.unit || baseUnit);

      // Convert ordered quantity into the produce's base DB unit (kg or lbs) for accurate MOQ, stock, and pricing
      const normalizedQty = Number(convertWeight(rawQty, orderUnit, baseUnit).toFixed(4));

      if (normalizedQty + 0.0005 < Number(produce.min_order_qty)) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Minimum order for "${produce.name}" is ${produce.min_order_qty} ${baseUnit}`,
        });
      }

      if (normalizedQty - 0.0005 > Number(produce.stock)) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${produce.name}". Available: ${produce.stock} ${baseUnit}`,
        });
      }

      const baseUnitPrice = Number(produce.price);
      const subtotal = Number((baseUnitPrice * normalizedQty).toFixed(2));
      produceSubtotal += subtotal;

      preparedItems.push({
        produce_id: produce.id,
        produce_name: produce.name,
        unit_price: baseUnitPrice,
        quantity: normalizedQty,
        subtotal,
      });

      await connection.query(
        'UPDATE produce_items SET stock = GREATEST(0, ROUND(stock - ?, 4)) WHERE id = ?',
        [normalizedQty, produce.id]
      );
    }

    const userId = req.user ? req.user.id : null;
    const normalizedFulfillment =
      fulfillment_method === 'hub_pickup' || fulfillment_method === 'pickup'
        ? 'hub_pickup'
        : 'delivery';

    const appliedDeliveryFee = normalizedFulfillment === 'delivery' ? DELIVERY_FEE : 0;
    const totalAmount = Number((produceSubtotal + appliedDeliveryFee).toFixed(2));

    const [orderResult] = await connection.query(
      `INSERT INTO orders
        (user_id, buyer_name, buyer_type, fulfillment_method, hub_or_address, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
      [
        userId,
        String(buyer_name).trim(),
        buyer_type === 'bulk_buyer' ? 'bulk_buyer' : 'consumer',
        normalizedFulfillment,
        resolvedAddress,
        totalAmount,
      ]
    );

    const orderId = orderResult.insertId;

    for (const item of preparedItems) {
      await connection.query(
        `INSERT INTO order_items
          (order_id, produce_id, produce_name, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, item.produce_id, item.produce_name, item.unit_price, item.quantity, item.subtotal]
      );
    }

    await connection.commit();

    const [[createdOrder]] = await db.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    const [createdItems] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [orderId]);

    res.status(201).json({
      success: true,
      data: {
        ...createdOrder,
        items: createdItems,
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error('POST /api/orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to place order' });
  } finally {
    connection.release();
  }
});

// PATCH /api/orders/:id/cancel (Customer cancels own Pending order & restores stock)
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;

    await connection.beginTransaction();

    const [existingRows] = await connection.query(
      'SELECT * FROM orders WHERE id = ? FOR UPDATE',
      [id]
    );

    if (existingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const currentOrder = existingRows[0];

    const isAdmin = req.user.role === 'head_admin' || req.user.role === 'staff_admin';
    if (!isAdmin && Number(currentOrder.user_id) !== Number(req.user.id)) {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own orders.',
      });
    }

    if (currentOrder.status === 'Cancelled') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'This order is already cancelled.',
      });
    }

    if (!isAdmin && currentOrder.status !== 'Pending') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Only Pending orders can be cancelled by the customer.',
      });
    }

    const [orderItems] = await connection.query(
      'SELECT produce_id, quantity FROM order_items WHERE order_id = ?',
      [id]
    );

    for (const item of orderItems) {
      await connection.query(
        'UPDATE produce_items SET stock = ROUND(stock + ?, 4) WHERE id = ?',
        [Number(item.quantity), item.produce_id]
      );
    }

    await connection.query("UPDATE orders SET status = 'Cancelled' WHERE id = ?", [id]);
    await connection.commit();

    const [[updated]] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);

    res.json({
      success: true,
      stockRestored: true,
      data: updated,
    });
  } catch (error) {
    await connection.rollback();
    console.error('PATCH /api/orders/:id/cancel error:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel order' });
  } finally {
    connection.release();
  }
});

// PATCH /api/orders/:id/status (Head/Staff Admin only: Update order status & restore stock on Cancelled)
router.patch('/:id/status', requireAuth, requireRole('head_admin', 'staff_admin'), async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = [
      'Pending',
      'Confirmed',
      'Preparing',
      'Out for Delivery / Ready for Pickup',
      'Completed',
      'Cancelled',
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status' });
    }

    await connection.beginTransaction();

    const [existingRows] = await connection.query(
      'SELECT * FROM orders WHERE id = ? FOR UPDATE',
      [id]
    );
    if (existingRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const currentOrder = existingRows[0];
    let stockRestored = false;

    // Restore stock once when transitioning into 'Cancelled'
    if (status === 'Cancelled' && currentOrder.status !== 'Cancelled') {
      const [orderItems] = await connection.query(
        'SELECT produce_id, quantity FROM order_items WHERE order_id = ?',
        [id]
      );

      for (const item of orderItems) {
        await connection.query(
          'UPDATE produce_items SET stock = ROUND(stock + ?, 4) WHERE id = ?',
          [Number(item.quantity), item.produce_id]
        );
      }
      stockRestored = true;
    }

    await connection.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    await connection.commit();

    const [[updated]] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);

    res.json({
      success: true,
      stockRestored,
      data: updated,
    });
  } catch (error) {
    await connection.rollback();
    console.error('PATCH /api/orders/:id/status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update order status' });
  } finally {
    connection.release();
  }
});

module.exports = router;