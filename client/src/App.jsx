import { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import api from './api/axios'
import AuthModal from './components/AuthModal'
import StaffManagerModal from './components/StaffManagerModal'
import MarketTrendsTab from './components/MarketTrendsTab'

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Out for Delivery / Ready for Pickup',
  'Completed',
  'Cancelled',
]

const ORDER_FILTER_TABS = ['All', 'Pending', 'Completed', 'Cancelled']

const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  Preparing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'Out for Delivery / Ready for Pickup': 'bg-purple-50 text-purple-800 border-purple-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
}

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
  harvest_date: '',
}

const emptyCheckoutForm = {
  buyer_name: '',
  buyer_type: 'consumer',
  fulfillment_method: 'delivery',
  hub_or_address: '',
}

function toDateInputValue(rawDate) {
  if (!rawDate) return ''
  const str = String(rawDate).trim()

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str
  }

  const parsed = new Date(rawDate)
  if (Number.isNaN(parsed.getTime())) {
    return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : ''
  }

  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getHarvestPriorityInfo(harvestDate, stock) {
  if (!harvestDate) return null
  const dateStr = toDateInputValue(harvestDate)
  if (!dateStr) return null

  const harvest = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(harvest.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const diffDays = Math.floor((today - harvest) / (1000 * 60 * 60 * 24))
  const formattedDate = harvest.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
  })

  if (diffDays < 0) {
    return {
      label: `Scheduled (${formattedDate})`,
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
      isPriority: false,
      formattedDate,
    }
  }

  if (diffDays <= 1) {
    return {
      label: diffDays === 0 ? 'Harvested Today' : `${diffDays}d since harvest`,
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      isPriority: false,
      formattedDate,
    }
  }

  if (diffDays <= 3) {
    return {
      label: `${diffDays}d since harvest`,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      isPriority: false,
      formattedDate,
    }
  }

  return {
    label: Number(stock) > 0 ? `Prioritize Sell (${diffDays}d)` : `${diffDays}d since harvest`,
    badgeClass:
      Number(stock) > 0
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : 'bg-stone-100 text-stone-600 border-stone-200',
    isPriority: Number(stock) > 0,
    formattedDate,
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('landing')

  // Auth & Role state
  const [currentUser, setCurrentUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [staffModalOpen, setStaffModalOpen] = useState(false)

  const isHeadAdmin = currentUser?.role === 'head_admin'
  const isStaffOrHead =
    currentUser?.role === 'head_admin' || currentUser?.role === 'staff_admin'

  // Produce state
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [priorityQueueOnly, setPriorityQueueOnly] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loadingProduce, setLoadingProduce] = useState(true)
  const [produceError, setProduceError] = useState('')
  const [produceForm, setProduceForm] = useState(emptyProduceForm)
  const [savingProduce, setSavingProduce] = useState(false)
  const [produceFeedback, setProduceFeedback] = useState('')
  const [editSuccessModal, setEditSuccessModal] = useState({
    isOpen: false,
    item: null,
  })

  // Cart / Checkout state
  const [cart, setCart] = useState([])
  const [cartNotice, setCartNotice] = useState('')
  const [checkoutForm, setCheckoutForm] = useState(emptyCheckoutForm)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [orderFeedback, setOrderFeedback] = useState('')

  // Orders & Summary state
  const [orders, setOrders] = useState([])
  const [orderFilter, setOrderFilter] = useState('All')
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [cancellingOrderId, setCancellingOrderId] = useState(null)
  const [ordersFeedback, setOrdersFeedback] = useState('')
  const [summary, setSummary] = useState(null)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [farmSupplyFilter, setFarmSupplyFilter] = useState('all')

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

  const fetchOrders = async (userObj = currentUser) => {
    if (!userObj) {
      setOrders([])
      return
    }
    try {
      setLoadingOrders(true)
      const res = await api.get('/orders')
      setOrders(Array.isArray(res.data?.data) ? res.data.data : [])
    } catch (err) {
      console.error(err)
      setOrders([])
    } finally {
      setLoadingOrders(false)
    }
  }

  const fetchSummary = async (userObj = currentUser) => {
    const canViewSummary =
      userObj?.role === 'head_admin' || userObj?.role === 'staff_admin'
    if (!canViewSummary) {
      setSummary(null)
      return
    }
    try {
      setLoadingSummary(true)
      const res = await api.get('/orders/summary')
      setSummary(res.data?.data || null)
    } catch (err) {
      console.error(err)
      setSummary(null)
    } finally {
      setLoadingSummary(false)
    }
  }

  useEffect(() => {
    let active = true

    const initApp = async () => {
      await fetchProduce()
      const token = localStorage.getItem('agrikonek_token')
      const savedUserRaw = localStorage.getItem('agrikonek_user')

      if (savedUserRaw && active) {
        try {
          const parsedSavedUser = JSON.parse(savedUserRaw)
          if (parsedSavedUser) {
            setCurrentUser(parsedSavedUser)
            if (parsedSavedUser.full_name) {
              setCheckoutForm((prev) => ({
                ...prev,
                buyer_name: prev.buyer_name || parsedSavedUser.full_name,
              }))
            }
          }
        } catch {
          localStorage.removeItem('agrikonek_user')
        }
      }

      if (!token) {
        if (active) setCheckingAuth(false)
        return
      }

      try {
        const { data } = await api.get('/auth/me')
        const authedUser = data.user || null
        if (!active) return

        if (authedUser) {
          localStorage.setItem('agrikonek_user', JSON.stringify(authedUser))
          setCurrentUser(authedUser)
          if (authedUser.full_name) {
            setCheckoutForm((prev) => ({
              ...prev,
              buyer_name: prev.buyer_name || authedUser.full_name,
            }))
          }
          await fetchOrders(authedUser)
          if (authedUser.role === 'head_admin' || authedUser.role === 'staff_admin') {
            await fetchSummary(authedUser)
          }
        }
      } catch (err) {
        const status = err.response?.status
        if (status === 401 || status === 403) {
          localStorage.removeItem('agrikonek_token')
          localStorage.removeItem('agrikonek_user')
          if (active) {
            setCurrentUser(null)
            setOrders([])
            setSummary(null)
          }
        }
      } finally {
        if (active) setCheckingAuth(false)
      }
    }

    initApp()
    return () => {
      active = false
    }
  }, [])

  const handleAuthSuccess = async (user, token) => {
    if (token) {
      localStorage.setItem('agrikonek_token', token)
    }
    if (user) {
      localStorage.setItem('agrikonek_user', JSON.stringify(user))
    }

    const nextIsStaffOrHead =
      user?.role === 'head_admin' || user?.role === 'staff_admin'
    if (!nextIsStaffOrHead) {
      setPriorityQueueOnly(false)
      setLowStockOnly(false)
      setFarmSupplyFilter('all')
    }

    setCurrentUser(user)
    if (user?.full_name) {
      setCheckoutForm((prev) => ({
        ...prev,
        buyer_name: user.full_name,
      }))
    }
    await fetchOrders(user)
    if (nextIsStaffOrHead) {
      await fetchSummary(user)
    } else {
      setSummary(null)
      if (activeTab === 'summary') setActiveTab('marketplace')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('agrikonek_token')
    localStorage.removeItem('agrikonek_user')
    setCurrentUser(null)
    setOrders([])
    setOrderFilter('All')
    setSummary(null)
    setFarmSupplyFilter('all')
    setCart([])
    setCartNotice('')
    setOrderFeedback('')
    setCheckoutForm(emptyCheckoutForm)
    setPriorityQueueOnly(false)
    setLowStockOnly(false)
    setProduceForm(emptyProduceForm)
    setEditSuccessModal({ isOpen: false, item: null })
    setStaffModalOpen(false)
    if (
      activeTab === 'summary' ||
      activeTab === 'orders' ||
      activeTab === 'checkout'
    ) {
      setActiveTab('landing')
    }
  }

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

      if (isStaffOrHead && priorityQueueOnly) {
        const info = getHarvestPriorityInfo(item.harvest_date, item.stock)
        if (!info?.isPriority) return false
      }

      if (isStaffOrHead && lowStockOnly) {
        if (Number(item.stock ?? 0) > 10) return false
      }

      if (!q) return true

      const name = String(item.name || '').toLowerCase()
      const category = String(item.category || '').toLowerCase()
      const farm = isStaffOrHead ? String(item.farm_or_coop || '').toLowerCase() : ''
      return name.includes(q) || category.includes(q) || farm.includes(q)
    })
  }, [items, search, selectedCategory, isStaffOrHead, priorityQueueOnly, lowStockOnly])

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'All') return orders
    return orders.filter((order) => order.status === orderFilter)
  }, [orders, orderFilter])

  const featuredItems = useMemo(() => {
    return items.slice(0, 3)
  }, [items])

  const inventoryStats = useMemo(() => {
    const totalItems = items.length
    const lowOrOutCount = items.filter((i) => Number(i.stock ?? 0) <= 10).length
    const priorityQueueCount = items.filter(
      (i) => getHarvestPriorityInfo(i.harvest_date, i.stock)?.isPriority
    ).length
    const totalValue = items.reduce(
      (sum, i) => sum + Number(i.price || 0) * Number(i.stock || 0),
      0
    )
    return { totalItems, lowOrOutCount, priorityQueueCount, totalValue }
  }, [items])

  // Admin-only farm stock & supply breakdown
  const farmSupplyOverview = useMemo(() => {
    const map = new Map()

    for (const item of items) {
      const farmName = String(item.farm_or_coop || '').trim() || 'Unassigned Supplier'
      const stockNum = Number(item.stock ?? 0)
      const priceNum = Number(item.price || 0)
      const valueNum = stockNum * priceNum

      if (!map.has(farmName)) {
        map.set(farmName, {
          farmName,
          totalStock: 0,
          totalValue: 0,
          outOfStockCount: 0,
          lowStockCount: 0,
          products: [],
        })
      }

      const entry = map.get(farmName)
      entry.totalStock += stockNum
      entry.totalValue += valueNum
      if (stockNum <= 0) {
        entry.outOfStockCount += 1
      } else if (stockNum <= 10) {
        entry.lowStockCount += 1
      }

      entry.products.push({
        id: item.id,
        name: item.name,
        category: item.category,
        stock: stockNum,
        unit: item.unit || 'kg',
        price: priceNum,
      })
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.totalStock !== a.totalStock) return b.totalStock - a.totalStock
      return a.farmName.localeCompare(b.farmName)
    })
  }, [items])

  const filteredFarmSupply = useMemo(() => {
    if (farmSupplyFilter === 'has_stock') {
      return farmSupplyOverview.filter((f) => f.totalStock > 0)
    }
    if (farmSupplyFilter === 'depleted_or_low') {
      return farmSupplyOverview.filter(
        (f) => f.totalStock <= 0 || f.outOfStockCount > 0 || f.lowStockCount > 0
      )
    }
    return farmSupplyOverview
  }, [farmSupplyOverview, farmSupplyFilter])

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
      harvest_date: toDateInputValue(item.harvest_date),
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleProduceSubmit = async (e) => {
    e.preventDefault()
    if (!isStaffOrHead) return
    setSavingProduce(true)
    setProduceFeedback('')

    const editingId = produceForm.id
    const payload = {
      name: produceForm.name.trim(),
      category: produceForm.category.trim(),
      farm_or_coop: produceForm.farm_or_coop.trim(),
      description: produceForm.description.trim(),
      price: Number(produceForm.price),
      unit: produceForm.unit.trim() || 'kg',
      min_order_qty: Number(produceForm.min_order_qty) || 1,
      stock: Number(produceForm.stock),
      harvest_date: produceForm.harvest_date || null,
    }

    try {
      if (editingId) {
        await api.put(`/produce/${editingId}`, payload)
        const updatedSnapshot = {
          id: editingId,
          ...payload,
          harvest_date: produceForm.harvest_date || '',
        }
        setProduceForm(updatedSnapshot)
        setProduceFeedback('Produce item updated.')
        setEditSuccessModal({
          isOpen: true,
          item: updatedSnapshot,
        })
      } else {
        await api.post('/produce', payload)
        setProduceForm(emptyProduceForm)
        setProduceFeedback('New produce item added.')
      }
      await Promise.all([fetchProduce(), fetchSummary()])
    } catch (err) {
      setProduceFeedback(err.response?.data?.message || err.message || 'Failed to save produce item')
    } finally {
      setSavingProduce(false)
    }
  }

  const handleContinueEditing = () => {
    setEditSuccessModal({ isOpen: false, item: null })
  }

  const handleFinishEditing = () => {
    setEditSuccessModal({ isOpen: false, item: null })
    setProduceForm(emptyProduceForm)
    setProduceFeedback('')
  }

  const handleDeleteProduce = async (item) => {
    if (!isStaffOrHead) return
    setProduceFeedback('')
    try {
      await api.delete(`/produce/${item.id}`)
      if (produceForm.id === item.id) {
        setProduceForm(emptyProduceForm)
        setEditSuccessModal({ isOpen: false, item: null })
      }
      setCart((prev) => prev.filter((c) => c.produce.id !== item.id))
      setProduceFeedback(`Deleted "${item.name}".`)
      await Promise.all([fetchProduce(), fetchSummary()])
    } catch (err) {
      setProduceFeedback(
        err.response?.data?.message || err.message || 'Failed to delete produce item'
      )
    }
  }

  // Cart & Checkout handlers (signed-in users only)
  const handleAddToCart = (produce) => {
    if (!currentUser) {
      setCartNotice('Please sign in or register first before adding produce to your order.')
      setAuthModalOpen(true)
      return false
    }

    setOrderFeedback('')
    const moq = Number(produce.min_order_qty) || 1
    const maxStock = Number(produce.stock) || 0
    if (maxStock <= 0) return false

    let finalQty = Math.min(moq, maxStock)
    let cappedByStock = false

    setCart((prev) => {
      const existing = prev.find((c) => c.produce.id === produce.id)
      if (existing) {
        const desiredQty = Number(existing.quantity || 0) + moq
        finalQty = Math.min(desiredQty, maxStock)
        cappedByStock = desiredQty > maxStock
        return prev.map((c) =>
          c.produce.id === produce.id ? { ...c, produce, quantity: finalQty } : c
        )
      }
      cappedByStock = moq > maxStock
      return [...prev, { produce, quantity: finalQty }]
    })

    setCartNotice(
      cappedByStock
        ? `Added ${produce.name} (capped at ${finalQty} ${produce.unit || 'kg'} available stock).`
        : `Added ${produce.name} to order list (${finalQty} ${produce.unit || 'kg'} • MOQ ${moq}).`
    )
    return true
  }

  const handleCartQtyChange = (produceId, rawQty) => {
    const parsed = Number(rawQty)
    setCart((prev) =>
      prev.map((c) => {
        if (c.produce.id !== produceId) return c
        const minQty = Number(c.produce.min_order_qty) || 1
        const maxQty = Math.max(minQty, Number(c.produce.stock) || minQty)
        if (Number.isNaN(parsed)) return { ...c, quantity: minQty }
        const clamped = Math.min(Math.max(parsed, minQty), maxQty)
        return { ...c, quantity: clamped }
      })
    )
  }

  const handleRemoveFromCart = (produceId) => {
    setCart((prev) => prev.filter((c) => c.produce.id !== produceId))
  }

  const handleClearCart = () => {
    setCart([])
    setCartNotice('')
  }

  const totalCartUnits = useMemo(() => {
    return cart.reduce((sum, entry) => sum + Number(entry.quantity || 0), 0)
  }, [cart])

  const cartTotal = useMemo(() => {
    return cart.reduce(
      (sum, entry) => sum + Number(entry.produce.price || 0) * Number(entry.quantity || 0),
      0
    )
  }, [cart])

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault()
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    setOrderFeedback('')
    setCartNotice('')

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
      setCheckoutForm((prev) => ({
        ...emptyCheckoutForm,
        buyer_name: currentUser?.full_name || '',
      }))
      setOrderFeedback('Order placed! Inventory stock has been updated.')
      await Promise.all([
        fetchProduce(),
        fetchOrders(currentUser),
        isStaffOrHead ? fetchSummary(currentUser) : Promise.resolve(),
      ])
    } catch (err) {
      setOrderFeedback(err.response?.data?.message || err.message || 'Failed to place order')
    } finally {
      setPlacingOrder(false)
    }
  }

  const handleStatusChange = async (orderId, nextStatus) => {
    if (!isStaffOrHead) return
    setOrdersFeedback('')
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, { status: nextStatus })
      if (data?.stockRestored) {
        setOrdersFeedback(`Order #${orderId} cancelled and inventory stock restored.`)
      } else {
        setOrdersFeedback(`Order #${orderId} updated to ${nextStatus}.`)
      }
      await Promise.all([fetchProduce(), fetchOrders(), fetchSummary()])
    } catch (err) {
      setOrdersFeedback(err.response?.data?.message || 'Failed to update order status.')
    }
  }

  const handleCustomerCancelOrder = async (orderId) => {
    const confirmed = window.confirm(
      `Cancel Order #${orderId}? Reserved stock will be returned to the marketplace.`
    )
    if (!confirmed) return

    setCancellingOrderId(orderId)
    setOrdersFeedback('')
    try {
      await api.patch(`/orders/${orderId}/cancel`)
      setOrdersFeedback(`Order #${orderId} has been cancelled and stock was restored.`)
      await Promise.all([
        fetchProduce(),
        fetchOrders(),
        isStaffOrHead ? fetchSummary() : Promise.resolve(),
      ])
    } catch (err) {
      setOrdersFeedback(err.response?.data?.message || 'Unable to cancel order.')
    } finally {
      setCancellingOrderId(null)
    }
  }

  const handleExportSummaryCsv = () => {
    if (!summary) return

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const rows = [
      ['AgriKonek Inventory & Sales Summary Report'],
      ['Generated At', new Date().toLocaleString('en-PH')],
      [],
      ['SALES OVERVIEW'],
      ['Total Orders', summary.sales?.total_orders ?? 0],
      ['Active Revenue (PHP)', Number(summary.sales?.total_revenue ?? 0).toFixed(2)],
      ['Pending Orders', summary.sales?.pending_orders ?? 0],
      ['Completed Orders', summary.sales?.completed_orders ?? 0],
      [],
      ['TOP MOVING PRODUCE'],
      ['Rank', 'Produce Name', 'Quantity Sold', 'Total Sales (PHP)'],
      ...(summary.topProduce || []).map((prod, idx) => [
        idx + 1,
        prod.produce_name,
        prod.total_qty_sold,
        Number(prod.total_sales || 0).toFixed(2),
      ]),
      [],
      ['FARM / SUPPLIER STOCK OVERVIEW (ADMIN)'],
      ['Farm / Co-op', 'Listings Count', 'Total Remaining Stock', 'Stock Value (PHP)', 'Out of Stock SKUs'],
      ...farmSupplyOverview.map((farm) => [
        farm.farmName,
        farm.products.length,
        farm.totalStock,
        Number(farm.totalValue || 0).toFixed(2),
        farm.outOfStockCount,
      ]),
      [],
      ['CURRENT PRODUCE INVENTORY'],
      ['ID', 'Name', 'Category', 'Farm/Co-op', 'Price (PHP)', 'Unit', 'Stock', 'Harvest Date'],
      ...items.map((item) => [
        item.id,
        item.name,
        item.category,
        item.farm_or_coop,
        Number(item.price || 0).toFixed(2),
        item.unit || 'kg',
        item.stock ?? 0,
        toDateInputValue(item.harvest_date) || 'N/A',
      ]),
    ]

    const csvContent = rows.map((r) => r.map(escapeCsv).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute(
      'download',
      `agrikonek-report-${new Date().toISOString().slice(0, 10)}.csv`
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handlePrintReport = () => {
    window.print()
  }

  const categoryChartData = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      const cat = item.category || 'Uncategorized'
      const current = map.get(cat) || { category: cat, stockKg: 0, stockValue: 0 }
      current.stockKg += Number(item.stock || 0)
      current.stockValue += Number(item.price || 0) * Number(item.stock || 0)
      map.set(cat, current)
    }
    return Array.from(map.values())
  }, [items])

  const formatOrderDate = (dateValue) => {
    if (!dateValue) return ''
    const d = new Date(dateValue)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 py-6 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar & Navigation */}
        <header className="bg-white border border-stone-200 rounded-2xl px-6 py-4 shadow-sm flex flex-col gap-3.5 print:hidden">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('landing')}
              className="text-left group w-fit"
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-950 group-hover:text-emerald-700 transition">
                  AgriKonek
                </span>
                <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Farm-to-Consumer
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Direct farm produce marketplace &amp; cooperative inventory hub
              </p>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {currentUser && cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderFeedback('')
                    setActiveTab('checkout')
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition"
                >
                  Checkout ({cart.length}) • ₱{cartTotal.toFixed(0)}
                </button>
              )}

              {!checkingAuth && currentUser ? (
                <>
                  <div className="px-3 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-xs">
                    <span className="font-semibold text-stone-800">{currentUser.full_name}</span>
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold uppercase">
                      {currentUser.role.replace('_', ' ')}
                    </span>
                  </div>

                  {isHeadAdmin && (
                    <button
                      type="button"
                      onClick={() => setStaffModalOpen(true)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 transition"
                    >
                      Manage Staff
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-3 py-2 text-xs font-medium rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 transition"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                !checkingAuth && (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition"
                  >
                    Sign In / Register
                  </button>
                )
              )}
            </div>
          </div>

          <nav className="flex flex-wrap gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setActiveTab('landing')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                activeTab === 'landing'
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('marketplace')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                activeTab === 'marketplace'
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
              }`}
            >
              Marketplace &amp; Inventory
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setOrderFeedback('')
                  setActiveTab('checkout')
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                  activeTab === 'checkout'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                Order Checkout{cart.length > 0 ? ` (${cart.length})` : ''}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('trends')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                activeTab === 'trends'
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
              }`}
            >
              Market Trends
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('orders')
                  setOrdersFeedback('')
                  fetchOrders()
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                  activeTab === 'orders'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                {isStaffOrHead ? `Orders (${orders.length})` : `My Orders (${orders.length})`}
              </button>
            )}

            {isStaffOrHead && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('summary')
                  fetchSummary()
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                  activeTab === 'summary'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                Summary Report
              </button>
            )}
          </nav>
        </header>

        {/* DEDICATED LANDING PAGE */}
        {activeTab === 'landing' && (
          <div className="space-y-6">
            <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Direct Farm-to-Consumer Platform
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900 leading-tight">
                  Fresh local produce, sourced straight from partner farms.
                </h2>
                <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
                  AgriKonek connects households, food stalls, and bulk buyers directly with local
                  farmers and cooperatives—offering clear minimum order quantities, real-time
                  stock visibility, and straightforward delivery or hub pickup.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition"
                  >
                    Browse Marketplace
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('trends')}
                    className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-stone-100 text-stone-800 border border-stone-300 hover:bg-stone-200/70 transition"
                  >
                    View Market Trends
                  </button>
                  {!currentUser && !checkingAuth && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-4 py-2.5 text-sm font-medium rounded-xl text-emerald-800 hover:bg-emerald-50 transition"
                    >
                      Sign In / Register
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 bg-stone-50 border border-stone-200 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    How Ordering Works
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    {items.length} Active Listings
                  </span>
                </div>

                <div className="space-y-3.5 text-xs sm:text-sm">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-800 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-stone-900">Sign in &amp; pick listings</p>
                      <p className="text-stone-600 text-xs">
                        Browse unit prices, available stock, and minimum order quantities (MOQ).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-800 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-stone-900">Review &amp; checkout in one step</p>
                      <p className="text-stone-600 text-xs">
                        Adjust quantities on the dedicated checkout page and pick delivery or hub
                        pickup.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-800 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-stone-900">Track or cancel while pending</p>
                      <p className="text-stone-600 text-xs">
                        View itemized receipts and manage pending orders smoothly.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Value Pillars */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Direct Sourcing
                </p>
                <h3 className="text-base font-semibold text-stone-900">
                  Farms &amp; Cooperatives First
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Curated produce supplied by local partner farms and cooperatives with consistent
                  quality and per-unit pricing.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Clear Order Rules
                </p>
                <h3 className="text-base font-semibold text-stone-900">
                  MOQ &amp; Live Stock Sync
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Quantities automatically respect minimum order requirements and live stock levels on
                  checkout.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Market Context
                </p>
                <h3 className="text-base font-semibold text-stone-900">
                  Price &amp; Demand Insights
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Explore commodity price trends and seasonal signals to plan retail or bulk
                  purchases.
                </p>
              </div>
            </section>

            {/* Live Catalog Preview Strip */}
            {featuredItems.length > 0 && (
              <section className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-stone-900">
                      Available in the Marketplace
                    </h3>
                    <p className="text-xs text-stone-500">
                      {currentUser
                        ? 'Preview current listings and start an order.'
                        : 'Sign in to add produce items to your order list.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 underline"
                  >
                    See all ({items.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {featuredItems.map((item) => {
                    const isOut = Number(item.stock ?? 0) <= 0
                    return (
                      <div
                        key={item.id}
                        className="border border-stone-200 rounded-xl p-4 bg-stone-50/50 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              {item.category}
                            </span>
                            <span className="text-stone-500">
                              Stock: {item.stock} {item.unit || 'kg'}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-stone-900 mt-2">{item.name}</h4>
                          <p className="text-xs text-stone-500">
                            {isStaffOrHead && item.farm_or_coop
                              ? item.farm_or_coop
                              : 'AgriKonek Curated Supply'}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-stone-200/70">
                          <span className="text-sm font-bold text-emerald-800">
                            ₱{Number(item.price || 0).toFixed(2)}{' '}
                            <span className="text-[11px] font-normal text-stone-500">
                              / {item.unit || 'kg'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentUser) {
                                setAuthModalOpen(true)
                                return
                              }
                              const added = handleAddToCart(item)
                              if (added) setActiveTab('checkout')
                            }}
                            disabled={isOut}
                            className="px-3 py-1 text-xs font-semibold rounded-lg bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 transition"
                          >
                            {isOut
                              ? 'Out of Stock'
                              : currentUser
                                ? 'Order Now'
                                : 'Sign In to Order'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 1: MARKETPLACE & INVENTORY (PURE CATALOG + STAFF/ADMIN FORM) */}
        {activeTab === 'marketplace' && (
          <div className="space-y-6">
            {/* Quick Metrics Row */}
            <div
              className={`grid grid-cols-1 gap-4 ${
                isStaffOrHead ? 'sm:grid-cols-4' : 'sm:grid-cols-2'
              }`}
            >
              <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
                <p className="text-xs font-medium text-stone-500">Listed Produce</p>
                <p className="text-xl font-bold text-stone-900 mt-0.5">
                  {inventoryStats.totalItems} items
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
                <p className="text-xs font-medium text-stone-500">Low / Out of Stock (&le;10)</p>
                <p className="text-xl font-bold text-amber-700 mt-0.5">
                  {inventoryStats.lowOrOutCount} items
                </p>
              </div>

              {isStaffOrHead && (
                <>
                  <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
                    <p className="text-xs font-medium text-stone-500">Harvest Priority Queue</p>
                    <p className="text-xl font-bold text-rose-700 mt-0.5">
                      {inventoryStats.priorityQueueCount} items
                    </p>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
                    <p className="text-xs font-medium text-stone-500">Estimated Inventory Value</p>
                    <p className="text-xl font-bold text-emerald-700 mt-0.5">
                      ₱{inventoryStats.totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </>
              )}
            </div>

            {!checkingAuth && !currentUser && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm">
                <p className="text-amber-950">
                  <strong>Guest View:</strong> You can browse produce and market trends, but you need
                  to sign in to add items to an order or checkout.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition shrink-0"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            {isStaffOrHead && (
              <form
                onSubmit={handleProduceSubmit}
                className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    name="name"
                    value={produceForm.name}
                    onChange={handleProduceChange}
                    placeholder="Produce name"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="category"
                    value={produceForm.category}
                    onChange={handleProduceChange}
                    placeholder="Category (e.g. Vegetables)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="farm_or_coop"
                    value={produceForm.farm_or_coop}
                    onChange={handleProduceChange}
                    placeholder="Farm or co-op name (admin tracking)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="text"
                    name="unit"
                    value={produceForm.unit}
                    onChange={handleProduceChange}
                    placeholder="Unit (e.g. kg)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="number"
                    min="0"
                    name="stock"
                    value={produceForm.stock}
                    onChange={handleProduceChange}
                    placeholder="Available stock"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <input
                    type="number"
                    min="1"
                    name="min_order_qty"
                    value={produceForm.min_order_qty}
                    onChange={handleProduceChange}
                    placeholder="Min order qty (MOQ)"
                    required
                    className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <div className="flex flex-col">
                    <input
                      type="date"
                      name="harvest_date"
                      value={produceForm.harvest_date}
                      onChange={handleProduceChange}
                      title="Harvest Date (internal admin tracking)"
                      className="px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-stone-700"
                    />
                    <span className="text-[11px] text-stone-400 mt-0.5 px-1">
                      Harvest Date (admin-only tracking)
                    </span>
                  </div>
                  <input
                    type="text"
                    name="description"
                    value={produceForm.description}
                    onChange={handleProduceChange}
                    placeholder="Short description (optional)"
                    className="sm:col-span-2 lg:col-span-4 px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-emerald-700">{produceFeedback}</p>
                  <button
                    type="submit"
                    disabled={savingProduce}
                    className="px-4 py-2 text-sm font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {savingProduce
                      ? 'Saving...'
                      : produceForm.id
                        ? 'Update Produce'
                        : 'Add Produce'}
                  </button>
                </div>
              </form>
            )}

            {/* Search, Category Pills & Full-Width Catalog */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isStaffOrHead
                      ? 'Search produce, farm, or category...'
                      : 'Search produce or category...'
                  }
                  className="flex-1 px-4 py-2.5 text-sm bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                {isStaffOrHead && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setLowStockOnly((prev) => !prev)}
                      className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                        lowStockOnly
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                      }`}
                    >
                      {lowStockOnly ? 'Showing Low Stock' : 'Low Stock (≤10)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriorityQueueOnly((prev) => !prev)}
                      className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                        priorityQueueOnly
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                      }`}
                    >
                      {priorityQueueOnly ? 'Showing Priority Queue' : 'Priority Queue'}
                    </button>
                  </div>
                )}
              </div>

              {cartNotice && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
                  <span>{cartNotice}</span>
                  <div className="flex items-center gap-3">
                    {currentUser && cart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrderFeedback('')
                          setActiveTab('checkout')
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-800 text-white font-semibold hover:bg-emerald-900 transition"
                      >
                        Go to Checkout ({cart.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCartNotice('')}
                      className="text-emerald-700 hover:text-emerald-950 font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {categories.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition ${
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredItems.length === 0 ? (
                    <div className="col-span-full bg-white border border-stone-200 rounded-2xl p-6 text-sm text-stone-500">
                      No matching produce items found.
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const numericStock = Number(item.stock ?? 0)
                      const isOutOfStock = numericStock <= 0
                      const isLowStock = numericStock > 0 && numericStock <= 10
                      const harvestInfo = isStaffOrHead
                        ? getHarvestPriorityInfo(item.harvest_date, numericStock)
                        : null
                      const inCart = currentUser
                        ? cart.find((c) => c.produce.id === item.id)
                        : null

                      return (
                        <div
                          key={item.id}
                          className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  {item.category}
                                </span>
                                {harvestInfo && (
                                  <span
                                    className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${harvestInfo.badgeClass}`}
                                  >
                                    {harvestInfo.label}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-stone-500">
                                MOQ: {item.min_order_qty} {item.unit || 'kg'}
                              </span>
                            </div>

                            <h3 className="text-lg font-semibold text-stone-900 mt-2">
                              {item.name}
                            </h3>

                            {isStaffOrHead && (item.farm_or_coop || harvestInfo?.formattedDate) && (
                              <p className="text-xs text-stone-500">
                                {item.farm_or_coop}
                                {item.farm_or_coop && harvestInfo?.formattedDate && <span> &bull; </span>}
                                {harvestInfo?.formattedDate && (
                                  <span>Harvested {harvestInfo.formattedDate}</span>
                                )}
                              </p>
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

                              {isStaffOrHead && (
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
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isOutOfStock}
                              onClick={() => handleAddToCart(item)}
                              className="w-full py-2 text-xs font-semibold rounded-xl bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 transition"
                            >
                              {isOutOfStock
                                ? 'Out of Stock'
                                : !currentUser
                                  ? 'Sign In to Order'
                                  : inCart
                                    ? `Add More (${inCart.quantity} ${item.unit || 'kg'} in list)`
                                    : 'Add to Order'}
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
        )}

        {/* DEDICATED ORDER CHECKOUT PAGE (SIGNED-IN USERS ONLY) */}
        {activeTab === 'checkout' && currentUser && (
          <div className="space-y-6">
            <section className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Order Summary &amp; Fulfillment
                </span>
                <h2 className="text-xl font-bold text-stone-900 mt-1.5">
                  Order Checkout
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                  {cart.length > 0
                    ? `${cart.length} produce item${cart.length > 1 ? 's' : ''} selected • ${totalCartUnits} total units`
                    : 'Review your selected produce and submit your delivery or hub pickup order.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('marketplace')}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-stone-300 text-stone-800 hover:bg-stone-50 transition self-start sm:self-auto"
              >
                &larr; Back to Marketplace
              </button>
            </section>

            {orderFeedback && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl p-4 text-xs sm:text-sm font-medium flex flex-wrap items-center justify-between gap-3">
                <span>{orderFeedback}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('orders')
                      fetchOrders()
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 transition"
                  >
                    View Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="text-xs font-semibold underline text-emerald-800"
                  >
                    Continue Browsing
                  </button>
                </div>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-8 shadow-sm text-center space-y-3">
                <p className="text-sm font-semibold text-stone-800">
                  Your order list is currently empty.
                </p>
                <p className="text-xs text-stone-500 max-w-md mx-auto">
                  Head over to the Marketplace &amp; Inventory tab and click &ldquo;Add to
                  Order&rdquo; on any available produce item.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('marketplace')}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition"
                >
                  Browse Produce Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Selected Items */}
                <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <h3 className="text-base font-semibold text-stone-900">
                      Selected Produce ({cart.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleClearCart}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Clear all items
                    </button>
                  </div>

                  <div className="divide-y divide-stone-100">
                    {cart.map(({ produce, quantity }) => {
                      const minQty = Number(produce.min_order_qty) || 1
                      const maxQty = Number(produce.stock) || minQty
                      const lineTotal = Number(produce.price || 0) * Number(quantity || 0)

                      return (
                        <div
                          key={produce.id}
                          className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-stone-900">
                                {produce.name}
                              </span>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {produce.category}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500">
                              ₱{Number(produce.price || 0).toFixed(2)} / {produce.unit || 'kg'}
                            </p>
                            <p className="text-[11px] text-stone-400">
                              Min MOQ: {minQty} {produce.unit || 'kg'} &bull; Available Stock:{' '}
                              {maxQty} {produce.unit || 'kg'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4">
                            <label className="flex items-center gap-1.5 text-xs text-stone-600">
                              <span>Qty ({produce.unit || 'kg'}):</span>
                              <input
                                type="number"
                                min={minQty}
                                max={maxQty}
                                value={quantity}
                                onChange={(e) => handleCartQtyChange(produce.id, e.target.value)}
                                className="w-20 px-2.5 py-1.5 border border-stone-300 rounded-lg text-sm font-medium text-stone-900"
                              />
                            </label>

                            <div className="text-right min-w-[84px]">
                              <p className="text-sm font-bold text-emerald-700">
                                ₱{lineTotal.toFixed(2)}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromCart(produce.id)}
                                className="text-[11px] text-red-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Right: Buyer & Checkout Form */}
                <form
                  onSubmit={handleCheckoutSubmit}
                  className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4"
                >
                  <h3 className="text-base font-semibold text-stone-900 border-b border-stone-100 pb-3">
                    Buyer &amp; Fulfillment Details
                  </h3>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={checkoutForm.buyer_name}
                      onChange={(e) =>
                        setCheckoutForm((prev) => ({ ...prev, buyer_name: e.target.value }))
                      }
                      placeholder="Buyer name"
                      required
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={checkoutForm.buyer_type}
                        onChange={(e) =>
                          setCheckoutForm((prev) => ({ ...prev, buyer_type: e.target.value }))
                        }
                        className="px-3 py-2 text-sm border border-stone-300 rounded-xl bg-white"
                      >
                        <option value="consumer">Consumer</option>
                        <option value="bulk_buyer">Bulk Buyer</option>
                      </select>

                      <select
                        value={checkoutForm.fulfillment_method}
                        onChange={(e) =>
                          setCheckoutForm((prev) => ({
                            ...prev,
                            fulfillment_method: e.target.value,
                          }))
                        }
                        className="px-3 py-2 text-sm border border-stone-300 rounded-xl bg-white"
                      >
                        <option value="delivery">Delivery</option>
                        <option value="hub_pickup">Hub Pickup</option>
                      </select>
                    </div>

                    <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/80 rounded-lg px-3 py-2">
                      {checkoutForm.buyer_type === 'bulk_buyer'
                        ? 'Bulk Buyer: Best for food stalls, resellers, and larger batch orders. Make sure each item meets its MOQ.'
                        : 'Consumer: Ideal for household and retail produce orders with flexible delivery or hub pickup.'}
                    </p>

                    <input
                      type="text"
                      value={checkoutForm.hub_or_address}
                      onChange={(e) =>
                        setCheckoutForm((prev) => ({ ...prev, hub_or_address: e.target.value }))
                      }
                      placeholder="Delivery address or pickup hub"
                      required
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="space-y-2 pt-3 border-t border-stone-100 text-xs">
                    <div className="flex items-center justify-between text-stone-600">
                      <span>Total Items</span>
                      <span className="font-semibold text-stone-900">{cart.length}</span>
                    </div>
                    <div className="flex items-center justify-between text-stone-600">
                      <span>Total Quantity</span>
                      <span className="font-semibold text-stone-900">{totalCartUnits} units</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-sm font-bold">
                      <span>Total Amount</span>
                      <span className="text-emerald-700 text-lg">₱{cartTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder || cart.length === 0}
                    className="w-full py-2.5 text-sm font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 transition"
                  >
                    {placingOrder ? 'Placing Order...' : 'Place Order'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MARKET TRENDS & FARMER INTELLIGENCE */}
        {activeTab === 'trends' && (
          <div className="space-y-6">
            <section className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                Market Intelligence
              </span>
              <h2 className="text-xl font-bold text-stone-900 mt-1.5">
                Produce Price &amp; Demand Trends
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1">
                Compare farm-gate pricing, seasonal movement, and market signals before placing bulk or
                retail orders.
              </p>
            </section>
            <MarketTrendsTab user={currentUser} />
          </div>
        )}

        {/* TAB 3: ORDERS (WITH ITEMIZED RECEIPT & CUSTOMER CANCEL) */}
        {activeTab === 'orders' && currentUser && (
          <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">
                  {isStaffOrHead ? 'All Orders' : 'My Orders'}
                </h2>
                <p className="text-xs text-stone-500">
                  {isStaffOrHead
                    ? 'Review itemized receipts and update fulfillment statuses.'
                    : 'Track your produce orders. Pending orders can be cancelled with automatic stock restoration.'}
                </p>
              </div>
              {ordersFeedback && (
                <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                  {ordersFeedback}
                </p>
              )}
            </div>

            {orders.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {ORDER_FILTER_TABS.map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => setOrderFilter(filterKey)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition ${
                      orderFilter === filterKey
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    {filterKey}
                  </button>
                ))}
              </div>
            )}

            {loadingOrders ? (
              <p className="text-sm text-stone-500">Loading orders...</p>
            ) : filteredOrders.length === 0 ? (
              <p className="text-sm text-stone-500">
                {orderFilter === 'All'
                  ? 'No orders found.'
                  : `No ${orderFilter.toLowerCase()} orders found.`}
              </p>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const statusStyle =
                    STATUS_BADGE_STYLES[order.status] ||
                    'bg-stone-100 text-stone-800 border-stone-200'
                  const canCustomerCancel =
                    !isStaffOrHead && order.status === 'Pending'

                  return (
                    <div
                      key={order.id}
                      className="border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3 bg-stone-50/40"
                    >
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-stone-900">
                              Order #{order.id} &bull; {order.buyer_name}
                            </p>
                            <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded-md bg-stone-200/70 text-stone-700">
                              {order.buyer_type === 'bulk_buyer' ? 'Bulk Buyer' : 'Consumer'}
                            </span>
                            {order.created_at && (
                              <span className="text-xs text-stone-400">
                                {formatOrderDate(order.created_at)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-600 mt-0.5">
                            <span className="font-medium capitalize">
                              {order.fulfillment_method === 'hub_pickup'
                                ? 'Hub Pickup'
                                : 'Delivery'}
                            </span>{' '}
                            &mdash; {order.hub_or_address}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`text-xs font-semibold px-3 py-1 rounded-full border ${statusStyle}`}
                          >
                            {order.status}
                          </span>

                          {isStaffOrHead && (
                            <select
                              value={order.status}
                              onChange={(e) => handleStatusChange(order.id, e.target.value)}
                              className="text-xs border border-stone-300 rounded-lg px-2.5 py-1.5 bg-white font-medium"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          )}

                          {canCustomerCancel && (
                            <button
                              type="button"
                              disabled={cancellingOrderId === order.id}
                              onClick={() => handleCustomerCancelOrder(order.id)}
                              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 transition"
                            >
                              {cancellingOrderId === order.id
                                ? 'Cancelling...'
                                : 'Cancel Order'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Itemized Order Receipt */}
                      {Array.isArray(order.items) && order.items.length > 0 && (
                        <div className="bg-white border border-stone-200 rounded-xl p-3 space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                            Itemized Breakdown
                          </p>
                          <div className="divide-y divide-stone-100">
                            {order.items.map((line) => (
                              <div
                                key={line.id || `${order.id}-${line.produce_id}`}
                                className="py-1.5 flex items-center justify-between text-xs"
                              >
                                <div className="text-stone-700">
                                  <span className="font-semibold text-stone-900">
                                    {line.produce_name}
                                  </span>{' '}
                                  <span className="text-stone-500">
                                    ({line.quantity} &times; ₱
                                    {Number(line.unit_price || 0).toFixed(2)})
                                  </span>
                                </div>
                                <span className="font-semibold text-stone-900">
                                  ₱{Number(line.subtotal || 0).toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs font-bold">
                            <span className="text-stone-700">Order Total</span>
                            <span className="text-emerald-700 text-sm">
                              ₱{Number(order.total_amount || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SUMMARY REPORT */}
        {activeTab === 'summary' && isStaffOrHead && (
          <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 mb-1">
                  Operations Overview
                </span>
                <h2 className="text-lg font-semibold text-stone-900">
                  Inventory &amp; Order Summary
                </h2>
                <p className="text-xs text-stone-500">
                  Real-time sales overview, category stock valuation, and supplier stock allocation
                </p>
              </div>
              {summary && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto print:hidden">
                  <button
                    type="button"
                    onClick={handlePrintReport}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 transition"
                  >
                    Print Report
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSummaryCsv}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition"
                  >
                    Export CSV Report
                  </button>
                </div>
              )}
            </div>

            {loadingSummary ? (
              <p className="text-sm text-stone-500">Loading summary...</p>
            ) : !summary ? (
              <p className="text-sm text-stone-500">No summary data available.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500">Total Orders</p>
                    <p className="text-xl font-bold text-stone-900 mt-1">
                      {summary.sales?.total_orders ?? 0}
                    </p>
                  </div>
                  <div className="border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500">Active Revenue</p>
                    <p className="text-xl font-bold text-emerald-700 mt-1">
                      ₱{Number(summary.sales?.total_revenue ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500">Pending / Completed</p>
                    <p className="text-xl font-bold text-stone-900 mt-1">
                      {summary.sales?.pending_orders ?? 0} / {summary.sales?.completed_orders ?? 0}
                    </p>
                  </div>
                  <div className="border border-stone-200 rounded-xl p-4">
                    <p className="text-xs text-stone-500">Active Produce SKUs</p>
                    <p className="text-xl font-bold text-stone-900 mt-1">
                      {summary.inventory?.total_skus ?? items.length}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="border border-stone-200 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-stone-800 mb-3">
                      Stock Value by Category (₱)
                    </h3>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                          <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar
                            dataKey="stockValue"
                            name="Stock Value (₱)"
                            fill="#047857"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="border border-stone-200 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-stone-800 mb-3">
                      Top Moving Produce (Non-Cancelled)
                    </h3>
                    {!summary.topProduce || summary.topProduce.length === 0 ? (
                      <p className="text-xs text-stone-500">No completed or active order items yet.</p>
                    ) : (
                      <div className="divide-y divide-stone-100">
                        {summary.topProduce.map((prod, idx) => (
                          <div
                            key={prod.produce_id || idx}
                            className="py-2.5 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-semibold text-stone-900">
                                {idx + 1}. {prod.produce_name}
                              </span>
                              <p className="text-stone-500">
                                Sold: {prod.total_qty_sold} units
                              </p>
                            </div>
                            <span className="font-bold text-emerald-700">
                              ₱{Number(prod.total_sales || 0).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Admin-Only Farm Stock & Supply Overview */}
                <div className="border border-stone-200 rounded-xl p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        Farm / Supplier Stock Overview (Admin Only)
                      </h3>
                      <p className="text-xs text-stone-500">
                        Hidden from buyers—check remaining stock per partner farm before accepting
                        overlapping supply.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: 'all', label: `All Farms (${farmSupplyOverview.length})` },
                        {
                          key: 'has_stock',
                          label: `With Stock (${farmSupplyOverview.filter((f) => f.totalStock > 0).length})`,
                        },
                        {
                          key: 'depleted_or_low',
                          label: `Low / Depleted (${
                            farmSupplyOverview.filter(
                              (f) =>
                                f.totalStock <= 0 ||
                                f.outOfStockCount > 0 ||
                                f.lowStockCount > 0
                            ).length
                          })`,
                        },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setFarmSupplyFilter(tab.key)}
                          className={`px-3 py-1 text-[11px] font-semibold rounded-full border transition ${
                            farmSupplyFilter === tab.key
                              ? 'bg-emerald-800 text-white border-emerald-800'
                              : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredFarmSupply.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      No farm supplier entries match this filter.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredFarmSupply.map((farm) => {
                        const isFullyDepleted = farm.totalStock <= 0
                        return (
                          <div
                            key={farm.farmName}
                            className="border border-stone-200 rounded-xl p-3.5 bg-stone-50/60 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-stone-900">
                                  {farm.farmName}
                                </p>
                                <p className="text-[11px] text-stone-500">
                                  {farm.products.length} listing
                                  {farm.products.length > 1 ? 's' : ''} &bull; Stock Value: ₱
                                  {Number(farm.totalValue || 0).toFixed(2)}
                                </p>
                              </div>

                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                  isFullyDepleted
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : farm.lowStockCount > 0 || farm.outOfStockCount > 0
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                              >
                                {isFullyDepleted
                                  ? '0 Stock Left'
                                  : `${farm.totalStock} total units`}
                              </span>
                            </div>

                            <div className="bg-white border border-stone-200/80 rounded-lg divide-y divide-stone-100">
                              {farm.products.map((prod) => (
                                <div
                                  key={prod.id}
                                  className="px-2.5 py-1.5 flex items-center justify-between text-xs"
                                >
                                  <span className="text-stone-800 font-medium truncate pr-2">
                                    {prod.name}{' '}
                                    <span className="text-stone-400">({prod.category})</span>
                                  </span>
                                  <span
                                    className={`font-semibold shrink-0 ${
                                      prod.stock <= 0
                                        ? 'text-red-600'
                                        : prod.stock <= 10
                                          ? 'text-amber-700'
                                          : 'text-emerald-700'
                                    }`}
                                  >
                                    {prod.stock} {prod.unit}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Edit Produce Success Confirmation Modal */}
      {editSuccessModal.isOpen && editSuccessModal.item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-stone-200 rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-sm shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Produce Updated Successfully
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Changes to{' '}
                  <span className="font-semibold text-stone-800">
                    {editSuccessModal.item.name}
                  </span>{' '}
                  (#{editSuccessModal.item.id}) have been saved.
                </p>
              </div>
            </div>

            <div className="bg-stone-50 border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs text-stone-600 space-y-1">
              <div className="flex items-center justify-between">
                <span>Price:</span>
                <span className="font-semibold text-stone-900">
                  ₱{Number(editSuccessModal.item.price || 0).toFixed(2)} /{' '}
                  {editSuccessModal.item.unit || 'kg'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Stock:</span>
                <span className="font-semibold text-stone-900">
                  {editSuccessModal.item.stock} {editSuccessModal.item.unit || 'kg'}
                </span>
              </div>
              {editSuccessModal.item.harvest_date && (
                <div className="flex items-center justify-between">
                  <span>Harvest Date:</span>
                  <span className="font-semibold text-stone-900">
                    {editSuccessModal.item.harvest_date}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs text-stone-600">
              Would you like to continue editing this produce item or finish editing?
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleFinishEditing}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 transition"
              >
                Done Editing
              </button>
              <button
                type="button"
                onClick={handleContinueEditing}
                className="py-2 px-3 text-xs font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 transition"
              >
                Continue Editing
              </button>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <StaffManagerModal
        isOpen={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
      />
    </div>
  )
}