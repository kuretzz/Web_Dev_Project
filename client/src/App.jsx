import { useEffect, useMemo, useState } from 'react'
import {
  clearStoredToken,
  createProduce,
  deleteProduce,
  fetchMe,
  fetchOrders,
  fetchProduce,
  getStoredToken,
  placeOrder,
  setStoredToken,
  updateOrderStatus,
  updateProduce,
  uploadProducePhoto,
} from './api/client'
import Navbar from './components/Navbar'
import AppModals from './components/AppModals'
import MarketTrendsTab from './components/MarketTrendsTab'
import LandingPage from './pages/LandingPage'
import MarketplacePage from './pages/MarketplacePage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import SummaryPage from './pages/SummaryPage'
import {
  CATEGORY_OPTIONS,
  PRODUCE_HIERARCHY,
  UNIT_OPTIONS,
  convertWeightValue,
  formatWeightDisplay,
  getHarvestPriorityInfo,
  normalizeUnit,
  resolveHierarchyDetails,
  toDateInputValue,
  toKgEquivalent,
} from './utils/producehelpers'

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Out for Delivery / Ready for Pickup',
  'Completed',
  'Cancelled',
]

const EMPTY_PRODUCE_FORM = {
  id: null,
  name: '',
  category: 'Vegetables',
  produce_type: '',
  variant: '',
  farm_or_coop: '',
  price: '',
  stock: '',
  min_order_qty: '1',
  unit: 'kg',
  harvest_date: '',
  description: '',
  image_url: '',
}

const STAFF_OR_ADMIN_ROLES = new Set(['staff', 'staff_admin', 'head_admin', 'admin'])
const LBS_PER_KG = 2.2046226218
const DELIVERY_FEE = 25

const convertUnitPrice = (basePrice, fromUnit, toUnit) => {
  const numericPrice = Number(basePrice || 0)
  const from = normalizeUnit(fromUnit)
  const to = normalizeUnit(toUnit)
  if (!Number.isFinite(numericPrice) || from === to) return numericPrice

  if (from === 'kg' && to === 'lbs') {
    return numericPrice / LBS_PER_KG
  }
  if (from === 'lbs' && to === 'kg') {
    return numericPrice * LBS_PER_KG
  }
  return numericPrice
}

export default function App() {
  const [activeTab, setActiveTab] = useState('landing')

  const [currentUser, setCurrentUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [staffModalOpen, setStaffModalOpen] = useState(false)

  const [items, setItems] = useState([])
  const [loadingProduce, setLoadingProduce] = useState(true)
  const [produceError, setProduceError] = useState('')

  const [search, setSearch] = useState('')
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [selectedProduceType, setSelectedProduceType] = useState('All')
  const [selectedVariant, setSelectedVariant] = useState('All')
  const [selectedFarm, setSelectedFarm] = useState('All')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [priorityQueueOnly, setPriorityQueueOnly] = useState(false)
  const [unitPreferences, setUnitPreferences] = useState({})

  const [produceForm, setProduceForm] = useState(EMPTY_PRODUCE_FORM)
  const [savingProduce, setSavingProduce] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadNotice, setUploadNotice] = useState('')
  const [produceFeedback, setProduceFeedback] = useState('')

  const [cart, setCart] = useState([])
  const [cartNotice, setCartNotice] = useState('')
  const [buyerName, setBuyerName] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [fulfillmentMethod, setFulfillmentMethod] = useState('delivery')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [orderMessage, setOrderMessage] = useState('')

  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('All')
  const [expandedReceiptId, setExpandedReceiptId] = useState(null)

  const [addToOrderModal, setAddToOrderModal] = useState({ isOpen: false, details: null })
  const [addSuccessModal, setAddSuccessModal] = useState({ isOpen: false, item: null })
  const [editSuccessModal, setEditSuccessModal] = useState({ isOpen: false, item: null })
  const [orderSuccessModal, setOrderSuccessModal] = useState({ isOpen: false, summary: null })

  const normalizedRole = String(currentUser?.role || '').trim().toLowerCase()
  const isHeadAdmin = normalizedRole === 'head_admin'
  const isStaffOrHead = Boolean(currentUser && STAFF_OR_ADMIN_ROLES.has(normalizedRole))

  const getDisplayUnit = (item) => {
    const key = String(item?.id ?? item?.name ?? '')
    if (key && unitPreferences[key]) {
      return normalizeUnit(unitPreferences[key])
    }
    return normalizeUnit(item?.unit)
  }

  const handleToggleItemUnit = (item, targetUnit) => {
    const normalizedTarget = normalizeUnit(targetUnit)
    const key = String(item?.id ?? item?.name ?? '')
    if (!key) return

    setUnitPreferences((prev) => ({
      ...prev,
      [key]: normalizedTarget,
    }))

    setCart((prev) =>
      prev.map((entry) => {
        if (entry.produce.id !== item.id) return entry
        const prevUnit = normalizeUnit(entry.selectedUnit || entry.produce.unit)
        if (prevUnit === normalizedTarget) return entry
        return {
          ...entry,
          selectedUnit: normalizedTarget,
          quantity: convertWeightValue(entry.quantity, prevUnit, normalizedTarget),
        }
      })
    )
  }

  // Dynamic unitPrice per selected/display unit so Marketplace & Checkout match
  const getItemUnitMetrics = (item, targetUnit) => {
    const baseUnit = normalizeUnit(item?.unit)
    const displayUnit = normalizeUnit(targetUnit || item?.unit)
    const baseMin = Number(item?.min_order_qty || 1)
    const baseStock = Number(item?.stock ?? 0)
    const fixedPrice = Number(item?.price || 0)
    const unitPrice = convertUnitPrice(fixedPrice, baseUnit, displayUnit)

    return {
      unit: displayUnit,
      minQty: convertWeightValue(baseMin, baseUnit, displayUnit),
      maxQty: convertWeightValue(baseStock, baseUnit, displayUnit),
      fixedPrice,
      unitPrice,
      displayPrice: unitPrice,
    }
  }

  const renderUnitToggle = (item) => {
    const activeUnit = getDisplayUnit(item)
    return (
      <div
        className="inline-flex items-center rounded-lg border border-[#d6c6ae] bg-[#f4ece0] p-0.5 text-[10px] font-semibold shrink-0"
        role="group"
        aria-label={`Weight unit for ${item.name}`}
      >
        {UNIT_OPTIONS.map((unitOpt) => {
          const isActive = activeUnit === unitOpt
          return (
            <button
              key={unitOpt}
              type="button"
              onClick={() => handleToggleItemUnit(item, unitOpt)}
              className={`px-2 py-0.5 rounded-md uppercase transition ${
                isActive
                  ? 'bg-[#8b3f23] text-[#fffaf2] shadow-2xs'
                  : 'text-[#5b4838] hover:text-[#2b2118]'
              }`}
            >
              {unitOpt}
            </button>
          )
        })}
      </div>
    )
  }

  async function loadCurrentUser() {
    const token = getStoredToken()
    if (!token) {
      setCurrentUser(null)
      setCheckingAuth(false)
      return
    }
    try {
      const data = await fetchMe()
      setCurrentUser(data.user || null)
      if (data.user?.full_name) {
        setBuyerName((prev) => prev || data.user.full_name)
      }
    } catch {
      clearStoredToken()
      setCurrentUser(null)
    } finally {
      setCheckingAuth(false)
    }
  }

  async function loadProduce() {
    setLoadingProduce(true)
    setProduceError('')
    try {
      const data = await fetchProduce()
      setItems(Array.isArray(data) ? data : [])
    } catch (err) {
      setProduceError(err.message || 'Failed to load produce')
    } finally {
      setLoadingProduce(false)
    }
  }

  async function loadOrders() {
    if (!getStoredToken()) {
      setOrders([])
      return
    }
    setLoadingOrders(true)
    setOrdersError('')
    try {
      const data = await fetchOrders()
      setOrders(Array.isArray(data) ? data : [])
    } catch (err) {
      setOrdersError(err.message || 'Failed to load orders')
    } finally {
      setLoadingOrders(false)
    }
  }

  useEffect(() => {
    loadCurrentUser()
    loadProduce()
  }, [])

  useEffect(() => {
    if (currentUser) {
      loadOrders()
    } else {
      setOrders([])
      setCart([])
      setOrderStatusFilter('All')
      setExpandedReceiptId(null)
      if (activeTab === 'checkout' || activeTab === 'orders') {
        setActiveTab('marketplace')
      }
    }
  }, [currentUser])

  useEffect(() => {
    if (!isStaffOrHead && activeTab === 'summary') {
      setActiveTab('marketplace')
    }
  }, [isStaffOrHead, activeTab])

  function handleAuthSuccess(user, token) {
    if (token) setStoredToken(token)
    setCurrentUser(user)
    if (user?.full_name) {
      setBuyerName(user.full_name)
    }
    setCartNotice('')
  }

  function handleLogout() {
    clearStoredToken()
    setCurrentUser(null)
    setCart([])
    setOrders([])
    setCartNotice('')
    setOrderMessage('')
    setProduceForm(EMPTY_PRODUCE_FORM)
    setUploadNotice('')
  }

  const categories = useMemo(() => {
    const fromDb = items.map((i) => i.category).filter(Boolean)
    return ['All', ...Array.from(new Set([...CATEGORY_OPTIONS, ...fromDb]))]
  }, [items])

  const availableProduceTypes = useMemo(() => {
    const set = new Set()
    const catHierarchy =
      selectedCategory !== 'All' ? PRODUCE_HIERARCHY[selectedCategory] || {} : null

    if (catHierarchy) {
      Object.keys(catHierarchy).forEach((t) => set.add(t))
    }

    items.forEach((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return
      const { produceType } = resolveHierarchyDetails(item)
      if (produceType) set.add(produceType)
    })

    return ['All', ...Array.from(set)]
  }, [items, selectedCategory])

  const availableVariants = useMemo(() => {
    const set = new Set()

    if (selectedCategory !== 'All' && selectedProduceType !== 'All') {
      const preset = PRODUCE_HIERARCHY[selectedCategory]?.[selectedProduceType] || []
      preset.forEach((v) => set.add(v))
    } else if (selectedCategory !== 'All') {
      const catMap = PRODUCE_HIERARCHY[selectedCategory] || {}
      Object.values(catMap)
        .flat()
        .forEach((v) => set.add(v))
    }

    items.forEach((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return
      const { produceType, variant } = resolveHierarchyDetails(item)
      if (selectedProduceType !== 'All' && produceType !== selectedProduceType) return
      if (variant) set.add(variant)
    })

    return ['All', ...Array.from(set)]
  }, [items, selectedCategory, selectedProduceType])

  const availableFarms = useMemo(() => {
    const set = new Set()
    items.forEach((item) => {
      const farm = String(item.farm_or_coop || '').trim()
      if (farm) set.add(farm)
    })
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))]
  }, [items])

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (selectedCategory !== 'All') count += 1
    if (selectedProduceType !== 'All') count += 1
    if (selectedVariant !== 'All') count += 1
    if (selectedFarm !== 'All') count += 1
    if (inStockOnly) count += 1
    return count
  }, [
    selectedCategory,
    selectedProduceType,
    selectedVariant,
    selectedFarm,
    inStockOnly,
  ])

  const formTypeOptions = useMemo(() => {
    const set = new Set()
    const catMap = PRODUCE_HIERARCHY[produceForm.category] || {}
    Object.keys(catMap).forEach((t) => set.add(t))
    items.forEach((item) => {
      if (item.category === produceForm.category) {
        const { produceType } = resolveHierarchyDetails(item)
        if (produceType) set.add(produceType)
      }
    })
    return Array.from(set)
  }, [items, produceForm.category])

  const formVariantOptions = useMemo(() => {
    const set = new Set()
    const catMap = PRODUCE_HIERARCHY[produceForm.category] || {}
    if (produceForm.produce_type && catMap[produceForm.produce_type]) {
      catMap[produceForm.produce_type].forEach((v) => set.add(v))
    } else {
      Object.values(catMap)
        .flat()
        .forEach((v) => set.add(v))
    }
    items.forEach((item) => {
      if (item.category === produceForm.category) {
        const { produceType, variant } = resolveHierarchyDetails(item)
        if (!produceForm.produce_type || produceType === produceForm.produce_type) {
          if (variant) set.add(variant)
        }
      }
    })
    return Array.from(set)
  }, [items, produceForm.category, produceForm.produce_type])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const numericStock = Number(item.stock ?? 0)
      const { produceType, variant } = resolveHierarchyDetails(item)
      const harvestInfo = getHarvestPriorityInfo(item.harvest_date, numericStock)

      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory
      const matchesType =
        selectedProduceType === 'All' || produceType === selectedProduceType
      const matchesVariant = selectedVariant === 'All' || variant === selectedVariant
      const matchesFarm =
        selectedFarm === 'All' ||
        String(item.farm_or_coop || '').trim() === selectedFarm
      const matchesInStock = !inStockOnly || numericStock > 0
      const matchesLowStock = !lowStockOnly || numericStock <= 10
      const matchesPriority = !priorityQueueOnly || Boolean(harvestInfo?.isPriority)

      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        produceType?.toLowerCase().includes(q) ||
        variant?.toLowerCase().includes(q) ||
        item.farm_or_coop?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q)

      return (
        matchesCategory &&
        matchesType &&
        matchesVariant &&
        matchesFarm &&
        matchesInStock &&
        matchesLowStock &&
        matchesPriority &&
        matchesSearch
      )
    })
  }, [
    items,
    selectedCategory,
    selectedProduceType,
    selectedVariant,
    selectedFarm,
    inStockOnly,
    lowStockOnly,
    priorityQueueOnly,
    search,
  ])

  const inventoryStats = useMemo(() => {
    const totalItems = items.length
    const lowOrOutCount = items.filter((i) => Number(i.stock ?? 0) <= 10).length
    const priorityQueueCount = items.filter(
      (i) => getHarvestPriorityInfo(i.harvest_date, Number(i.stock ?? 0))?.isPriority
    ).length
    const totalValue = items.reduce(
      (sum, i) => sum + Number(i.price || 0) * Number(i.stock || 0),
      0
    )
    const normalizedStockKg = items.reduce(
      (sum, i) => sum + toKgEquivalent(i.stock || 0, i.unit),
      0
    )
    return {
      totalItems,
      lowOrOutCount,
      priorityQueueCount,
      totalValue,
      normalizedStockKg,
    }
  }, [items])

  const featuredItems = useMemo(() => items.slice(0, 3), [items])

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'All') return orders
    return orders.filter((o) => o.status === orderStatusFilter)
  }, [orders, orderStatusFilter])

  const summaryMetrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled')
    const activeRevenue = activeOrders.reduce(
      (sum, o) => sum + Number(o.total_amount || 0),
      0
    )
    const pendingCount = orders.filter((o) => o.status === 'Pending').length
    const completedCount = orders.filter((o) => o.status === 'Completed').length
    const cancelledCount = orders.filter((o) => o.status === 'Cancelled').length
    const inventoryValue = items.reduce(
      (sum, i) => sum + Number(i.price || 0) * Number(i.stock || 0),
      0
    )
    const lowStockCount = items.filter((i) => Number(i.stock ?? 0) <= 10).length

    return {
      activeRevenue,
      totalOrders: orders.length,
      pendingCount,
      completedCount,
      cancelledCount,
      inventoryValue,
      lowStockCount,
      totalListings: items.length,
    }
  }, [orders, items])

  const categorySalesChartData = useMemo(() => {
    const produceMap = new Map()
    items.forEach((p) => produceMap.set(p.id, p))

    const totals = new Map()
    orders
      .filter((o) => o.status !== 'Cancelled')
      .forEach((order) => {
        const list = Array.isArray(order.items) ? order.items : []
        list.forEach((entry) => {
          const linkedProduce = produceMap.get(entry.produce_id)
          const category =
            entry.category ||
            linkedProduce?.category ||
            (entry.produce_name ? 'Produce' : 'Other')
          const qty = Number(entry.quantity || 0)
          const unitPrice = Number(entry.unit_price || 0)
          const lineSub = Number(entry.line_total ?? qty * unitPrice)
          totals.set(category, (totals.get(category) || 0) + lineSub)
        })
      })

    return Array.from(totals.entries())
      .map(([category, revenue]) => ({
        category,
        revenue: Math.round(revenue * 100) / 100,
      }))
      .sort((a, b) => b.revenue - a.revenue)
  }, [orders, items])

  const topMovingProduce = useMemo(() => {
    const movementMap = new Map()
    orders
      .filter((o) => o.status !== 'Cancelled')
      .forEach((order) => {
        const list = Array.isArray(order.items) ? order.items : []
        list.forEach((entry) => {
          const key = entry.produce_name || `Produce #${entry.produce_id}`
          const qty = Number(entry.quantity || 0)
          const unitPrice = Number(entry.unit_price || 0)
          const lineSub = Number(entry.line_total ?? qty * unitPrice)
          const qtyKg = toKgEquivalent(qty, entry.unit)

          const prev = movementMap.get(key) || { name: key, qtyKg: 0, revenue: 0 }
          movementMap.set(key, {
            name: key,
            qtyKg: prev.qtyKg + qtyKg,
            revenue: prev.revenue + lineSub,
          })
        })
      })

    return Array.from(movementMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
  }, [orders])

  const farmSupplySummary = useMemo(() => {
    const farmMap = new Map()
    items.forEach((item) => {
      const farmName = String(item.farm_or_coop || 'Unassigned Farm').trim()
      const stockKg = toKgEquivalent(item.stock || 0, item.unit)
      const stockValue = Number(item.price || 0) * Number(item.stock || 0)

      const prev = farmMap.get(farmName) || {
        farmName,
        listingCount: 0,
        stockKg: 0,
        stockValue: 0,
      }
      farmMap.set(farmName, {
        farmName,
        listingCount: prev.listingCount + 1,
        stockKg: prev.stockKg + stockKg,
        stockValue: prev.stockValue + stockValue,
      })
    })

    return Array.from(farmMap.values()).sort((a, b) => b.stockValue - a.stockValue)
  }, [items])

  function handleProduceChange(e) {
    const { name, value } = e.target

    if (name === 'unit') {
      const prevUnit = normalizeUnit(produceForm.unit)
      const nextUnit = normalizeUnit(value)
      if (prevUnit === nextUnit) return

      setProduceForm((prev) => ({
        ...prev,
        unit: nextUnit,
        stock:
          prev.stock === '' || !Number.isFinite(Number(prev.stock))
            ? prev.stock
            : String(convertWeightValue(Number(prev.stock), prevUnit, nextUnit)),
        min_order_qty:
          prev.min_order_qty === '' || !Number.isFinite(Number(prev.min_order_qty))
            ? prev.min_order_qty
            : String(convertWeightValue(Number(prev.min_order_qty), prevUnit, nextUnit)),
      }))
      return
    }

    if (name === 'category') {
      setProduceForm((prev) => ({
        ...prev,
        category: value,
        produce_type: '',
        variant: '',
      }))
      return
    }

    if (name === 'produce_type') {
      setProduceForm((prev) => ({
        ...prev,
        produce_type: value,
        variant: '',
      }))
      return
    }

    setProduceForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingPhoto(true)
    setUploadNotice('')
    setProduceFeedback('')

    try {
      const data = await uploadProducePhoto(file)
      const uploadedUrl = data?.image_url || data?.url || ''
      if (!uploadedUrl) {
        throw new Error('Server did not return an image URL')
      }
      setProduceForm((prev) => ({ ...prev, image_url: uploadedUrl }))
      setUploadNotice('Photo uploaded successfully.')
    } catch (err) {
      setProduceFeedback(`Photo upload error: ${err.message}`)
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  async function handleProduceSubmit(e) {
    e.preventDefault()
    if (!isStaffOrHead) return

    setSavingProduce(true)
    setProduceFeedback('')
    const isEditing = Boolean(produceForm.id)
    const editingId = produceForm.id

    const payload = {
      name: produceForm.name.trim(),
      category: produceForm.category,
      produce_type: produceForm.produce_type.trim() || null,
      variant: produceForm.variant.trim() || null,
      farm_or_coop: produceForm.farm_or_coop.trim(),
      price: Number(produceForm.price),
      stock: Number(produceForm.stock),
      min_order_qty: Number(produceForm.min_order_qty || 1),
      unit: normalizeUnit(produceForm.unit),
      harvest_date: produceForm.harvest_date || null,
      description: produceForm.description.trim() || null,
      image_url: produceForm.image_url.trim() || null,
    }

    try {
      let savedRecord = null
      if (isEditing) {
        savedRecord = await updateProduce(editingId, payload)
        setProduceFeedback('Produce updated.')
        setEditSuccessModal({
          isOpen: true,
          item: {
            id: savedRecord?.id ?? editingId,
            name: savedRecord?.name ?? payload.name,
            price: savedRecord?.price ?? payload.price,
            stock: savedRecord?.stock ?? payload.stock,
            unit: savedRecord?.unit ?? payload.unit,
            harvest_date: toDateInputValue(savedRecord?.harvest_date ?? payload.harvest_date),
          },
        })
        setProduceForm(EMPTY_PRODUCE_FORM)
        setUploadNotice('')
      } else {
        savedRecord = await createProduce(payload)
        setProduceFeedback('Produce added.')
        setAddSuccessModal({
          isOpen: true,
          item: {
            id: savedRecord?.id ?? null,
            name: savedRecord?.name ?? payload.name,
            farm_or_coop: savedRecord?.farm_or_coop ?? payload.farm_or_coop,
            price: savedRecord?.price ?? payload.price,
            stock: savedRecord?.stock ?? payload.stock,
            unit: savedRecord?.unit ?? payload.unit,
          },
        })
        setProduceForm(EMPTY_PRODUCE_FORM)
        setUploadNotice('')
      }
      await loadProduce()
    } catch (err) {
      setProduceFeedback(`Error: ${err.message}`)
    } finally {
      setSavingProduce(false)
    }
  }

  function handleEditProduce(item) {
    const { produceType, variant } = resolveHierarchyDetails(item)
    const itemUnit = normalizeUnit(item.unit)
    setActiveTab('marketplace')
    setUploadNotice('')
    setProduceForm({
      id: item.id,
      name: item.name || '',
      category: item.category || 'Vegetables',
      produce_type: produceType || '',
      variant: variant || '',
      farm_or_coop: item.farm_or_coop || '',
      price: String(item.price ?? ''),
      stock: String(item.stock ?? ''),
      min_order_qty: String(item.min_order_qty ?? '1'),
      unit: itemUnit,
      harvest_date: toDateInputValue(item.harvest_date),
      description: item.description || '',
      image_url: item.image_url || '',
    })
    setProduceFeedback('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleContinueEditingFromModal() {
    const targetId = editSuccessModal.item?.id
    setEditSuccessModal({ isOpen: false, item: null })
    if (!targetId) return

    let latestData = items
    try {
      const fresh = await fetchProduce()
      if (Array.isArray(fresh)) {
        latestData = fresh
        setItems(fresh)
      }
    } catch {
      // Fallback to current items list if refresh fails
    }

    const foundItem = latestData.find((entry) => entry.id === targetId)
    if (foundItem) {
      handleEditProduce(foundItem)
    }
  }

  async function handleDeleteProduce(item) {
    if (!isStaffOrHead) return
    const confirmed = window.confirm(`Delete "${item.name}"?`)
    if (!confirmed) return

    setProduceFeedback('')
    try {
      await deleteProduce(item.id)
      setCart((prev) => prev.filter((c) => c.produce.id !== item.id))
      if (produceForm.id === item.id) {
        setProduceForm(EMPTY_PRODUCE_FORM)
        setUploadNotice('')
      }
      setProduceFeedback('Produce deleted.')
      await loadProduce()
    } catch (err) {
      setProduceFeedback(`Error: ${err.message}`)
    }
  }

  function handleAddToCart(item, options = {}) {
    const { openModal = true } = options
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    const activeUnit = getDisplayUnit(item)
    const { minQty, maxQty, unitPrice } = getItemUnitMetrics(item, activeUnit)

    if (maxQty <= 0) {
      setCartNotice(`${item.name} is currently out of stock.`)
      return
    }

    let cappedByStock = false
    let addedQty = minQty

    setCart((prev) => {
      const existing = prev.find((c) => c.produce.id === item.id)
      if (existing) {
        const existingUnit = normalizeUnit(existing.selectedUnit || existing.produce.unit)
        const existingInActiveUnit = convertWeightValue(
          existing.quantity,
          existingUnit,
          activeUnit
        )
        const desiredQty = existingInActiveUnit + minQty
        const nextQty = Math.min(maxQty, desiredQty)
        if (desiredQty > maxQty) cappedByStock = true
        addedQty = nextQty
        return prev.map((c) =>
          c.produce.id === item.id
            ? { ...c, produce: item, selectedUnit: activeUnit, quantity: nextQty }
            : c
        )
      }
      const initialQty = Math.min(maxQty, minQty)
      if (minQty > maxQty) cappedByStock = true
      addedQty = initialQty
      return [...prev, { produce: item, selectedUnit: activeUnit, quantity: initialQty }]
    })

    const lineTotal = unitPrice * Number(addedQty)
    setCartNotice(
      cappedByStock
        ? `Added ${item.name} (${formatWeightDisplay(addedQty)} ${activeUnit} — capped at available stock).`
        : `Added ${item.name} (${formatWeightDisplay(addedQty)} ${activeUnit}) to your order list.`
    )

    if (openModal) {
      setAddToOrderModal({
        isOpen: true,
        details: {
          name: item.name,
          farmName: item.farm_or_coop || 'Partner Farm',
          quantity: formatWeightDisplay(addedQty),
          unit: activeUnit,
          lineTotal,
          cappedByStock,
        },
      })
    }
  }

  function updateCartQty(produceId, nextQty, unitOverride) {
    setCart((prev) =>
      prev.map((entry) => {
        if (entry.produce.id !== produceId) return entry
        const activeUnit = normalizeUnit(
          unitOverride || entry.selectedUnit || entry.produce.unit
        )
        const { minQty, maxQty } = getItemUnitMetrics(entry.produce, activeUnit)
        const parsed = Number(nextQty)
        if (!Number.isFinite(parsed)) {
          return { ...entry, selectedUnit: activeUnit, quantity: minQty }
        }
        const clamped = Math.max(minQty, Math.min(maxQty, parsed))
        return { ...entry, selectedUnit: activeUnit, quantity: clamped }
      })
    )
  }

  function removeFromCart(produceId) {
    setCart((prev) => prev.filter((c) => c.produce.id !== produceId))
  }

  const cartGroupedByFarm = useMemo(() => {
    const map = new Map()
    cart.forEach((entry) => {
      const farmName = entry.produce.farm_or_coop || 'Partner Farm'
      const activeUnit = normalizeUnit(entry.selectedUnit || entry.produce.unit)
      const { unitPrice } = getItemUnitMetrics(entry.produce, activeUnit)
      const lineTotal = unitPrice * Number(entry.quantity)
      const existingGroup = map.get(farmName) || {
        farmName,
        entries: [],
        subtotal: 0,
      }
      existingGroup.entries.push({ ...entry, selectedUnit: activeUnit, unitPrice })
      existingGroup.subtotal += lineTotal
      map.set(farmName, existingGroup)
    })
    return Array.from(map.values())
  }, [cart])

  const cartTotal = useMemo(
    () => cartGroupedByFarm.reduce((sum, group) => sum + group.subtotal, 0),
    [cartGroupedByFarm]
  )

  const appliedDeliveryFee = useMemo(() => {
    if (cart.length === 0) return 0
    return fulfillmentMethod === 'delivery' ? DELIVERY_FEE : 0
  }, [cart.length, fulfillmentMethod])

  const grandTotal = useMemo(
    () => cartTotal + appliedDeliveryFee,
    [cartTotal, appliedDeliveryFee]
  )

  async function handleCheckout(e) {
    e.preventDefault()
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }
    if (cart.length === 0) return

    setSubmittingOrder(true)
    setOrderMessage('')

    const itemCount = cart.length
    const farmCount = cartGroupedByFarm.length
    const unitTotals = {}
    cart.forEach((entry) => {
      const u = normalizeUnit(entry.selectedUnit || entry.produce.unit)
      unitTotals[u] = (unitTotals[u] || 0) + Number(entry.quantity || 0)
    })
    const unitBreakdown =
      Object.entries(unitTotals)
        .map(([u, q]) => `${formatWeightDisplay(q)} ${u}`)
        .join(' + ') || '0 kg'

    const snapshotSubtotal = cartTotal
    const snapshotDeliveryFee = appliedDeliveryFee
    const snapshotTotal = grandTotal
    const snapshotFulfillment = fulfillmentMethod

    try {
      const createdOrder = await placeOrder({
        buyer_name: buyerName.trim(),
        buyer_phone: buyerPhone.trim(),
        fulfillment_method: fulfillmentMethod,
        delivery_address:
          fulfillmentMethod === 'delivery' ? deliveryAddress.trim() : 'Cooperative Hub Pickup',
        delivery_fee: snapshotDeliveryFee,
        notes: orderNotes.trim() || null,
        items: cart.map((c) => {
          const activeUnit = normalizeUnit(c.selectedUnit || c.produce.unit)
          const { unitPrice } = getItemUnitMetrics(c.produce, activeUnit)
          return {
            produce_id: c.produce.id,
            quantity: Number(c.quantity),
            unit: activeUnit,
            unit_price: Number(unitPrice.toFixed(4)),
          }
        }),
      })

      setCart([])
      setCartNotice('')
      setOrderNotes('')
      setOrderMessage('Order placed successfully!')
      setOrderSuccessModal({
        isOpen: true,
        summary: {
          orderId: createdOrder?.id ?? null,
          itemCount,
          farmCount,
          unitBreakdown,
          fulfillmentMethod: snapshotFulfillment,
          subtotalAmount: snapshotSubtotal,
          deliveryFee: snapshotDeliveryFee,
          totalAmount: createdOrder?.total_amount ?? snapshotTotal,
        },
      })
      await Promise.all([loadProduce(), loadOrders()])
    } catch (err) {
      setOrderMessage(`Error: ${err.message}`)
    } finally {
      setSubmittingOrder(false)
    }
  }

  async function handleOrderStatusChange(orderId, status) {
    try {
      await updateOrderStatus(orderId, status)
      await loadOrders()
    } catch (err) {
      alert(`Failed to update status: ${err.message}`)
    }
  }

  async function handleCancelOrder(orderId) {
    const confirmed = window.confirm('Cancel this pending order and restore produce stock?')
    if (!confirmed) return

    try {
      await updateOrderStatus(orderId, 'Cancelled')
      await Promise.all([loadOrders(), loadProduce()])
    } catch (err) {
      alert(`Failed to cancel order: ${err.message}`)
    }
  }

  function handleExportSummaryCsv() {
    const rows = [
      ['Metric', 'Value'],
      ['Active / Fulfilled Revenue (PHP)', summaryMetrics.activeRevenue.toFixed(2)],
      ['Total Orders', summaryMetrics.totalOrders],
      ['Pending Orders', summaryMetrics.pendingCount],
      ['Completed Orders', summaryMetrics.completedCount],
      ['Cancelled Orders', summaryMetrics.cancelledCount],
      ['Catalog Stock Value (PHP)', summaryMetrics.inventoryValue.toFixed(2)],
      ['Low / Out of Stock Items (<=10)', summaryMetrics.lowStockCount],
      ['Partner Farms / Co-ops', farmSupplySummary.length],
      [],
      ['Farm / Co-op', 'Listings', 'Total Stock (kg eq.)', 'Stock Value (PHP)'],
      ...farmSupplySummary.map((f) => [
        f.farmName,
        f.listingCount,
        f.stockKg.toFixed(2),
        f.stockValue.toFixed(2),
      ]),
      [],
      ['Top Moving Produce', 'Qty Moved (kg eq.)', 'Revenue (PHP)'],
      ...topMovingProduce.map((p) => [p.name, p.qtyKg.toFixed(2), p.revenue.toFixed(2)]),
    ]

    const csvContent = rows
      .map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? '')
            return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
          })
          .join(',')
      )
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `agrikonek-summary-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  function handlePrintReport() {
    window.print()
  }

  return (
    <div className="min-h-screen bg-[#f4efe6] text-[#2b2118]">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          currentUser={currentUser}
          checkingAuth={checkingAuth}
          isHeadAdmin={isHeadAdmin}
          isStaffOrHead={isStaffOrHead}
          cartCount={cart.length}
          cartTotal={grandTotal}
          ordersCount={orders.length}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenStaffManager={() => setStaffModalOpen(true)}
          onLogout={handleLogout}
          onOpenCheckout={() => {
            if (!currentUser) {
              setAuthModalOpen(true)
              return
            }
            setActiveTab('checkout')
          }}
          onOpenOrders={() => {
            if (!currentUser) {
              setAuthModalOpen(true)
              return
            }
            setActiveTab('orders')
            loadOrders()
          }}
          onOpenSummary={() => {
            if (!isStaffOrHead) return
            setActiveTab('summary')
            loadOrders()
          }}
        />

        {activeTab === 'landing' && (
          <LandingPage
            items={items}
            currentUser={currentUser}
            checkingAuth={checkingAuth}
            featuredItems={featuredItems}
            setActiveTab={setActiveTab}
            onOpenAuth={() => setAuthModalOpen(true)}
            getDisplayUnit={getDisplayUnit}
            getItemUnitMetrics={getItemUnitMetrics}
            renderUnitToggle={renderUnitToggle}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeTab === 'marketplace' && (
          <MarketplacePage
            currentUser={currentUser}
            checkingAuth={checkingAuth}
            isStaffOrHead={isStaffOrHead}
            inventoryStats={inventoryStats}
            onOpenAuth={() => setAuthModalOpen(true)}
            produceForm={produceForm}
            setProduceForm={setProduceForm}
            emptyProduceForm={EMPTY_PRODUCE_FORM}
            categories={categories}
            formTypeOptions={formTypeOptions}
            formVariantOptions={formVariantOptions}
            handleProduceChange={handleProduceChange}
            handleProduceSubmit={handleProduceSubmit}
            savingProduce={savingProduce}
            uploadingPhoto={uploadingPhoto}
            uploadNotice={uploadNotice}
            setUploadNotice={setUploadNotice}
            produceFeedback={produceFeedback}
            setProduceFeedback={setProduceFeedback}
            handlePhotoUpload={handlePhotoUpload}
            search={search}
            setSearch={setSearch}
            filterPanelOpen={filterPanelOpen}
            setFilterPanelOpen={setFilterPanelOpen}
            activeFilterCount={activeFilterCount}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            selectedProduceType={selectedProduceType}
            setSelectedProduceType={setSelectedProduceType}
            selectedVariant={selectedVariant}
            setSelectedVariant={setSelectedVariant}
            selectedFarm={selectedFarm}
            setSelectedFarm={setSelectedFarm}
            inStockOnly={inStockOnly}
            setInStockOnly={setInStockOnly}
            availableProduceTypes={availableProduceTypes}
            availableVariants={availableVariants}
            availableFarms={availableFarms}
            lowStockOnly={lowStockOnly}
            setLowStockOnly={setLowStockOnly}
            priorityQueueOnly={priorityQueueOnly}
            setPriorityQueueOnly={setPriorityQueueOnly}
            cart={cart}
            cartNotice={cartNotice}
            setCartNotice={setCartNotice}
            onGoToCheckout={() => setActiveTab('checkout')}
            loadingProduce={loadingProduce}
            produceError={produceError}
            filteredItems={filteredItems}
            getDisplayUnit={getDisplayUnit}
            getItemUnitMetrics={getItemUnitMetrics}
            renderUnitToggle={renderUnitToggle}
            handleEditProduce={handleEditProduce}
            handleDeleteProduce={handleDeleteProduce}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeTab === 'checkout' && (
          <CheckoutPage
            currentUser={currentUser}
            cart={cart}
            setCart={setCart}
            cartGroupedByFarm={cartGroupedByFarm}
            cartTotal={cartTotal}
            deliveryFee={appliedDeliveryFee}
            grandTotal={grandTotal}
            setActiveTab={setActiveTab}
            updateCartQty={updateCartQty}
            removeFromCart={removeFromCart}
            fulfillmentMethod={fulfillmentMethod}
            setFulfillmentMethod={setFulfillmentMethod}
            buyerName={buyerName}
            setBuyerName={setBuyerName}
            buyerPhone={buyerPhone}
            setBuyerPhone={setBuyerPhone}
            deliveryAddress={deliveryAddress}
            setDeliveryAddress={setDeliveryAddress}
            orderNotes={orderNotes}
            setOrderNotes={setOrderNotes}
            handleCheckout={handleCheckout}
            submittingOrder={submittingOrder}
            orderMessage={orderMessage}
          />
        )}

        {activeTab === 'trends' && <MarketTrendsTab user={currentUser} items={items} />}

        {activeTab === 'orders' && (
          <OrdersPage
            currentUser={currentUser}
            isStaffOrHead={isStaffOrHead}
            produceItems={items}
            orders={orders}
            filteredOrders={filteredOrders}
            orderStatusFilter={orderStatusFilter}
            setOrderStatusFilter={setOrderStatusFilter}
            orderStatuses={ORDER_STATUSES}
            loadingOrders={loadingOrders}
            ordersError={ordersError}
            expandedReceiptId={expandedReceiptId}
            setExpandedReceiptId={setExpandedReceiptId}
            handleOrderStatusChange={handleOrderStatusChange}
            handleCancelOrder={handleCancelOrder}
            onRefreshOrders={loadOrders}
          />
        )}

        {activeTab === 'summary' && isStaffOrHead && (
          <SummaryPage
            isStaffOrHead={isStaffOrHead}
            summaryMetrics={summaryMetrics}
            categorySalesChartData={categorySalesChartData}
            topMovingProduce={topMovingProduce}
            farmSupplySummary={farmSupplySummary}
            onExportCsv={handleExportSummaryCsv}
            onPrintReport={handlePrintReport}
          />
        )}
      </div>

      <AppModals
        addToOrderModal={addToOrderModal}
        onCloseAddToOrder={() => setAddToOrderModal({ isOpen: false, details: null })}
        onGoToCheckoutFromAdd={() => {
          setAddToOrderModal({ isOpen: false, details: null })
          setActiveTab('checkout')
        }}
        addSuccessModal={addSuccessModal}
        onCloseAddSuccess={() => setAddSuccessModal({ isOpen: false, item: null })}
        editSuccessModal={editSuccessModal}
        onFinishEditing={() => setEditSuccessModal({ isOpen: false, item: null })}
        onContinueEditing={handleContinueEditingFromModal}
        orderSuccessModal={orderSuccessModal}
        onContinueShopping={() => {
          setOrderSuccessModal({ isOpen: false, summary: null })
          setActiveTab('marketplace')
        }}
        onViewMyOrders={() => {
          setOrderSuccessModal({ isOpen: false, summary: null })
          setActiveTab('orders')
          loadOrders()
        }}
        authModalOpen={authModalOpen}
        onCloseAuth={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        staffModalOpen={staffModalOpen}
        onCloseStaffManager={() => setStaffModalOpen(false)}
      />
    </div>
  )
}