const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/orders (All orders with their line items)
router.get('/', async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders ORDER BY created_at DESC, id DESC');
    const [items] = await db.query('SELECT * FROM order_items');

    const itemsByOrder = items.reduce((acc, item) => {
      if (!acc[item.order_id]) acc[item.order_id] = [];
      acc[item.order_id].push(item);
      return acc;
    }, {});

    const data = orders.map((order) => ({
      ...order,
      items: itemsByOrder[order.id] || [],
    }));

    res.json({ success: true, data });
  } catch (error) {
    console.error('GET /api/orders error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch orders' });
  }
});

// GET /api/orders/summary (Sales & inventory waste-prevention report)
router.get('/summary', async (req, res) => {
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
router.post('/', async (req, res) => {
  const connection = await db.getConnection();
  try {
    const {
      buyer_name,
      buyer_type = 'consumer',
      fulfillment_method = 'delivery',
      hub_or_address,
      items,
    } = req.body;

    if (!buyer_name || !hub_or_address || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Buyer name, fulfillment address/hub, and at least one item are required',
      });
    }

    await connection.beginTransaction();

    let totalAmount = 0;
    const preparedItems = [];

    for (const entry of items) {
      const produceId = Number(entry.produce_id);
      const qty = Number(entry.quantity);

      if (!produceId || !qty || qty <= 0) {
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

      if (qty < produce.min_order_qty) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Minimum order for "${produce.name}" is ${produce.min_order_qty} ${produce.unit}`,
        });
      }

      if (qty > produce.stock) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${produce.name}". Available: ${produce.stock} ${produce.unit}`,
        });
      }

      const unitPrice = Number(produce.price);
      const subtotal = Number((unitPrice * qty).toFixed(2));
      totalAmount += subtotal;

      preparedItems.push({
        produce_id: produce.id,
        produce_name: produce.name,
        unit_price: unitPrice,
        quantity: qty,
        subtotal,
      });

      await connection.query(
        'UPDATE produce_items SET stock = stock - ? WHERE id = ?',
        [qty, produce.id]
      );
    }

    const [orderResult] = await connection.query(
      `INSERT INTO orders
        (buyer_name, buyer_type, fulfillment_method, hub_or_address, total_amount, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [
        buyer_name.trim(),
        buyer_type === 'bulk_buyer' ? 'bulk_buyer' : 'consumer',
        fulfillment_method === 'hub_pickup' ? 'hub_pickup' : 'delivery',
        hub_or_address.trim(),
        Number(totalAmount.toFixed(2)),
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

// PATCH /api/orders/:id/status (Update order status)
router.patch('/:id/status', async (req, res) => {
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

    const [existing] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    const [[updated]] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('PATCH /api/orders/:id/status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update order status' });
  }
});

module.exports = router;