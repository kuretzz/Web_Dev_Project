import { useEffect, useMemo, useState } from 'react'
import api from './api/axios'

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Out for Delivery / Ready for Pickup',
  'Completed',
  'Cancelled',
]

const emptyProduceForm = {
  id: null,
  name: '',
  category: 'Vegetables',
  farm_or_coop: '',
  description: '',
  price: '',
  unit: 'kg',
  min_order_qty: '1',
  stock: '',
}

const emptyCheckoutForm = {
  buyer_name: '',
  buyer_type: 'consumer',
  fulfillment_method: 'delivery',
  hub_or_address: '',
}

export default function App() {
  const [activeTab, setActiveTab] = useState('marketplace')

  // Produce state
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [loadingProduce, setLoadingProduce] = useState(true)
  const [produceError, setProduceError] = useState('')
  const [produceForm, setProduceForm] = useState(emptyProduceForm)
  const [savingProduce, setSavingProduce] = useState(false)
  const [produceFeedback, setProduceFeedback] = useState('')

  // Cart / Checkout state
  const [cart, setCart] = useState([])
  const [checkoutForm, setCheckoutForm] = useState(emptyCheckoutForm)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [orderFeedback, setOrderFeedback] = useState('')

  // Orders & Summary state
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [summary, setSummary] = useState(null)
  const [loadingSummary, setLoadingSummary] = useState(false)

  const fetchProduce = async () => {
    try {
      setLoadingProduce(true)
      setProduceError('')
      const res = await api.get('/produce')
      const data = Array.isArray(res.data) ? res.data : res.data.data || []
      setItems(data)
    } catch (err) {
      setProduceError(err.response?.data?.message || err.message || 'Failed to load produce items')
    } finally {
      setLoadingProduce(false)
    }
  }

  const fetchOrders = async () => {
    try {
      setLoadingOrders(true)
      const res = await api.get('/orders')
      setOrders(Array.isArray(res.data?.data) ? res.data.data : [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingOrders(false)
    }
  }

  const fetchSummary = async () => {
    try {
      setLoadingSummary(true)
      const res = await api.get('/orders/summary')
      setSummary(res.data?.data || null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingSummary(false)
    }
  }

  useEffect(() => {
    fetchProduce()
    fetchOrders()
    fetchSummary()
  }, [])

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(items.map((item) => item.category).filter((c) => c && c.trim() !== ''))
    )
    return ['All', ...unique]
  }, [items])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory
      if (!matchesCategory) return false
      if (!q) return true

      const name = String(item.name || '').toLowerCase()
      const category = String(item.category || '').toLowerCase()
      const farm = String(item.farm_or_coop || '').toLowerCase()
      return name.includes(q) || category.includes(q) || farm.includes(q)
    })
  }, [items, search, selectedCategory])

  // Produce form handlers
  const handleProduceChange = (e) => {
    const { name, value } = e.target
    setProduceForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleEditProduce = (item) => {
    setProduceFeedback('')
    setProduceForm({
      id: item.id,
      name: item.name || '',
      category: item.category || 'Vegetables',
      farm_or_coop: item.farm_or_coop || '',
      description: item.description || '',
      price: item.price ?? '',
      unit: item.unit || 'kg',
      min_order_qty: item.min_order_qty ?? '1',
      stock: item.stock ?? '',
    })
  }

  const handleProduceSubmit = async (e) => {
    e.preventDefault()
    setSavingProduce(true)
    setProduceFeedback('')

    const payload = {
      name: produceForm.name.trim(),
      category: produceForm.category.trim(),
      farm_or_coop: produceForm.farm_or_coop.trim(),
      description: produceForm.description.trim(),
      price: Number(produceForm.price),
      unit: produceForm.unit.trim() || 'kg',
      min_order_qty: Number(produceForm.min_order_qty) || 1,
      stock: Number(produceForm.stock),
    }

    try {
      if (produceForm.id) {
        await api.put(`/produce/${produceForm.id}`, payload)
        setProduceFeedback('Produce item updated.')
      } else {
        await api.post('/produce', payload)
        setProduceFeedback('New produce item added.')
      }
      setProduceForm(emptyProduceForm)
      await Promise.all([fetchProduce(), fetchSummary()])
    } catch (err) {
      setProduceFeedback(err.response?.data?.message || err.message || 'Failed to save produce item')
    } finally {
      setSavingProduce(false)
    }
  }

  const handleDeleteProduce = async (item) => {
    setProduceFeedback('')
    try {
      await api.delete(`/produce/${item.id}`)
      if (produceForm.id === item.id) setProduceForm(emptyProduceForm)
      setCart((prev) => prev.filter((c) => c.produce.id !== item.id))
      setProduceFeedback(`Deleted "${item.name}".`)
      await Promise.all([fetchProduce(), fetchSummary()])
    } catch (err) {
      setProduceFeedback(
        err.response?.data?.message || err.message || 'Failed to delete produce item'
      )
    }
  }

  // Cart & Checkout handlers
  const handleAddToCart = (produce) => {
    setOrderFeedback('')
    const moq = Number(produce.min_order_qty) || 1
    setCart((prev) => {
      const existing = prev.find((c) => c.produce.id === produce.id)
      if (existing) {
        const nextQty = Math.min(existing.quantity + moq, Number(produce.stock))
        return prev.map((c) =>
          c.produce.id === produce.id ? { ...c, produce, quantity: nextQty } : c
        )
      }
      const initialQty = Math.min(moq, Number(produce.stock))
      if (initialQty <= 0) return prev
      return [...prev, { produce, quantity: initialQty }]
    })
  }

  const handleCartQtyChange = (produceId, qty) => {
    setCart((prev) =>
      prev.map((c) =>
        c.produce.id === produceId ? { ...c, quantity: Number(qty) } : c
      )
    )
  }

  const handleRemoveFromCart = (produceId) => {
    setCart((prev) => prev.filter((c) => c.produce.id !== produceId))
  }

  const cartTotal = useMemo(() => {
    return cart.reduce(
      (sum, entry) => sum + Number(entry.produce.price || 0) * Number(entry.quantity || 0),
      0
    )
  }, [cart])

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault()
    setOrderFeedback('')

    if (cart.length === 0) {
      setOrderFeedback('Add at least one produce item to your order list first.')
      return
    }

    setPlacingOrder(true)
    try {
      await api.post('/orders', {
        buyer_name: checkoutForm.buyer_name.trim(),
        buyer_type: checkoutForm.buyer_type,
        fulfillment_method: checkoutForm.fulfillment_method,
        hub_or_address: checkoutForm.hub_or_address.trim(),
        items: cart.map((entry) => ({
          produce_id: entry.produce.id,
          quantity: Number(entry.quantity),
        })),
      })

      setCart([])
      setCheckoutForm(emptyCheckoutForm)
      setOrderFeedback('Order placed! Stock has been updated.')
      await Promise.all([fetchProduce(), fetchOrders(), fetchSummary()])
    } catch (err) {
      setOrderFeedback(err.response?.data?.message || err.message || 'Failed to place order')
    } finally {
      setPlacingOrder(false)
    }
  }

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus })
      await Promise.all([fetchOrders(), fetchSummary()])
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & Navigation */}
        <div className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-emerald-800">AgriKonek</h1>
            <p className="text-sm text-stone-600">
              Direct farm-to-consumer produce marketplace and inventory management
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'marketplace', label: 'Marketplace & Inventory' },
              { id: 'orders', label: `Orders (${orders.length})` },
              { id: 'summary', label: 'Summary Report' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg border transition ${
                  activeTab === tab.id
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: MARKETPLACE, ADD/EDIT PRODUCE & CHECKOUT */}
        {activeTab === 'marketplace' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left/Main 2 Columns: Form + Catalog */}
            <div className="lg:col-span-2 space-y-6">
              {/* Add / Edit Produce Form */}
              <form
                onSubmit={handleProduceSubmit}
                className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-stone-900">
                    {produceForm.id ? `Edit Produce #${produceForm.id}` : 'Add New Produce'}
                  </h2>
                  {produceForm.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setProduceForm(emptyProduceForm)
                        setProduceFeedback('')
                      }}
                      className="text-xs font-medium text-stone-600 hover:text-stone-900 underline"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    name="name"
                    value={produceForm.name}
                    onChange={handleProduceChange}
                    placeholder="Produce name"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="category"
                    value={produceForm.category}
                    onChange={handleProduceChange}
                    placeholder="Category (e.g. Vegetables)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="farm_or_coop"
                    value={produceForm.farm_or_coop}
                    onChange={handleProduceChange}
                    placeholder="Farm or co-op name"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    name="price"
                    value={produceForm.price}
                    onChange={handleProduceChange}
                    placeholder="Price per unit (₱)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="unit"
                    value={produceForm.unit}
                    onChange={handleProduceChange}
                    placeholder="Unit (e.g. kg)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="number"
                    min="0"
                    name="stock"
                    value={produceForm.stock}
                    onChange={handleProduceChange}
                    placeholder="Available stock"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="number"
                    min="1"
                    name="min_order_qty"
                    value={produceForm.min_order_qty}
                    onChange={handleProduceChange}
                    placeholder="Min order qty (MOQ)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="description"
                    value={produceForm.description}
                    onChange={handleProduceChange}
                    placeholder="Short description (optional)"
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-emerald-700">{produceFeedback}</p>
                  <button
                    type="submit"
                    disabled={savingProduce}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {savingProduce
                      ? 'Saving...'
                      : produceForm.id
                        ? 'Update Produce'
                        : 'Add Produce'}
                  </button>
                </div>
              </form>

              {/* Search, Category Pills & Catalog */}
              <div className="space-y-4">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search produce, farm, or category..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />

                {categories.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1 text-xs font-medium rounded-full border transition ${
                          selectedCategory === cat
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {loadingProduce && (
                  <p className="text-sm text-stone-500">Loading produce catalog...</p>
                )}
                {produceError && (
                  <p className="text-sm text-red-600">Error: {produceError}</p>
                )}

                {!loadingProduce && !produceError && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredItems.length === 0 ? (
                      <div className="col-span-full bg-white border border-stone-200 rounded-xl p-6 text-sm text-stone-500">
                        No matching produce items found.
                      </div>
                    ) : (
                      filteredItems.map((item) => {
                        const numericStock = Number(item.stock ?? 0)
                        const isOutOfStock = numericStock <= 0
                        const isLowStock = numericStock > 0 && numericStock <= 10

                        return (
                          <div
                            key={item.id}
                            className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  {item.category}
                                </span>
                                <span className="text-xs text-stone-500">
                                  MOQ: {item.min_order_qty} {item.unit || 'kg'}
                                </span>
                              </div>

                              <h3 className="text-lg font-semibold text-stone-900 mt-2">
                                {item.name}
                              </h3>
                              {item.farm_or_coop && (
                                <p className="text-xs text-stone-500">{item.farm_or_coop}</p>
                              )}

                              <p className="text-base font-bold text-emerald-700 mt-2">
                                ₱{Number(item.price || 0).toFixed(2)}{' '}
                                <span className="text-xs font-normal text-stone-500">
                                  / {item.unit || 'kg'}
                                </span>
                              </p>

                              {item.description && (
                                <p className="text-xs text-stone-600 mt-2">{item.description}</p>
                              )}
                            </div>

                            <div className="mt-4 pt-3 border-t border-stone-100 space-y-3">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="text-stone-600">
                                    Stock:{' '}
                                    <strong className="text-stone-800">
                                      {numericStock} {item.unit || 'kg'}
                                    </strong>
                                  </span>
                                  {isOutOfStock && (
                                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-medium">
                                      Out of stock
                                    </span>
                                  )}
                                  {isLowStock && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                                      Low stock
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleEditProduce(item)}
                                    className="font-medium text-emerald-700 hover:text-emerald-900 underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduce(item)}
                                    className="font-medium text-red-600 hover:text-red-800 underline"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={isOutOfStock}
                                onClick={() => handleAddToCart(item)}
                                className="w-full py-1.5 text-xs font-medium rounded-lg bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40"
                              >
                                {!isOutOfStock ? 'Add to Order' : 'Out of Stock'}
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Order Checkout Panel */}
            <form
              onSubmit={handleCheckoutSubmit}
              className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-4 lg:sticky lg:top-6"
            >
              <h2 className="text-lg font-semibold text-stone-900">Order Checkout</h2>

              {cart.length === 0 ? (
                <p className="text-xs text-stone-500 py-3 border-y border-stone-100">
                  No items selected yet. Click &ldquo;Add to Order&rdquo; on any produce item.
                </p>
              ) : (
                <div className="space-y-3 border-y border-stone-100 py-3">
                  {cart.map(({ produce, quantity }) => (
                    <div key={produce.id} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between font-medium text-stone-900">
                        <span>{produce.name}</span>
                        <span>
                          ₱{(Number(produce.price || 0) * Number(quantity || 0)).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-stone-500">
                        <label className="flex items-center gap-1.5">
                          <span>Qty ({produce.unit || 'kg'}):</span>
                          <input
                            type="number"
                            min={produce.min_order_qty || 1}
                            max={produce.stock}
                            value={quantity}
                            onChange={(e) => handleCartQtyChange(produce.id, e.target.value)}
                            className="w-20 px-2 py-1 border border-stone-300 rounded text-stone-900"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveFromCart(produce.id)}
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  value={checkoutForm.buyer_name}
                  onChange={(e) =>
                    setCheckoutForm((prev) => ({ ...prev, buyer_name: e.target.value }))
                  }
                  placeholder="Buyer name"
                  required
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={checkoutForm.buyer_type}
                    onChange={(e) =>
                      setCheckoutForm((prev) => ({ ...prev, buyer_type: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="consumer">Consumer</option>
                    <option value="bulk_buyer">Bulk Buyer</option>
                  </select>

                  <select
                    value={checkoutForm.fulfillment_method}
                    onChange={(e) =>
                      setCheckoutForm((prev) => ({ ...prev, fulfillment_method: e.target.value }))
                    }
                    className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    <option value="delivery">Delivery</option>
                    <option value="hub_pickup">Hub Pickup</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={checkoutForm.hub_or_address}
                  onChange={(e) =>
                    setCheckoutForm((prev) => ({ ...prev, hub_or_address: e.target.value }))
                  }
                  placeholder="Delivery address or pickup hub"
                  required
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-between text-sm font-semibold">
                <span>Total Amount</span>
                <span className="text-lg text-emerald-700">₱{cartTotal.toFixed(2)}</span>
              </div>

              {orderFeedback && <p className="text-xs text-emerald-700">{orderFeedback}</p>}

              <button
                type="submit"
                disabled={placingOrder || cart.length === 0}
                className="w-full py-2.5 text-sm font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {placingOrder ? 'Placing Order...' : 'Place Order'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: ORDERS & STATUS MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-semibold text-stone-900">Orders & Fulfillment Status</h2>

            {loadingOrders ? (
              <p className="text-sm text-stone-500">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="text-sm text-stone-500">No orders placed yet.</p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-stone-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">
                          Order #{order.id} — {order.buyer_name}{' '}
                          <span className="text-xs font-normal text-stone-500">
                            ({order.buyer_type} • {order.fulfillment_method})
                          </span>
                        </p>
                        <p className="text-xs text-stone-500">{order.hub_or_address}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-emerald-700">
                          ₱{Number(order.total_amount || 0).toFixed(2)}
                        </span>
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-stone-300 rounded-lg bg-white"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {Array.isArray(order.items) && order.items.length > 0 && (
                      <ul className="text-xs text-stone-600 border-t border-stone-100 pt-2 space-y-1">
                        {order.items.map((line) => (
                          <li key={line.id} className="flex justify-between">
                            <span>
                              {line.produce_name} × {line.quantity} (@ ₱
                              {Number(line.unit_price).toFixed(2)})
                            </span>
                            <span className="font-medium text-stone-800">
                              ₱{Number(line.subtotal).toFixed(2)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SUMMARY REPORT */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            {loadingSummary || !summary ? (
              <div className="bg-white border border-stone-200 rounded-xl p-6 text-sm text-stone-500">
                Loading summary report...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs text-stone-500">Total Orders</p>
                    <p className="text-2xl font-bold text-stone-900 mt-1">
                      {summary.sales?.total_orders ?? 0}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs text-stone-500">Total Revenue (Active)</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1">
                      ₱{Number(summary.sales?.total_revenue ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs text-stone-500">Remaining Stock</p>
                    <p className="text-2xl font-bold text-stone-900 mt-1">
                      {summary.inventory?.total_remaining_stock ?? 0}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                    <p className="text-xs text-stone-500">Low Stock Items (≤ 10)</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1">
                      {summary.inventory?.low_stock_items ?? 0}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm">
                  <h2 className="text-lg font-semibold text-stone-900 mb-3">Top Produce</h2>
                  {!summary.topProduce || summary.topProduce.length === 0 ? (
                    <p className="text-sm text-stone-500">No sales recorded yet.</p>
                  ) : (
                    <ul className="divide-y divide-stone-100 text-sm">
                      {summary.topProduce.map((row) => (
                        <li
                          key={row.produce_id}
                          className="py-2.5 flex items-center justify-between"
                        >
                          <span className="font-medium text-stone-800">{row.produce_name}</span>
                          <span className="text-stone-600">
                            {row.total_qty_sold} sold •{' '}
                            <strong className="text-emerald-700">
                              ₱{Number(row.total_sales).toFixed(2)}
                            </strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}