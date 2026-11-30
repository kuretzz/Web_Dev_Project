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

const CATEGORY_OPTIONS = ['Rice', 'Vegetables', 'Fruits', 'Root Crops', 'Other']

const UNIT_OPTIONS = ['kg', 'lbs']

const KG_TO_LBS = 2.205
const LBS_TO_KG = 1 / KG_TO_LBS

// 3-tier hierarchy: Category -> Produce Type -> Specific Variants
const PRODUCE_HIERARCHY = {
  Rice: {
    'Regular / White Rice': ['Sinandomeng', 'Dinorado', 'Regular Milled'],
    'Specialty / Heirloom Rice': ['Brown Rice', 'Red Rice', 'Black Rice'],
  },
  Vegetables: {
    Talong: ['Violet Talong', 'Araw-Araw Talong', 'Native / Bilog'],
    Ampalaya: ['Native Ampalaya', 'Hybrid Ampalaya'],
    Sitaw: ['Green Sitaw', 'Violet-Tipped Sitaw'],
    'Leafy Greens': ['Pechay Tagalog', 'Kangkong', 'Mustasa', 'Malunggay'],
    'Fruit Vegetables': ['Kamatis', 'Siling Haba', 'Siling Labuyo', 'Okra'],
  },
  Fruits: {
    Saging: ['Lakatan', 'Latundan', 'Saba'],
    Citrus: ['Calamansi', 'Dalanghita', 'Dalandan'],
    Tropical: ['Papaya', 'Pinya', 'Mangga'],
  },
  'Root Crops': {
    Camote: ['Dilaw (Yellow)', 'Violet / Purple', 'Puting Camote'],
    'Gabi & Ube': ['Native Gabi', 'Ube'],
    Kamoteng: ['Kamoteng Kahoy (Cassava)'],
  },
  Other: {
    'Farm Staples': ['Standard', 'Organic', 'Wholesale Batch'],
  },
}

const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-100/90 text-amber-950 border-amber-300',
  Confirmed: 'bg-sky-100/80 text-sky-950 border-sky-300',
  Preparing: 'bg-orange-100/85 text-orange-950 border-orange-300',
  'Out for Delivery / Ready for Pickup': 'bg-yellow-100/85 text-yellow-950 border-yellow-300',
  Completed: 'bg-emerald-100/85 text-emerald-950 border-emerald-300',
  Cancelled: 'bg-rose-100/85 text-rose-900 border-rose-300',
}

const CATEGORY_ACCENT_STYLES = {
  Rice: 'bg-amber-100/90 text-amber-950 border-amber-300/90',
  Vegetables: 'bg-emerald-100/85 text-emerald-950 border-emerald-300/90',
  Fruits: 'bg-orange-100/85 text-orange-950 border-orange-300/90',
  'Root Crops': 'bg-stone-200/80 text-stone-900 border-stone-300',
  Other: 'bg-yellow-100/80 text-yellow-950 border-yellow-300/80',
}

const emptyProduceForm = {
  id: null,
  name: '',
  category: 'Vegetables',
  produce_type: 'Talong',
  variant: '',
  farm_or_coop: '',
  description: '',
  price: '',
  unit: 'kg',
  min_order_qty: '1',
  stock: '',
  harvest_date: '',
  image_url: '',
}

const emptyCheckoutForm = {
  buyer_name: '',
  buyer_type: 'consumer',
  fulfillment_method: 'delivery',
  hub_or_address: '',
}

function normalizeUnit(unit) {
  return String(unit || 'kg').trim().toLowerCase() === 'lbs' ? 'lbs' : 'kg'
}

function roundWeight(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100) / 100
}

function formatWeightDisplay(val) {
  const rounded = roundWeight(val)
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(2).replace(/\.?0+$/, '')
}

// Converts weight values only (e.g., 200 kg -> 441 lbs via * 2.205, 441 lbs -> 200 kg via / 2.205)
function convertWeightValue(value, fromUnit, toUnit) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const from = normalizeUnit(fromUnit)
  const to = normalizeUnit(toUnit)
  if (from === to) return roundWeight(num)
  if (from === 'kg' && to === 'lbs') return roundWeight(num * KG_TO_LBS)
  if (from === 'lbs' && to === 'kg') return roundWeight(num / KG_TO_LBS)
  return roundWeight(num)
}

function toKgEquivalent(qty, unit) {
  const num = Number(qty || 0)
  return normalizeUnit(unit) === 'lbs' ? num * LBS_TO_KG : num
}

function ProduceArtwork({ item, compact = false }) {
  const src = String(item?.image_url || '').trim()
  const cat = String(item?.category || 'Produce')

  if (src) {
    return (
      <div
        className={`w-full ${
          compact ? 'h-32' : 'h-40'
        } rounded-xl overflow-hidden bg-[#efe8dc] border border-[#dfd3c0] mb-3`}
      >
        <img
          src={src}
          alt={item?.name || 'Produce item'}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    )
  }

  return (
    <div
      className={`w-full ${
        compact ? 'h-32' : 'h-40'
      } rounded-xl bg-gradient-to-br from-[#f5ede0] via-[#faf6ef] to-[#e9dfd0] border border-dashed border-[#cbbba2] flex flex-col items-center justify-center gap-1.5 text-center px-3 mb-3`}
    >
      <svg
        className="w-7 h-7 text-[#9a4a2a]/80"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <circle cx="9" cy="9" r="1.5" />
        <path d="M21 15l-4.5-4.5L6 21" />
      </svg>
      <span className="text-[11px] font-semibold text-[#574435]">{cat} Photo Placeholder</span>
      {!compact && (
        <span className="text-[10px] text-[#7c6857] line-clamp-1">
          {item?.name || 'Farm Produce'}
        </span>
      )}
    </div>
  )
}

function resolveHierarchyDetails(item) {
  const cat = String(item?.category || '').trim()
  const rawType = String(item?.produce_type || '').trim()
  const rawVariant = String(item?.variant || '').trim()
  const nameLower = String(item?.name || '').toLowerCase()
  const combinedLower = `${nameLower} ${rawType.toLowerCase()} ${rawVariant.toLowerCase()}`

  let resolvedType = rawType
  let resolvedVariant = rawVariant

  const catMap = PRODUCE_HIERARCHY[cat] || {}

  if (!resolvedType) {
    for (const [typeName, variantList] of Object.entries(catMap)) {
      const cleanType = typeName.replace(/\s*\(.*?\)\s*/g, '').toLowerCase()
      if (cleanType && nameLower.includes(cleanType)) {
        resolvedType = typeName
        break
      }
      for (const v of variantList) {
        const cleanV = v.replace(/\s*\(.*?\)\s*/g, '').toLowerCase()
        if (cleanV && nameLower.includes(cleanV)) {
          resolvedType = typeName
          if (!resolvedVariant) resolvedVariant = v
          break
        }
      }
      if (resolvedType) break
    }
  }

  if (!resolvedVariant) {
    const targetVariants =
      resolvedType && catMap[resolvedType]
        ? catMap[resolvedType]
        : Object.values(catMap).flat()

    for (const v of targetVariants) {
      const cleanV = v.replace(/\s*\(.*?\)\s*/g, '').toLowerCase()
      if (cleanV && combinedLower.includes(cleanV)) {
        resolvedVariant = v
        break
      }
    }
  }

  if (!resolvedVariant) {
    for (const groupMap of Object.values(PRODUCE_HIERARCHY)) {
      for (const [typeName, variantList] of Object.entries(groupMap)) {
        for (const v of variantList) {
          const cleanV = v.replace(/\s*\(.*?\)\s*/g, '').toLowerCase()
          if (cleanV && combinedLower.includes(cleanV)) {
            if (!resolvedType) resolvedType = typeName
            resolvedVariant = v
            break
          }
        }
        if (resolvedVariant) break
      }
      if (resolvedVariant) break
    }
  }

  return {
    produceType: resolvedType,
    variant: resolvedVariant,
  }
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
      badgeClass: 'bg-sky-100/80 text-sky-950 border-sky-300',
      isPriority: false,
      formattedDate,
    }
  }

  if (diffDays <= 1) {
    return {
      label: diffDays === 0 ? 'Harvested Today' : `${diffDays}d since harvest`,
      badgeClass: 'bg-emerald-100/85 text-emerald-950 border-emerald-300',
      isPriority: false,
      formattedDate,
    }
  }

  if (diffDays <= 3) {
    return {
      label: `${diffDays}d since harvest`,
      badgeClass: 'bg-amber-100/90 text-amber-950 border-amber-300',
      isPriority: false,
      formattedDate,
    }
  }

  return {
    label: Number(stock) > 0 ? `Prioritize Sell (${diffDays}d)` : `${diffDays}d since harvest`,
    badgeClass:
      Number(stock) > 0
        ? 'bg-rose-100/85 text-rose-900 border-rose-300'
        : 'bg-[#ebe4d8] text-[#574435] border-[#d5c7b2]',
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
  const [selectedProduceType, setSelectedProduceType] = useState('All')
  const [selectedVariant, setSelectedVariant] = useState('All')
  const [selectedFarm, setSelectedFarm] = useState('All')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [priorityQueueOnly, setPriorityQueueOnly] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loadingProduce, setLoadingProduce] = useState(true)
  const [produceError, setProduceError] = useState('')
  const [produceForm, setProduceForm] = useState(emptyProduceForm)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadNotice, setUploadNotice] = useState('')
  const [savingProduce, setSavingProduce] = useState(false)
  const [produceFeedback, setProduceFeedback] = useState('')
  const [editSuccessModal, setEditSuccessModal] = useState({
    isOpen: false,
    item: null,
  })
  const [addSuccessModal, setAddSuccessModal] = useState({
    isOpen: false,
    item: null,
  })

  // Display unit per item ID ('kg' | 'lbs')
  const [unitByItem, setUnitByItem] = useState({})

  // Cart / Checkout state
  const [cart, setCart] = useState([])
  const [cartNotice, setCartNotice] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [checkoutForm, setCheckoutForm] = useState(emptyCheckoutForm)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [orderFeedback, setOrderFeedback] = useState('')
  const [addToOrderModal, setAddToOrderModal] = useState({
    isOpen: false,
    details: null,
  })
  const [orderSuccessModal, setOrderSuccessModal] = useState({
    isOpen: false,
    summary: null,
  })

  // Orders & Summary state
  const [orders, setOrders] = useState([])
  const [orderFilter, setOrderFilter] = useState('All')
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [cancellingOrderId, setCancellingOrderId] = useState(null)
  const [ordersFeedback, setOrdersFeedback] = useState('')
  const [summary, setSummary] = useState(null)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [farmSupplyFilter, setFarmSupplyFilter] = useState('all')

  const getDisplayUnit = (item) => {
    const selected = unitByItem[item?.id]
    if (selected === 'kg' || selected === 'lbs') return selected
    return normalizeUnit(item?.unit)
  }

  const handleToggleUnit = (item, nextUnit) => {
    const cleanNext = normalizeUnit(nextUnit)
    const prevUnit = getDisplayUnit(item)
    if (prevUnit === cleanNext) return

    setUnitByItem((prev) => ({
      ...prev,
      [item.id]: cleanNext,
    }))

    setCart((prev) =>
      prev.map((entry) => {
        if (entry.produce.id !== item.id) return entry
        const currentEntryUnit = entry.selectedUnit || prevUnit
        const convertedQty = Math.max(
          0.01,
          convertWeightValue(entry.quantity, currentEntryUnit, cleanNext)
        )
        return {
          ...entry,
          produce: item,
          selectedUnit: cleanNext,
          quantity: convertedQty,
        }
      })
    )
  }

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
    setCheckoutNotice('')
    setOrderFeedback('')
    setCheckoutForm(emptyCheckoutForm)
    setPriorityQueueOnly(false)
    setLowStockOnly(false)
    setSelectedProduceType('All')
    setSelectedVariant('All')
    setSelectedFarm('All')
    setInStockOnly(false)
    setFilterPanelOpen(false)
    setProduceForm(emptyProduceForm)
    setUploadNotice('')
    setAddToOrderModal({ isOpen: false, details: null })
    setEditSuccessModal({ isOpen: false, item: null })
    setAddSuccessModal({ isOpen: false, item: null })
    setOrderSuccessModal({ isOpen: false, summary: null })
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
    const extraCats = items
      .map((item) => item.category)
      .filter((c) => c && c.trim() !== '' && !CATEGORY_OPTIONS.includes(c.trim()))
    return ['All', ...CATEGORY_OPTIONS, ...Array.from(new Set(extraCats))]
  }, [items])

  const availableFarms = useMemo(() => {
    const farms = new Set()
    for (const item of items) {
      const farmName = String(item.farm_or_coop || '').trim()
      if (farmName) farms.add(farmName)
    }
    return ['All', ...Array.from(farms).sort((a, b) => a.localeCompare(b))]
  }, [items])

  const availableProduceTypes = useMemo(() => {
    const baseItems =
      selectedCategory === 'All'
        ? items
        : items.filter((item) => item.category === selectedCategory)

    const foundTypes = new Set(
      selectedCategory !== 'All' && PRODUCE_HIERARCHY[selectedCategory]
        ? Object.keys(PRODUCE_HIERARCHY[selectedCategory])
        : []
    )

    for (const item of baseItems) {
      const { produceType } = resolveHierarchyDetails(item)
      if (produceType) foundTypes.add(produceType)
    }

    return ['All', ...Array.from(foundTypes)]
  }, [items, selectedCategory])

  const availableVariants = useMemo(() => {
    const baseItems = items.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory
      if (!matchesCat) return false

      if (selectedProduceType !== 'All') {
        const { produceType } = resolveHierarchyDetails(item)
        return produceType.toLowerCase() === selectedProduceType.toLowerCase()
      }
      return true
    })

    const foundVariants = new Set()
    if (
      selectedCategory !== 'All' &&
      selectedProduceType !== 'All' &&
      PRODUCE_HIERARCHY[selectedCategory]?.[selectedProduceType]
    ) {
      for (const v of PRODUCE_HIERARCHY[selectedCategory][selectedProduceType]) {
        foundVariants.add(v)
      }
    } else if (selectedCategory !== 'All' && PRODUCE_HIERARCHY[selectedCategory]) {
      for (const list of Object.values(PRODUCE_HIERARCHY[selectedCategory])) {
        for (const v of list) foundVariants.add(v)
      }
    }

    for (const item of baseItems) {
      const { variant } = resolveHierarchyDetails(item)
      if (variant) foundVariants.add(variant)
    }

    return ['All', ...Array.from(foundVariants)]
  }, [items, selectedCategory, selectedProduceType])

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (selectedCategory !== 'All') count += 1
    if (selectedProduceType !== 'All') count += 1
    if (selectedVariant !== 'All') count += 1
    if (selectedFarm !== 'All') count += 1
    if (inStockOnly) count += 1
    return count
  }, [selectedCategory, selectedProduceType, selectedVariant, selectedFarm, inStockOnly])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory
      if (!matchesCategory) return false

      if (selectedFarm !== 'All') {
        const itemFarm = String(item.farm_or_coop || '').trim()
        if (itemFarm.toLowerCase() !== selectedFarm.toLowerCase()) {
          return false
        }
      }

      const { produceType, variant } = resolveHierarchyDetails(item)

      if (selectedProduceType !== 'All') {
        if (produceType.toLowerCase() !== selectedProduceType.toLowerCase()) {
          return false
        }
      }

      if (selectedVariant !== 'All') {
        if (variant.toLowerCase() !== selectedVariant.toLowerCase()) {
          return false
        }
      }

      if (inStockOnly && Number(item.stock ?? 0) <= 0) {
        return false
      }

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
      const typeText = produceType.toLowerCase()
      const variantText = variant.toLowerCase()
      const farm = String(item.farm_or_coop || '').toLowerCase()
      return (
        name.includes(q) ||
        category.includes(q) ||
        typeText.includes(q) ||
        variantText.includes(q) ||
        farm.includes(q)
      )
    })
  }, [
    items,
    search,
    selectedCategory,
    selectedProduceType,
    selectedVariant,
    selectedFarm,
    inStockOnly,
    isStaffOrHead,
    priorityQueueOnly,
    lowStockOnly,
  ])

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
    const normalizedStockKg = items.reduce(
      (sum, i) => sum + toKgEquivalent(i.stock ?? 0, i.unit),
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

  // Farm stock & supply breakdown
  const farmSupplyOverview = useMemo(() => {
    const map = new Map()

    for (const item of items) {
      const farmName = String(item.farm_or_coop || '').trim() || 'Unassigned Supplier'
      const stockNum = Number(item.stock ?? 0)
      const priceNum = Number(item.price || 0)
      const valueNum = stockNum * priceNum
      const unitStr = normalizeUnit(item.unit)

      if (!map.has(farmName)) {
        map.set(farmName, {
          farmName,
          totalStockKg: 0,
          totalValue: 0,
          outOfStockCount: 0,
          lowStockCount: 0,
          products: [],
        })
      }

      const entry = map.get(farmName)
      entry.totalStockKg += toKgEquivalent(stockNum, unitStr)
      entry.totalValue += valueNum
      if (stockNum <= 0) {
        entry.outOfStockCount += 1
      } else if (stockNum <= 10) {
        entry.lowStockCount += 1
      }

      const { produceType, variant } = resolveHierarchyDetails(item)
      entry.products.push({
        id: item.id,
        name: item.name,
        category: item.category,
        produceType,
        variant,
        stock: stockNum,
        unit: unitStr,
        price: priceNum,
      })
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.totalStockKg !== a.totalStockKg) return b.totalStockKg - a.totalStockKg
      return a.farmName.localeCompare(b.farmName)
    })
  }, [items])

  const filteredFarmSupply = useMemo(() => {
    if (farmSupplyFilter === 'has_stock') {
      return farmSupplyOverview.filter((f) => f.totalStockKg > 0)
    }
    if (farmSupplyFilter === 'depleted_or_low') {
      return farmSupplyOverview.filter(
        (f) => f.totalStockKg <= 0 || f.outOfStockCount > 0 || f.lowStockCount > 0
      )
    }
    return farmSupplyOverview
  }, [farmSupplyOverview, farmSupplyFilter])

  // Produce form handlers
  const formTypeOptions = useMemo(() => {
    const map = PRODUCE_HIERARCHY[produceForm.category] || {}
    return Object.keys(map)
  }, [produceForm.category])

  const formVariantOptions = useMemo(() => {
    const map = PRODUCE_HIERARCHY[produceForm.category] || {}
    if (produceForm.produce_type && map[produceForm.produce_type]) {
      return map[produceForm.produce_type]
    }
    return Object.values(map).flat()
  }, [produceForm.category, produceForm.produce_type])

  const handleFormUnitChange = (nextUnitRaw) => {
    const nextUnit = normalizeUnit(nextUnitRaw)
    setProduceForm((prev) => {
      const prevUnit = normalizeUnit(prev.unit)
      if (prevUnit === nextUnit) return prev

      const hasStock = String(prev.stock).trim() !== '' && Number.isFinite(Number(prev.stock))
      const hasMoq =
        String(prev.min_order_qty).trim() !== '' && Number.isFinite(Number(prev.min_order_qty))

      const nextStock = hasStock
        ? formatWeightDisplay(convertWeightValue(prev.stock, prevUnit, nextUnit))
        : prev.stock

      const nextMoq = hasMoq
        ? formatWeightDisplay(Math.max(0.01, convertWeightValue(prev.min_order_qty, prevUnit, nextUnit)))
        : prev.min_order_qty

      return {
        ...prev,
        unit: nextUnit,
        stock: nextStock,
        min_order_qty: nextMoq,
      }
    })
  }

  const handleProduceChange = (e) => {
    const { name, value } = e.target
    if (name === 'unit') {
      handleFormUnitChange(value)
      return
    }
    if (name === 'category') {
      const nextTypes = Object.keys(PRODUCE_HIERARCHY[value] || {})
      const defaultType = nextTypes[0] || ''
      setProduceForm((prev) => ({
        ...prev,
        category: value,
        produce_type: defaultType,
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

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingPhoto(true)
    setUploadNotice('')
    try {
      const formData = new FormData()
      formData.append('image', file)
      const res = await api.post('/produce/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const uploadedUrl = res.data?.image_url || res.data?.data?.image_url || ''
      if (!uploadedUrl) {
        throw new Error('Upload succeeded but no image URL returned')
      }
      setProduceForm((prev) => ({ ...prev, image_url: uploadedUrl }))
      setUploadNotice(`Uploaded "${file.name}".`)
    } catch (err) {
      setUploadNotice(
        err.response?.data?.message || err.message || 'Failed to upload produce photo'
      )
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  const handleEditProduce = (item) => {
    setProduceFeedback('')
    setUploadNotice('')
    const matchedCategory = CATEGORY_OPTIONS.includes(item.category)
      ? item.category
      : item.category || 'Vegetables'
    const { produceType, variant } = resolveHierarchyDetails({
      ...item,
      category: matchedCategory,
    })

    const normalizedUnit = normalizeUnit(item.unit)

    setProduceForm({
      id: item.id,
      name: item.name || '',
      category: matchedCategory,
      produce_type: produceType,
      variant,
      farm_or_coop: item.farm_or_coop || '',
      description: item.description || '',
      price: item.price ?? '',
      unit: normalizedUnit,
      min_order_qty: item.min_order_qty ?? '1',
      stock: item.stock ?? '',
      harvest_date: toDateInputValue(item.harvest_date),
      image_url: item.image_url || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleProduceSubmit = async (e) => {
    e.preventDefault()
    if (!isStaffOrHead) return
    setSavingProduce(true)
    setProduceFeedback('')

    const editingId = produceForm.id
    const cleanedType = produceForm.produce_type.trim()
    const cleanedVariant = produceForm.variant.trim()
    const chosenUnit = normalizeUnit(produceForm.unit)
    const cleanedImageUrl = produceForm.image_url.trim()

    const payload = {
      name: produceForm.name.trim(),
      category: produceForm.category.trim(),
      produce_type: cleanedType || null,
      variant: cleanedVariant || null,
      farm_or_coop: produceForm.farm_or_coop.trim(),
      description: produceForm.description.trim(),
      price: Number(produceForm.price),
      unit: chosenUnit,
      min_order_qty: Number(produceForm.min_order_qty) || 1,
      stock: Number(produceForm.stock),
      harvest_date: produceForm.harvest_date || null,
      image_url: cleanedImageUrl || null,
    }

    try {
      if (editingId) {
        await api.put(`/produce/${editingId}`, payload)
        const updatedSnapshot = {
          id: editingId,
          ...payload,
          produce_type: cleanedType,
          variant: cleanedVariant,
          harvest_date: produceForm.harvest_date || '',
          image_url: cleanedImageUrl,
        }
        setProduceForm(updatedSnapshot)
        setProduceFeedback('Produce item updated.')
        setEditSuccessModal({
          isOpen: true,
          item: updatedSnapshot,
        })
      } else {
        const res = await api.post('/produce', payload)
        const createdId = res.data?.data?.id || res.data?.id || null
        const createdSnapshot = {
          id: createdId,
          ...payload,
          produce_type: cleanedType,
          variant: cleanedVariant,
          harvest_date: produceForm.harvest_date || '',
          image_url: cleanedImageUrl,
        }
        setProduceForm(emptyProduceForm)
        setUploadNotice('')
        setProduceFeedback('New produce item added.')
        setAddSuccessModal({
          isOpen: true,
          item: createdSnapshot,
        })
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
    setUploadNotice('')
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

  // Price remains fixed; MOQ and Stock convert dynamically between kg and lbs (* 2.205 / / 2.205)
  const getItemUnitMetrics = (produce, targetUnit) => {
    const baseUnit = normalizeUnit(produce.unit)
    const rawMoq = Number(produce.min_order_qty) || 1
    const rawStock = Number(produce.stock) || 0
    const fixedPrice = Number(produce.price || 0)

    const minQty = Math.max(0.01, convertWeightValue(rawMoq, baseUnit, targetUnit))
    const maxQty = Math.max(minQty, convertWeightValue(rawStock, baseUnit, targetUnit))

    return {
      minQty,
      maxQty,
      rawStock,
      fixedPrice,
      baseUnit,
    }
  }

  const getQtyInBaseUnit = (produce, qtyInDisplayUnit, displayUnit) => {
    const baseUnit = normalizeUnit(produce.unit)
    const cleanDisplay = normalizeUnit(displayUnit)
    if (cleanDisplay === baseUnit) return Number(qtyInDisplayUnit || 0)
    return convertWeightValue(qtyInDisplayUnit || 0, cleanDisplay, baseUnit)
  }

  // Cart & Checkout handlers (signed-in users only)
  const handleAddToCart = (produce, { openModal = true } = {}) => {
    if (!currentUser) {
      setCartNotice('Please sign in or register first before adding produce to your order.')
      setAuthModalOpen(true)
      return false
    }

    setOrderFeedback('')
    setCheckoutNotice('')
    const rawStock = Number(produce.stock) || 0
    if (rawStock <= 0) return false

    const chosenUnit = getDisplayUnit(produce)
    const { minQty, maxQty, fixedPrice } = getItemUnitMetrics(produce, chosenUnit)
    let finalQty = Math.min(minQty, maxQty)
    let cappedByStock = false

    setCart((prev) => {
      const existing = prev.find((c) => c.produce.id === produce.id)
      if (existing) {
        const existingUnit = existing.selectedUnit || chosenUnit
        const existingQtyConverted = convertWeightValue(
          existing.quantity || 0,
          existingUnit,
          chosenUnit
        )
        const desiredQty = roundWeight(existingQtyConverted + minQty)
        finalQty = Math.min(desiredQty, maxQty)
        cappedByStock = desiredQty > maxQty
        return prev.map((c) =>
          c.produce.id === produce.id
            ? { ...c, produce, quantity: finalQty, selectedUnit: chosenUnit }
            : c
        )
      }
      cappedByStock = minQty > maxQty
      return [...prev, { produce, quantity: finalQty, selectedUnit: chosenUnit }]
    })

    const baseQty = getQtyInBaseUnit(produce, finalQty, chosenUnit)
    const lineTotal = fixedPrice * baseQty
    const formattedQty = formatWeightDisplay(finalQty)
    const formattedMoq = formatWeightDisplay(minQty)

    const msg = cappedByStock
      ? `Added ${produce.name} (${formattedQty} ${chosenUnit} • capped at available stock).`
      : `Added ${produce.name} to order list (${formattedQty} ${chosenUnit} • MOQ ${formattedMoq} ${chosenUnit}).`

    setCartNotice(msg)

    if (openModal) {
      setAddToOrderModal({
        isOpen: true,
        details: {
          name: produce.name,
          farmName: produce.farm_or_coop || 'Partner Farm',
          quantity: formattedQty,
          unit: chosenUnit,
          fixedPrice,
          lineTotal,
          cappedByStock,
        },
      })
    }

    return true
  }

  const handleCartQtyChange = (produceId, rawQty) => {
    setCheckoutNotice('')
    setOrderFeedback('')
    const parsed = Number(rawQty)

    setCart((prev) =>
      prev.map((c) => {
        if (c.produce.id !== produceId) return c
        const unitLabel = c.selectedUnit || getDisplayUnit(c.produce)
        const { minQty, maxQty } = getItemUnitMetrics(c.produce, unitLabel)

        if (Number.isNaN(parsed) || parsed <= 0) {
          setCheckoutNotice(
            `${c.produce.name}: Minimum order quantity (MOQ) is ${formatWeightDisplay(minQty)} ${unitLabel}.`
          )
          return { ...c, quantity: minQty }
        }

        if (parsed < minQty) {
          setCheckoutNotice(
            `${c.produce.name}: Quantity adjusted to minimum order quantity (MOQ) of ${formatWeightDisplay(minQty)} ${unitLabel}.`
          )
          return { ...c, quantity: minQty }
        }

        if (parsed > maxQty) {
          setCheckoutNotice(
            `${c.produce.name}: Quantity capped at available stock (${formatWeightDisplay(maxQty)} ${unitLabel}).`
          )
          return { ...c, quantity: maxQty }
        }

        return { ...c, quantity: parsed }
      })
    )
  }

  const handleCartItemUnitChange = (entry, nextUnit) => {
    const cleanNext = normalizeUnit(nextUnit)
    const currentUnit = entry.selectedUnit || getDisplayUnit(entry.produce)
    if (cleanNext === currentUnit) return

    const convertedQty = Math.max(
      0.01,
      convertWeightValue(entry.quantity, currentUnit, cleanNext)
    )

    setUnitByItem((prev) => ({
      ...prev,
      [entry.produce.id]: cleanNext,
    }))
    setCart((prev) =>
      prev.map((c) =>
        c.produce.id === entry.produce.id
          ? { ...c, selectedUnit: cleanNext, quantity: convertedQty }
          : c
      )
    )
  }

  const handleRemoveFromCart = (produceId) => {
    setCheckoutNotice('')
    setCart((prev) => prev.filter((c) => c.produce.id !== produceId))
  }

  const handleClearCart = () => {
    setCart([])
    setCartNotice('')
    setCheckoutNotice('')
  }

  const getCartEntrySubtotal = (entry) => {
    const unitLabel = entry.selectedUnit || getDisplayUnit(entry.produce)
    const { fixedPrice } = getItemUnitMetrics(entry.produce, unitLabel)
    const qtyInBase = getQtyInBaseUnit(entry.produce, entry.quantity, unitLabel)
    return fixedPrice * qtyInBase
  }

  const groupedCartByFarm = useMemo(() => {
    const map = new Map()
    for (const entry of cart) {
      const farmName = String(entry.produce.farm_or_coop || '').trim() || 'Partner Farm'
      if (!map.has(farmName)) {
        map.set(farmName, {
          farmName,
          entries: [],
          subtotal: 0,
        })
      }
      const group = map.get(farmName)
      group.entries.push(entry)
      group.subtotal += getCartEntrySubtotal(entry)
    }
    return Array.from(map.values())
  }, [cart, unitByItem])

  const totalNormalizedWeightKg = useMemo(() => {
    return cart.reduce((sum, entry) => {
      const unitToUse = entry.selectedUnit || getDisplayUnit(entry.produce)
      return sum + toKgEquivalent(entry.quantity || 0, unitToUse)
    }, 0)
  }, [cart, unitByItem])

  const hasMixedCartUnits = useMemo(() => {
    const unitSet = new Set(
      cart.map((entry) => normalizeUnit(entry.selectedUnit || getDisplayUnit(entry.produce)))
    )
    return unitSet.size > 1
  }, [cart, unitByItem])

  const cartUnitBreakdownText = useMemo(() => {
    if (cart.length === 0) return '0 units'
    const byUnit = new Map()
    for (const entry of cart) {
      const u = normalizeUnit(entry.selectedUnit || getDisplayUnit(entry.produce))
      byUnit.set(u, (byUnit.get(u) || 0) + Number(entry.quantity || 0))
    }
    return Array.from(byUnit.entries())
      .map(([unit, qty]) => `${formatWeightDisplay(qty)} ${unit}`)
      .join(' + ')
  }, [cart, unitByItem])

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, entry) => sum + getCartEntrySubtotal(entry), 0)
  }, [cart, unitByItem])

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault()
    if (!currentUser) {
      setAuthModalOpen(true)
      return
    }

    setOrderFeedback('')
    setCartNotice('')
    setCheckoutNotice('')

    if (cart.length === 0) {
      setOrderFeedback('Add at least one produce item to your order list first.')
      return
    }

    for (const entry of cart) {
      const qty = Number(entry.quantity || 0)
      const unitLabel = entry.selectedUnit || getDisplayUnit(entry.produce)
      const { minQty, maxQty, rawStock } = getItemUnitMetrics(entry.produce, unitLabel)

      if (rawStock <= 0 || qty > maxQty) {
        setOrderFeedback(
          `${entry.produce.name} only has ${formatWeightDisplay(maxQty)} ${unitLabel} available in stock.`
        )
        return
      }
      if (qty < minQty) {
        setOrderFeedback(
          `${entry.produce.name} requires at least ${formatWeightDisplay(minQty)} ${unitLabel} (MOQ).`
        )
        return
      }
    }

    const orderSnapshot = {
      buyerName: checkoutForm.buyer_name.trim(),
      fulfillmentMethod: checkoutForm.fulfillment_method,
      hubOrAddress: checkoutForm.hub_or_address.trim(),
      itemCount: cart.length,
      farmCount: groupedCartByFarm.length,
      unitBreakdown: cartUnitBreakdownText,
      normalizedKg: totalNormalizedWeightKg,
      totalAmount: cartTotal,
    }

    setPlacingOrder(true)
    try {
      const res = await api.post('/orders', {
        buyer_name: orderSnapshot.buyerName,
        buyer_type: checkoutForm.buyer_type,
        fulfillment_method: orderSnapshot.fulfillmentMethod,
        hub_or_address: orderSnapshot.hubOrAddress,
        items: cart.map((entry) => {
          const unitLabel = entry.selectedUnit || getDisplayUnit(entry.produce)
          const qtyInBaseUnit = Math.max(
            0.01,
            getQtyInBaseUnit(entry.produce, entry.quantity, unitLabel)
          )
          return {
            produce_id: entry.produce.id,
            quantity: qtyInBaseUnit,
          }
        }),
      })

      const createdOrderId = res.data?.data?.id || res.data?.orderId || res.data?.id || null

      setCart([])
      setCheckoutForm((prev) => ({
        ...emptyCheckoutForm,
        buyer_name: currentUser?.full_name || '',
      }))
      setOrderFeedback('Order placed! Inventory stock has been updated.')
      setOrderSuccessModal({
        isOpen: true,
        summary: {
          orderId: createdOrderId,
          ...orderSnapshot,
        },
      })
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
      ['FARM / SUPPLIER STOCK OVERVIEW'],
      [
        'Farm / Co-op',
        'Listings Count',
        'Normalized Stock (kg eq.)',
        'Stock Value (PHP)',
        'Out of Stock SKUs',
      ],
      ...farmSupplyOverview.map((farm) => [
        farm.farmName,
        farm.products.length,
        Number(farm.totalStockKg || 0).toFixed(2),
        Number(farm.totalValue || 0).toFixed(2),
        farm.outOfStockCount,
      ]),
      [],
      ['CURRENT PRODUCE INVENTORY'],
      [
        'ID',
        'Name',
        'Category',
        'Produce Type',
        'Variant',
        'Farm/Co-op',
        'Price (PHP)',
        'Unit',
        'Stock',
        'Harvest Date',
      ],
      ...items.map((item) => {
        const { produceType, variant } = resolveHierarchyDetails(item)
        return [
          item.id,
          item.name,
          item.category,
          produceType || 'N/A',
          variant || 'N/A',
          item.farm_or_coop,
          Number(item.price || 0).toFixed(2),
          normalizeUnit(item.unit),
          item.stock ?? 0,
          toDateInputValue(item.harvest_date) || 'N/A',
        ]
      }),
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
      current.stockKg += toKgEquivalent(item.stock || 0, item.unit)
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

  const renderUnitToggle = (item) => {
    const activeUnit = getDisplayUnit(item)
    return (
      <div
        className="inline-flex items-center rounded-lg bg-[#efe7d8] p-0.5 border border-[#d6c7b0]"
        role="group"
        aria-label={`Select unit for ${item.name}`}
      >
        {UNIT_OPTIONS.map((u) => {
          const isSelected = activeUnit === u
          return (
            <button
              key={u}
              type="button"
              onClick={() => handleToggleUnit(item, u)}
              className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase transition ${
                isSelected
                  ? 'bg-[#8b3f23] text-[#fffaf2] shadow-xs'
                  : 'text-[#5b4838] hover:text-[#2b1e14]'
              }`}
            >
              {u}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f3ede2] text-[#2b2118] py-6 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar & Navigation */}
        <header className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl px-6 py-4 shadow-sm flex flex-col gap-3.5 print:hidden">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('landing')}
              className="text-left group w-fit"
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#b4532a]" />
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-[#2c1f14] group-hover:text-[#8b3f23] transition">
                  AgriKonek
                </span>
                <span className="hidden sm:inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#f5e7d3] text-[#7c371d] border border-[#e0c39e]">
                  Farm-to-Consumer
                </span>
              </div>
              <p className="text-xs text-[#6c5948] mt-0.5">
                Direct farm produce marketplace &amp; cooperative inventory hub
              </p>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {currentUser && cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderFeedback('')
                    setCheckoutNotice('')
                    setActiveTab('checkout')
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
                >
                  Checkout ({cart.length}) • ₱{cartTotal.toFixed(0)}
                </button>
              )}

              {!checkingAuth && currentUser ? (
                <>
                  <div className="px-3 py-1.5 rounded-xl bg-[#f5efe4] border border-[#ddd0bc] text-xs">
                    <span className="font-semibold text-[#2c1f14]">{currentUser.full_name}</span>
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-[#e6efe3] text-[#295232] font-semibold uppercase">
                      {currentUser.role.replace('_', ' ')}
                    </span>
                  </div>

                  {isHeadAdmin && (
                    <button
                      type="button"
                      onClick={() => setStaffModalOpen(true)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#f4deb4] text-[#5c390c] border border-[#ddb772] hover:bg-[#ebd09a] transition"
                    >
                      Manage Staff
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-3 py-2 text-xs font-medium rounded-xl border border-[#d4c5ae] bg-[#fffdf9] text-[#4e3d2f] hover:bg-[#f6efe3] transition"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                !checkingAuth && (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
                  >
                    Sign In / Register
                  </button>
                )
              )}
            </div>
          </div>

          <nav className="flex flex-wrap gap-2 pt-3 border-t border-[#ede3d4]">
            <button
              type="button"
              onClick={() => setActiveTab('landing')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                activeTab === 'landing'
                  ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                  : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('marketplace')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                activeTab === 'marketplace'
                  ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                  : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
              }`}
            >
              Marketplace &amp; Inventory
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setOrderFeedback('')
                  setCheckoutNotice('')
                  setActiveTab('checkout')
                }}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
                  activeTab === 'checkout'
                    ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                    : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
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
                  ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                  : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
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
                    ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                    : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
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
                    ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                    : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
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
            <section className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7]">
                  Direct Farm-to-Consumer Platform
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#2b2118] leading-tight">
                  Fresh local produce, sourced straight from partner farms.
                </h2>
                <p className="text-sm sm:text-base text-[#5b4939] leading-relaxed max-w-2xl">
                  AgriKonek connects households, food stalls, and bulk buyers directly with local
                  farmers and cooperatives—offering clear minimum order quantities, real-time
                  stock visibility, dynamic <code className="text-xs font-semibold">kg</code> /{' '}
                  <code className="text-xs font-semibold">lbs</code> weight conversion, and
                  straightforward delivery or hub pickup.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
                  >
                    Browse Marketplace
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('trends')}
                    className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#f4ece0] text-[#3a2c20] border border-[#d6c6ae] hover:bg-[#e9dcc9] transition"
                  >
                    View Market Trends
                  </button>
                  {!currentUser && !checkingAuth && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-4 py-2.5 text-sm font-medium rounded-xl text-[#8b3f23] hover:bg-[#f7ece2] transition"
                    >
                      Sign In / Register
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#f7f1e6] border border-[#dfd1bc] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-[#e2d6c3] pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6e5a49]">
                    How Ordering Works
                  </span>
                  <span className="text-xs font-semibold text-[#2a5c37]">
                    {items.length} Active Listings
                  </span>
                </div>

                <div className="space-y-3.5 text-xs sm:text-sm">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#8b3f23] text-[#fffaf2] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-[#2b2118]">Sign in &amp; pick listings</p>
                      <p className="text-[#5c4a3a] text-xs">
                        Switch <code className="font-semibold">kg</code> or{' '}
                        <code className="font-semibold">lbs</code> anytime to convert MOQ and stock
                        weights while keeping prices fixed.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#9c5a20] text-[#fffaf2] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-[#2b2118]">Review &amp; checkout in one step</p>
                      <p className="text-[#5c4a3a] text-xs">
                        Adjust quantities on the dedicated checkout page and pick delivery or hub
                        pickup.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#2e633b] text-[#fffaf2] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-[#2b2118]">Track or cancel while pending</p>
                      <p className="text-[#5c4a3a] text-xs">
                        View itemized receipts and manage pending orders smoothly.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Value Pillars */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8b3f23]">
                  Direct Sourcing
                </p>
                <h3 className="text-base font-semibold text-[#2b2118]">
                  Farms &amp; Cooperatives First
                </h3>
                <p className="text-xs text-[#5c4a3a] leading-relaxed">
                  Buy directly from named partner farms and cooperatives with transparent pricing per
                  seller.
                </p>
              </div>

              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#9c5a20]">
                  Clear Order Rules
                </p>
                <h3 className="text-base font-semibold text-[#2b2118]">
                  MOQ &amp; Live Stock Sync
                </h3>
                <p className="text-xs text-[#5c4a3a] leading-relaxed">
                  Quantities automatically respect minimum order requirements and live stock levels on
                  checkout.
                </p>
              </div>

              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-5 shadow-sm space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#2e633b]">
                  Market Context
                </p>
                <h3 className="text-base font-semibold text-[#2b2118]">
                  Price &amp; Demand Insights
                </h3>
                <p className="text-xs text-[#5c4a3a] leading-relaxed">
                  Explore commodity price trends and seasonal signals to plan retail or bulk
                  purchases.
                </p>
              </div>
            </section>

            {/* Live Catalog Preview Strip */}
            {featuredItems.length > 0 && (
              <section className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#2b2118]">
                      Available in the Marketplace
                    </h3>
                    <p className="text-xs text-[#6c5948]">
                      {currentUser
                        ? 'Preview current listings, toggle kg/lbs, and start an order.'
                        : 'Sign in to add produce items to your order list.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="text-xs font-semibold text-[#8b3f23] hover:text-[#682c16] underline"
                  >
                    See all ({items.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {featuredItems.map((item) => {
                    const isOut = Number(item.stock ?? 0) <= 0
                    const { produceType, variant } = resolveHierarchyDetails(item)
                    const detailLine = [produceType, variant].filter(Boolean).join(' • ')
                    const unitLabel = getDisplayUnit(item)
                    const { maxQty, fixedPrice } = getItemUnitMetrics(item, unitLabel)
                    const catPillStyle =
                      CATEGORY_ACCENT_STYLES[item.category] ||
                      'bg-[#efe5d5] text-[#4c3929] border-[#d5c3a8]'

                    return (
                      <div
                        key={item.id}
                        className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <ProduceArtwork item={item} compact />
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold border px-2 py-0.5 rounded-full ${catPillStyle}`}
                            >
                              {item.category}
                            </span>
                            {renderUnitToggle(item)}
                          </div>
                          <h4 className="text-sm font-bold text-[#2b2118] mt-2">{item.name}</h4>
                          <p className="text-xs text-[#6b5848]">
                            {detailLine ? `${detailLine} • ` : ''}
                            {item.farm_or_coop || 'Partner Farm'}
                          </p>
                          <p className="text-[11px] text-[#7c6857] mt-1">
                            Stock: {formatWeightDisplay(maxQty)} {unitLabel}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#e5d8c5]">
                          <span className="text-sm font-bold text-[#2e633b]">
                            ₱{fixedPrice.toFixed(2)}{' '}
                            <span className="text-[11px] font-normal text-[#6c5948]">
                              / {unitLabel}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentUser) {
                                setAuthModalOpen(true)
                                return
                              }
                              handleAddToCart(item, { openModal: true })
                            }}
                            disabled={isOut}
                            className="px-3 py-1 text-xs font-semibold rounded-lg bg-[#3b291c] text-[#fffaf2] hover:bg-[#271a11] disabled:opacity-40 transition"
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
              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
                <p className="text-xs font-medium text-[#6c5948]">Listed Produce</p>
                <p className="text-xl font-bold text-[#2b2118] mt-0.5">
                  {inventoryStats.totalItems} items
                </p>
                <p className="text-[11px] text-[#84705e] mt-0.5">
                  ~{inventoryStats.normalizedStockKg.toFixed(1)} kg total stock eq.
                </p>
              </div>

              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
                <p className="text-xs font-medium text-[#6c5948]">Low / Out of Stock (&le;10)</p>
                <p className="text-xl font-bold text-[#9c5a20] mt-0.5">
                  {inventoryStats.lowOrOutCount} items
                </p>
              </div>

              {isStaffOrHead && (
                <>
                  <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
                    <p className="text-xs font-medium text-[#6c5948]">Harvest Priority Queue</p>
                    <p className="text-xl font-bold text-[#9e3528] mt-0.5">
                      {inventoryStats.priorityQueueCount} items
                    </p>
                  </div>

                  <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
                    <p className="text-xs font-medium text-[#6c5948]">Estimated Inventory Value</p>
                    <p className="text-xl font-bold text-[#2e633b] mt-0.5">
                      ₱{inventoryStats.totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </>
              )}
            </div>

            {!checkingAuth && !currentUser && (
              <div className="bg-[#faecd6] border border-[#e3c393] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm">
                <p className="text-[#4a2f15]">
                  <strong>Guest View:</strong> You can browse produce and market trends, but you need
                  to sign in to add items to an order or checkout.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition shrink-0"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            {isStaffOrHead && (
              <form
                onSubmit={handleProduceSubmit}
                className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#2b2118]">
                    {produceForm.id ? `Edit Produce #${produceForm.id}` : 'Add New Produce'}
                  </h2>
                  {produceForm.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setProduceForm(emptyProduceForm)
                        setUploadNotice('')
                        setProduceFeedback('')
                      }}
                      className="text-xs font-medium text-[#6c5948] hover:text-[#2b2118] underline"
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
                    placeholder="Produce name (e.g. Violet Talong)"
                    required
                    className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  />

                  <select
                    name="category"
                    value={produceForm.category}
                    onChange={handleProduceChange}
                    required
                    className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  >
                    {categories
                      .filter((c) => c !== 'All')
                      .map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                  </select>

                  <div className="flex flex-col">
                    <input
                      type="text"
                      name="produce_type"
                      list={`type-options-${produceForm.category}`}
                      value={produceForm.produce_type}
                      onChange={handleProduceChange}
                      placeholder="Produce type (e.g. Talong)"
                      className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                    />
                    <datalist id={`type-options-${produceForm.category}`}>
                      {formTypeOptions.map((typeOption) => (
                        <option key={typeOption} value={typeOption} />
                      ))}
                    </datalist>
                    {formTypeOptions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1 px-0.5">
                        {formTypeOptions.slice(0, 3).map((typeOption) => (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() =>
                              setProduceForm((prev) => ({
                                ...prev,
                                produce_type: typeOption,
                                variant: '',
                              }))
                            }
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f2eadc] text-[#5b4838] hover:bg-[#e8d8c0] hover:text-[#2b2118] transition"
                          >
                            {typeOption}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col">
                    <input
                      type="text"
                      name="variant"
                      list={`variant-options-${produceForm.category}-${produceForm.produce_type}`}
                      value={produceForm.variant}
                      onChange={handleProduceChange}
                      placeholder="Specific variant (e.g. Araw-Araw)"
                      className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                    />
                    <datalist
                      id={`variant-options-${produceForm.category}-${produceForm.produce_type}`}
                    >
                      {formVariantOptions.map((variantOption) => (
                        <option key={variantOption} value={variantOption} />
                      ))}
                    </datalist>
                    {formVariantOptions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1 px-0.5">
                        {formVariantOptions.slice(0, 3).map((variantOption) => (
                          <button
                            key={variantOption}
                            type="button"
                            onClick={() =>
                              setProduceForm((prev) => ({ ...prev, variant: variantOption }))
                            }
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f2eadc] text-[#5b4838] hover:bg-[#e8d8c0] hover:text-[#2b2118] transition"
                          >
                            {variantOption}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    name="farm_or_coop"
                    value={produceForm.farm_or_coop}
                    onChange={handleProduceChange}
                    placeholder="Farm or co-op name"
                    required
                    className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  />

                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    name="price"
                    value={produceForm.price}
                    onChange={handleProduceChange}
                    placeholder="Price (₱)"
                    required
                    className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  />

                  {/* Available Stock type-in input with side unit dropdown (auto-converts on unit switch) */}
                  <div className="flex items-stretch rounded-xl border border-[#d4c5ae] bg-[#fffdf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#8b3f23]">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      name="stock"
                      value={produceForm.stock}
                      onChange={handleProduceChange}
                      placeholder={`Available stock (${produceForm.unit})`}
                      required
                      className="w-full min-w-0 px-3 py-2 text-sm bg-transparent focus:outline-none"
                    />
                    <select
                      name="unit"
                      value={produceForm.unit}
                      onChange={handleProduceChange}
                      aria-label="Stock unit"
                      className="px-2.5 py-2 text-xs font-bold uppercase bg-[#f5efe4] text-[#3a2c20] border-l border-[#d4c5ae] focus:outline-none cursor-pointer"
                    >
                      {UNIT_OPTIONS.map((unitOpt) => (
                        <option key={unitOpt} value={unitOpt}>
                          {unitOpt}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* MOQ type-in input with side unit dropdown (auto-converts on unit switch) */}
                  <div className="flex items-stretch rounded-xl border border-[#d4c5ae] bg-[#fffdf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#8b3f23]">
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      name="min_order_qty"
                      value={produceForm.min_order_qty}
                      onChange={handleProduceChange}
                      placeholder={`Min order qty (${produceForm.unit})`}
                      required
                      className="w-full min-w-0 px-3 py-2 text-sm bg-transparent focus:outline-none"
                    />
                    <select
                      name="unit"
                      value={produceForm.unit}
                      onChange={handleProduceChange}
                      aria-label="MOQ unit"
                      className="px-2.5 py-2 text-xs font-bold uppercase bg-[#f5efe4] text-[#3a2c20] border-l border-[#d4c5ae] focus:outline-none cursor-pointer"
                    >
                      {UNIT_OPTIONS.map((unitOpt) => (
                        <option key={unitOpt} value={unitOpt}>
                          {unitOpt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col">
                    <input
                      type="date"
                      name="harvest_date"
                      value={produceForm.harvest_date}
                      onChange={handleProduceChange}
                      title="Harvest Date (internal admin tracking)"
                      className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23] text-[#3a2c20]"
                    />
                    <span className="text-[11px] text-[#84705e] mt-0.5 px-1">
                      Harvest Date (admin tracking)
                    </span>
                  </div>

                  <input
                    type="text"
                    name="description"
                    value={produceForm.description}
                    onChange={handleProduceChange}
                    placeholder="Short description (optional)"
                    className="sm:col-span-2 lg:col-span-3 px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  />
                </div>

                {/* Farm Seller Photo Upload & Preview */}
                <div className="bg-[#f8f3ea] border border-[#e0d3bf] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#fffdf9] border border-[#d8c9b2] flex items-center justify-center shrink-0">
                      {produceForm.image_url ? (
                        <img
                          src={produceForm.image_url}
                          alt="Produce preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-semibold text-[#8a7664] text-center px-1">
                          No Photo
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#2b2118]">
                        Farm Seller Produce Photo
                      </p>
                      <p className="text-[11px] text-[#6c5948]">
                        Upload photo from farm seller (JPG, PNG, WEBP up to 5MB) or leave blank for
                        placeholder.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#fffdf9] border border-[#d2c2aa] text-[#3a2c20] hover:bg-[#efe6d7] cursor-pointer transition">
                          {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingPhoto}
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                        </label>
                        {produceForm.image_url && (
                          <button
                            type="button"
                            onClick={() => {
                              setProduceForm((prev) => ({ ...prev, image_url: '' }))
                              setUploadNotice('Removed photo.')
                            }}
                            className="text-xs font-medium text-[#9e3528] hover:underline"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>
                      {uploadNotice && (
                        <p className="text-[11px] font-medium text-[#2e633b]">{uploadNotice}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-[#2e633b]">{produceFeedback}</p>
                  <button
                    type="submit"
                    disabled={savingProduce || uploadingPhoto}
                    className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#2e633b] text-[#fffaf2] hover:bg-[#234d2d] disabled:opacity-50"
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

            {/* Search Bar + Filter Button + 3-Level + Farm Filter Panel */}
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex flex-1 gap-2">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search produce, type, variant, category, or farm..."
                      className="flex-1 px-4 py-2.5 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                    />
                    <button
                      type="button"
                      onClick={() => setFilterPanelOpen((prev) => !prev)}
                      className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition flex items-center gap-2 shrink-0 ${
                        filterPanelOpen || activeFilterCount > 0
                          ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                          : 'bg-[#fffdf9] text-[#3a2c20] border-[#d4c5ae] hover:bg-[#f4ece0]'
                      }`}
                    >
                      <span>Filters</span>
                      {activeFilterCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#fffaf2] text-[#7c371d] font-bold">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {isStaffOrHead && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setLowStockOnly((prev) => !prev)}
                        className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                          lowStockOnly
                            ? 'bg-[#9c5a20] text-[#fffaf2] border-[#9c5a20]'
                            : 'bg-[#fffdf9] text-[#7a4515] border-[#dec199] hover:bg-[#fbf1e2]'
                        }`}
                      >
                        {lowStockOnly ? 'Showing Low Stock' : 'Low Stock (≤10)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriorityQueueOnly((prev) => !prev)}
                        className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                          priorityQueueOnly
                            ? 'bg-[#9e3528] text-[#fffaf2] border-[#9e3528]'
                            : 'bg-[#fffdf9] text-[#8b2f24] border-[#e2b6b0] hover:bg-[#fdf0ee]'
                        }`}
                      >
                        {priorityQueueOnly ? 'Showing Priority Queue' : 'Priority Queue'}
                      </button>
                    </div>
                  )}
                </div>

                {filterPanelOpen && (
                  <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#5c4a3a]">
                        Category, Produce Type, Variant &amp; Farm Filters
                      </p>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategory('All')
                            setSelectedProduceType('All')
                            setSelectedVariant('All')
                            setSelectedFarm('All')
                            setInStockOnly(false)
                          }}
                          className="text-xs font-semibold text-[#8b3f23] hover:underline"
                        >
                          Reset filters
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                        <span>1. Category</span>
                        <select
                          value={selectedCategory}
                          onChange={(e) => {
                            setSelectedCategory(e.target.value)
                            setSelectedProduceType('All')
                            setSelectedVariant('All')
                          }}
                          className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                        >
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat === 'All' ? 'All Categories' : cat}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                        <span>2. Produce Type</span>
                        <select
                          value={selectedProduceType}
                          onChange={(e) => {
                            setSelectedProduceType(e.target.value)
                            setSelectedVariant('All')
                          }}
                          className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                        >
                          {availableProduceTypes.map((typeOption) => (
                            <option key={typeOption} value={typeOption}>
                              {typeOption === 'All'
                                ? selectedCategory === 'All'
                                  ? 'All Produce Types'
                                  : `All ${selectedCategory} Types`
                                : typeOption}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                        <span>3. Specific Variant</span>
                        <select
                          value={selectedVariant}
                          onChange={(e) => setSelectedVariant(e.target.value)}
                          className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                        >
                          {availableVariants.map((variantOption) => (
                            <option key={variantOption} value={variantOption}>
                              {variantOption === 'All'
                                ? selectedProduceType === 'All'
                                  ? 'All Variants'
                                  : `All ${selectedProduceType} Variants`
                                : variantOption}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                        <span>4. Farm / Co-op</span>
                        <select
                          value={selectedFarm}
                          onChange={(e) => setSelectedFarm(e.target.value)}
                          className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                        >
                          {availableFarms.map((farmOption) => (
                            <option key={farmOption} value={farmOption}>
                              {farmOption === 'All' ? 'All Farms & Co-ops' : farmOption}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#4a392b] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={inStockOnly}
                          onChange={(e) => setInStockOnly(e.target.checked)}
                          className="rounded border-[#c9b79c] text-[#8b3f23] focus:ring-[#8b3f23]"
                        />
                        <span>Available / In Stock only</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {cartNotice && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#ebf2e8] border border-[#bfd1b8] text-[#244a2e] text-xs font-medium">
                  <span>{cartNotice}</span>
                  <div className="flex items-center gap-3">
                    {currentUser && cart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrderFeedback('')
                          setCheckoutNotice('')
                          setActiveTab('checkout')
                        }}
                        className="px-3 py-1 rounded-lg bg-[#8b3f23] text-[#fffaf2] font-semibold hover:bg-[#713119] transition"
                      >
                        Go to Checkout ({cart.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCartNotice('')}
                      className="text-[#2e633b] hover:text-[#193820] font-semibold"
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
                      onClick={() => {
                        setSelectedCategory(cat)
                        setSelectedProduceType('All')
                        setSelectedVariant('All')
                      }}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition ${
                        selectedCategory === cat
                          ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                          : 'bg-[#fffdf9] text-[#4e3d2f] border-[#d6c6ae] hover:bg-[#f4ece0]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {loadingProduce && (
                <p className="text-sm text-[#6c5948]">Loading produce catalog...</p>
              )}
              {produceError && (
                <p className="text-sm text-[#9e3528]">Error: {produceError}</p>
              )}

              {!loadingProduce && !produceError && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredItems.length === 0 ? (
                    <div className="col-span-full bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 text-sm text-[#6c5948]">
                      No matching produce items found.
                    </div>
                  ) : (
                    filteredItems.map((item) => {
                      const numericStock = Number(item.stock ?? 0)
                      const isOutOfStock = numericStock <= 0
                      const isLowStock = numericStock > 0 && numericStock <= 10
                      const { produceType, variant } = resolveHierarchyDetails(item)
                      const harvestInfo = isStaffOrHead
                        ? getHarvestPriorityInfo(item.harvest_date, numericStock)
                        : null
                      const inCart = currentUser
                        ? cart.find((c) => c.produce.id === item.id)
                        : null
                      const unitLabel = getDisplayUnit(item)
                      const { minQty, maxQty, fixedPrice } = getItemUnitMetrics(item, unitLabel)
                      const catPillStyle =
                        CATEGORY_ACCENT_STYLES[item.category] ||
                        'bg-[#efe5d5] text-[#4c3929] border-[#d5c3a8]'

                      return (
                        <div
                          key={item.id}
                          className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-[#b57b52] transition"
                        >
                          <div>
                            <ProduceArtwork item={item} />

                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full border ${catPillStyle}`}
                                >
                                  {item.category}
                                </span>
                                {produceType && (
                                  <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#f3ece0] text-[#4e3d2f] border border-[#d8c8b0]">
                                    {produceType}
                                  </span>
                                )}
                                {variant && (
                                  <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#faecd6] text-[#7c371d] border border-[#e2c299]">
                                    {variant}
                                  </span>
                                )}
                                {harvestInfo && (
                                  <span
                                    className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${harvestInfo.badgeClass}`}
                                  >
                                    {harvestInfo.label}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-[#6c5948]">
                                MOQ: {formatWeightDisplay(minQty)} {unitLabel}
                              </span>
                            </div>

                            <h3 className="text-lg font-semibold text-[#2b2118] mt-2">
                              {item.name}
                            </h3>

                            {(item.farm_or_coop || harvestInfo?.formattedDate) && (
                              <p className="text-xs text-[#6c5948]">
                                {item.farm_or_coop && (
                                  <span className="font-medium text-[#4a392b]">
                                    {item.farm_or_coop}
                                  </span>
                                )}
                                {item.farm_or_coop && harvestInfo?.formattedDate && (
                                  <span> &bull; </span>
                                )}
                                {harvestInfo?.formattedDate && (
                                  <span>Harvested {harvestInfo.formattedDate}</span>
                                )}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 mt-2.5">
                              <p className="text-base font-bold text-[#2e633b]">
                                ₱{fixedPrice.toFixed(2)}{' '}
                                <span className="text-xs font-normal text-[#6c5948]">
                                  / {unitLabel}
                                </span>
                              </p>
                              {renderUnitToggle(item)}
                            </div>

                            {item.description && (
                              <p className="text-xs text-[#5c4a3a] mt-2">{item.description}</p>
                            )}
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#ede3d4] space-y-3">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <span className="text-[#5c4a3a]">
                                  Stock:{' '}
                                  <strong className="text-[#2b2118]">
                                    {formatWeightDisplay(maxQty)} {unitLabel}
                                  </strong>
                                </span>
                                {isOutOfStock && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-100/85 text-rose-900 border border-rose-300 font-medium">
                                    Out of stock
                                  </span>
                                )}
                                {isLowStock && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-950 border border-amber-300 font-medium">
                                    Low stock
                                  </span>
                                )}
                              </div>

                              {isStaffOrHead && (
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleEditProduce(item)}
                                    className="font-medium text-[#2e633b] hover:text-[#1b3d23] underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduce(item)}
                                    className="font-medium text-[#9e3528] hover:text-[#6e2118] underline"
                                  >
                                    Delete
                                  </button>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={isOutOfStock}
                              onClick={() => handleAddToCart(item, { openModal: true })}
                              className="w-full py-2 text-xs font-semibold rounded-xl bg-[#3b291c] text-[#fffaf2] hover:bg-[#271a11] disabled:opacity-40 transition"
                            >
                              {isOutOfStock
                                ? 'Out of Stock'
                                : !currentUser
                                  ? 'Sign In to Order'
                                  : inCart
                                    ? `Add More (${formatWeightDisplay(
                                        convertWeightValue(
                                          inCart.quantity,
                                          inCart.selectedUnit || unitLabel,
                                          unitLabel
                                        )
                                      )} ${unitLabel} in list)`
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
            <section className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#faecd6] text-[#7c371d] border border-[#e2c299]">
                  Order Summary &amp; Fulfillment
                </span>
                <h2 className="text-xl font-bold text-[#2b2118] mt-1.5">
                  Order Checkout
                </h2>
                <p className="text-xs sm:text-sm text-[#5c4a3a] mt-0.5">
                  {cart.length > 0
                    ? `${cart.length} produce item${cart.length > 1 ? 's' : ''} across ${
                        groupedCartByFarm.length
                      } farm${groupedCartByFarm.length > 1 ? 's' : ''} • ${cartUnitBreakdownText}`
                    : 'Review your selected produce and submit your delivery or hub pickup order.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('marketplace')}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#f0e5d4] transition self-start sm:self-auto"
              >
                &larr; Back to Marketplace
              </button>
            </section>

            {checkoutNotice && (
              <div className="bg-[#faecd6] border border-[#e3c393] text-[#4a2f15] rounded-2xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3">
                <span>{checkoutNotice}</span>
                <button
                  type="button"
                  onClick={() => setCheckoutNotice('')}
                  className="text-[#7c371d] hover:text-[#4a2f15] font-semibold shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {orderFeedback && (
              <div className="bg-[#ebf2e8] border border-[#bfd1b8] text-[#244a2e] rounded-2xl p-4 text-xs sm:text-sm font-medium flex flex-wrap items-center justify-between gap-3">
                <span>{orderFeedback}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('orders')
                      fetchOrders()
                    }}
                    className="px-3 py-1 rounded-lg bg-[#8b3f23] text-[#fffaf2] text-xs font-semibold hover:bg-[#713119] transition"
                  >
                    View Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('marketplace')}
                    className="text-xs font-semibold underline text-[#2e633b]"
                  >
                    Continue Browsing
                  </button>
                </div>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-8 shadow-sm text-center space-y-3">
                <p className="text-sm font-semibold text-[#2b2118]">
                  Your order list is currently empty.
                </p>
                <p className="text-xs text-[#6c5948] max-w-md mx-auto">
                  Head over to the Marketplace &amp; Inventory tab and click &ldquo;Add to
                  Order&rdquo; on any available produce item.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('marketplace')}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
                >
                  Browse Produce Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Selected Items Grouped by Farm */}
                <div className="lg:col-span-7 bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-5">
                  <div className="flex items-center justify-between border-b border-[#ede3d4] pb-3">
                    <h3 className="text-base font-semibold text-[#2b2118]">
                      Selected Produce by Farm ({cart.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleClearCart}
                      className="text-xs font-medium text-[#9e3528] hover:underline"
                    >
                      Clear all items
                    </button>
                  </div>

                  <div className="space-y-4">
                    {groupedCartByFarm.map((farmGroup) => (
                      <div
                        key={farmGroup.farmName}
                        className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee] space-y-3"
                      >
                        <div className="flex items-center justify-between border-b border-[#e5d8c5] pb-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#7c371d]">
                            {farmGroup.farmName}
                          </span>
                          <span className="text-xs font-semibold text-[#3a2c20]">
                            Farm Subtotal: ₱{farmGroup.subtotal.toFixed(2)}
                          </span>
                        </div>

                        <div className="divide-y divide-[#e5d8c5]">
                          {farmGroup.entries.map((entry) => {
                            const { produce, quantity } = entry
                            const unitLabel = entry.selectedUnit || getDisplayUnit(produce)
                            const { minQty, maxQty, fixedPrice, baseUnit } = getItemUnitMetrics(
                              produce,
                              unitLabel
                            )
                            const lineTotal = getCartEntrySubtotal(entry)

                            return (
                              <div
                                key={produce.id}
                                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                              >
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold text-[#2b2118]">
                                      {produce.name}
                                    </span>
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7]">
                                      {produce.category}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6c5948]">
                                    <span>
                                      ₱{fixedPrice.toFixed(2)} / {baseUnit}
                                    </span>
                                    <select
                                      value={unitLabel}
                                      onChange={(e) =>
                                        handleCartItemUnitChange(entry, e.target.value)
                                      }
                                      aria-label={`Unit preference for ${produce.name}`}
                                      className="px-2 py-0.5 text-[11px] font-semibold rounded-md border border-[#d4c5ae] bg-[#fffdf9] text-[#3a2c20]"
                                    >
                                      {UNIT_OPTIONS.map((u) => (
                                        <option key={u} value={u}>
                                          {u}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <p className="text-[11px] text-[#84705e]">
                                    Min MOQ: {formatWeightDisplay(minQty)} {unitLabel} &bull;
                                    Available Stock: {formatWeightDisplay(maxQty)} {unitLabel}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-4">
                                  <label className="flex items-center gap-1.5 text-xs text-[#5c4a3a]">
                                    <span>Qty ({unitLabel}):</span>
                                    <input
                                      type="number"
                                      step="any"
                                      min={minQty}
                                      max={maxQty}
                                      value={quantity}
                                      onChange={(e) =>
                                        handleCartQtyChange(produce.id, e.target.value)
                                      }
                                      className="w-24 px-2.5 py-1.5 border border-[#d4c5ae] rounded-lg text-sm font-medium text-[#2b2118] bg-[#fffdf9]"
                                    />
                                  </label>

                                  <div className="text-right min-w-[84px]">
                                    <p className="text-sm font-bold text-[#2e633b]">
                                      ₱{lineTotal.toFixed(2)}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveFromCart(produce.id)}
                                      className="text-[11px] text-[#9e3528] hover:underline"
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
                    ))}
                  </div>
                </div>

                {/* Right: Buyer & Checkout Form */}
                <form
                  onSubmit={handleCheckoutSubmit}
                  className="lg:col-span-5 bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4"
                >
                  <h3 className="text-base font-semibold text-[#2b2118] border-b border-[#ede3d4] pb-3">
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
                      className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={checkoutForm.buyer_type}
                        onChange={(e) =>
                          setCheckoutForm((prev) => ({ ...prev, buyer_type: e.target.value }))
                        }
                        className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9]"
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
                        className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9]"
                      >
                        <option value="delivery">Delivery</option>
                        <option value="hub_pickup">Hub Pickup</option>
                      </select>
                    </div>

                    <p className="text-[11px] text-[#5c4a3a] bg-[#f7f1e6] border border-[#e2d5c1] rounded-lg px-3 py-2">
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
                      className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                    />
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#ede3d4] text-xs">
                    <div className="flex items-center justify-between text-[#5c4a3a]">
                      <span>Total Items</span>
                      <span className="font-semibold text-[#2b2118]">{cart.length}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#5c4a3a]">
                      <span>Selected Quantities</span>
                      <span className="font-semibold text-[#2b2118]">{cartUnitBreakdownText}</span>
                    </div>
                    {hasMixedCartUnits && (
                      <div className="flex items-center justify-between text-[#7c6857]">
                        <span>Normalized Weight</span>
                        <span className="font-medium text-[#4a392b]">
                          ~{totalNormalizedWeightKg.toFixed(2)} kg eq.
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t border-[#ede3d4] text-sm font-bold">
                      <span>Total Amount</span>
                      <span className="text-[#2e633b] text-lg">₱{cartTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder || cart.length === 0}
                    className="w-full py-2.5 text-sm font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] disabled:opacity-40 transition"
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
            <section className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#faecd6] text-[#7c371d] border border-[#e2c299]">
                Market Intelligence
              </span>
              <h2 className="text-xl font-bold text-[#2b2118] mt-1.5">
                Produce Price &amp; Demand Trends
              </h2>
              <p className="text-xs sm:text-sm text-[#5c4a3a] mt-1">
                Compare farm-gate pricing, seasonal movement, and market signals before placing bulk or
                retail orders.
              </p>
            </section>
            <MarketTrendsTab user={currentUser} />
          </div>
        )}

        {/* TAB 3: ORDERS (WITH ITEMIZED RECEIPT & CUSTOMER CANCEL) */}
        {activeTab === 'orders' && currentUser && (
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#2b2118]">
                  {isStaffOrHead ? 'All Orders' : 'My Orders'}
                </h2>
                <p className="text-xs text-[#6c5948]">
                  {isStaffOrHead
                    ? 'Review itemized receipts and update fulfillment statuses.'
                    : 'Track your produce orders. Pending orders can be cancelled with automatic stock restoration.'}
                </p>
              </div>
              {ordersFeedback && (
                <p className="text-xs font-medium text-[#244a2e] bg-[#ebf2e8] border border-[#bfd1b8] px-3 py-1.5 rounded-xl">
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
                        ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                        : 'bg-[#faf6ee] text-[#4e3d2f] border-[#d6c6ae] hover:bg-[#f0e5d4]'
                    }`}
                  >
                    {filterKey}
                  </button>
                ))}
              </div>
            )}

            {loadingOrders ? (
              <p className="text-sm text-[#6c5948]">Loading orders...</p>
            ) : filteredOrders.length === 0 ? (
              <p className="text-sm text-[#6c5948]">
                {orderFilter === 'All'
                  ? 'No orders found.'
                  : `No ${orderFilter.toLowerCase()} orders found.`}
              </p>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const statusStyle =
                    STATUS_BADGE_STYLES[order.status] ||
                    'bg-[#efe5d5] text-[#4c3929] border-[#d5c3a8]'
                  const canCustomerCancel =
                    !isStaffOrHead && order.status === 'Pending'

                  return (
                    <div
                      key={order.id}
                      className="border border-[#e2d5c1] rounded-2xl p-4 sm:p-5 space-y-3 bg-[#faf6ee]"
                    >
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#2b2118]">
                              Order #{order.id} &bull; {order.buyer_name}
                            </p>
                            <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded-md bg-[#e8dcc9] text-[#4c3929]">
                              {order.buyer_type === 'bulk_buyer' ? 'Bulk Buyer' : 'Consumer'}
                            </span>
                            {order.created_at && (
                              <span className="text-xs text-[#84705e]">
                                {formatOrderDate(order.created_at)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5c4a3a] mt-0.5">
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
                              className="text-xs border border-[#d4c5ae] rounded-lg px-2.5 py-1.5 bg-[#fffdf9] font-medium text-[#2b2118]"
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
                              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-100/80 text-rose-900 hover:bg-rose-200/80 disabled:opacity-50 transition"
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
                        <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-xl p-3 space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#84705e]">
                            Itemized Breakdown
                          </p>
                          <div className="divide-y divide-[#ede3d4]">
                            {order.items.map((line) => (
                              <div
                                key={line.id || `${order.id}-${line.produce_id}`}
                                className="py-1.5 flex items-center justify-between text-xs"
                              >
                                <div className="text-[#4e3d2f]">
                                  <span className="font-semibold text-[#2b2118]">
                                    {line.produce_name}
                                  </span>{' '}
                                  <span className="text-[#7c6857]">
                                    ({line.quantity} &times; ₱
                                    {Number(line.unit_price || 0).toFixed(2)})
                                  </span>
                                </div>
                                <span className="font-semibold text-[#2b2118]">
                                  ₱{Number(line.subtotal || 0).toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-[#dfd2be] flex items-center justify-between text-xs font-bold">
                            <span className="text-[#4e3d2f]">Order Total</span>
                            <span className="text-[#2e633b] text-sm">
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
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-6">
            <div className="bg-[#f7f1e6] border border-[#e2d5c1] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#e6efe3] text-[#285432] mb-1">
                  Operations Overview
                </span>
                <h2 className="text-lg font-semibold text-[#2b2118]">
                  Inventory &amp; Order Summary
                </h2>
                <p className="text-xs text-[#6c5948]">
                  Real-time sales overview, category stock valuation, and supplier stock allocation
                </p>
              </div>
              {summary && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto print:hidden">
                  <button
                    type="button"
                    onClick={handlePrintReport}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#fffdf9] text-[#3a2c20] hover:bg-[#efe6d7] transition"
                  >
                    Print Report
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSummaryCsv}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#2e633b] text-[#fffaf2] hover:bg-[#234d2d] transition"
                  >
                    Export CSV Report
                  </button>
                </div>
              )}
            </div>

            {loadingSummary ? (
              <p className="text-sm text-[#6c5948]">Loading summary...</p>
            ) : !summary ? (
              <p className="text-sm text-[#6c5948]">No summary data available.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="border border-[#e2d5c1] bg-[#faf6ee] rounded-xl p-4">
                    <p className="text-xs text-[#6c5948]">Total Orders</p>
                    <p className="text-xl font-bold text-[#2b2118] mt-1">
                      {summary.sales?.total_orders ?? 0}
                    </p>
                  </div>
                  <div className="border border-[#e2d5c1] bg-[#faf6ee] rounded-xl p-4">
                    <p className="text-xs text-[#6c5948]">Active Revenue</p>
                    <p className="text-xl font-bold text-[#2e633b] mt-1">
                      ₱{Number(summary.sales?.total_revenue ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="border border-[#e2d5c1] bg-[#faf6ee] rounded-xl p-4">
                    <p className="text-xs text-[#6c5948]">Pending / Completed</p>
                    <p className="text-xl font-bold text-[#2b2118] mt-1">
                      {summary.sales?.pending_orders ?? 0} / {summary.sales?.completed_orders ?? 0}
                    </p>
                  </div>
                  <div className="border border-[#e2d5c1] bg-[#faf6ee] rounded-xl p-4">
                    <p className="text-xs text-[#6c5948]">Active Produce SKUs</p>
                    <p className="text-xl font-bold text-[#2b2118] mt-1">
                      {summary.inventory?.total_skus ?? items.length}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee]">
                    <h3 className="text-sm font-semibold text-[#3a2c20] mb-3">
                      Stock Value by Category (₱)
                    </h3>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#dfd2be" />
                          <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#4e3d2f' }} />
                          <YAxis tick={{ fontSize: 12, fill: '#4e3d2f' }} />
                          <Tooltip />
                          <Bar
                            dataKey="stockValue"
                            name="Stock Value (₱)"
                            fill="#8b3f23"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee]">
                    <h3 className="text-sm font-semibold text-[#3a2c20] mb-3">
                      Top Moving Produce (Non-Cancelled)
                    </h3>
                    {!summary.topProduce || summary.topProduce.length === 0 ? (
                      <p className="text-xs text-[#6c5948]">No completed or active order items yet.</p>
                    ) : (
                      <div className="divide-y divide-[#e5d8c5]">
                        {summary.topProduce.map((prod, idx) => (
                          <div
                            key={prod.produce_id || idx}
                            className="py-2.5 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#2b2118]">
                                {idx + 1}. {prod.produce_name}
                              </span>
                              <p className="text-[#6c5948]">
                                Sold: {prod.total_qty_sold} units
                              </p>
                            </div>
                            <span className="font-bold text-[#2e633b]">
                              ₱{Number(prod.total_sales || 0).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Farm Stock & Supply Overview */}
                <div className="border border-[#e2d5c1] rounded-xl p-4 space-y-4 bg-[#faf6ee]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>
                      <h3 className="text-sm font-semibold text-[#2b2118]">
                        Farm / Supplier Stock Overview
                      </h3>
                      <p className="text-xs text-[#6c5948]">
                        Check remaining stock per partner farm before accepting overlapping supply.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: 'all', label: `All Farms (${farmSupplyOverview.length})` },
                        {
                          key: 'has_stock',
                          label: `With Stock (${farmSupplyOverview.filter((f) => f.totalStockKg > 0).length})`,
                        },
                        {
                          key: 'depleted_or_low',
                          label: `Low / Depleted (${
                            farmSupplyOverview.filter(
                              (f) =>
                                f.totalStockKg <= 0 ||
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
                              ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                              : 'bg-[#fffdf9] text-[#4e3d2f] border-[#d6c6ae] hover:bg-[#f0e5d4]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredFarmSupply.length === 0 ? (
                    <p className="text-xs text-[#6c5948]">
                      No farm supplier entries match this filter.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredFarmSupply.map((farm) => {
                        const isFullyDepleted = farm.totalStockKg <= 0
                        return (
                          <div
                            key={farm.farmName}
                            className="border border-[#dfd2be] rounded-xl p-3.5 bg-[#fffdf9] space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-[#2b2118]">
                                  {farm.farmName}
                                </p>
                                <p className="text-[11px] text-[#6c5948]">
                                  {farm.products.length} listing
                                  {farm.products.length > 1 ? 's' : ''} &bull; Stock Value: ₱
                                  {Number(farm.totalValue || 0).toFixed(2)}
                                </p>
                              </div>

                              <span
                                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                                  isFullyDepleted
                                    ? 'bg-rose-100/85 text-rose-900 border-rose-300'
                                    : farm.lowStockCount > 0 || farm.outOfStockCount > 0
                                      ? 'bg-amber-100/90 text-amber-950 border-amber-300'
                                      : 'bg-emerald-100/85 text-emerald-950 border-emerald-300'
                                }`}
                              >
                                {isFullyDepleted
                                  ? '0 Stock Left'
                                  : `~${Number(farm.totalStockKg || 0).toFixed(1)} kg eq.`}
                              </span>
                            </div>

                            <div className="bg-[#faf6ee] border border-[#e5d8c5] rounded-lg divide-y divide-[#ede3d4]">
                              {farm.products.map((prod) => (
                                <div
                                  key={prod.id}
                                  className="px-2.5 py-1.5 flex items-center justify-between text-xs"
                                >
                                  <span className="text-[#3a2c20] font-medium truncate pr-2">
                                    {prod.name}{' '}
                                    <span className="text-[#84705e]">
                                      (
                                      {[prod.produceType, prod.variant, prod.category]
                                        .filter(Boolean)
                                        .join(' • ')}
                                      )
                                    </span>
                                  </span>
                                  <span
                                    className={`font-semibold shrink-0 ${
                                      prod.stock <= 0
                                        ? 'text-[#9e3528]'
                                        : prod.stock <= 10
                                          ? 'text-[#9c5a20]'
                                          : 'text-[#2e633b]'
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

      {/* Dedicated Small Pop-Up for Add to Order */}
      {addToOrderModal.isOpen && addToOrderModal.details && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl max-w-xs w-full p-5 shadow-xl space-y-3.5">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7] font-bold text-xs shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#2b2118]">
                  Added to Order List
                </h3>
                <p className="text-xs text-[#6c5948] mt-0.5">
                  <span className="font-semibold text-[#2b2118]">
                    {addToOrderModal.details.name}
                  </span>{' '}
                  from {addToOrderModal.details.farmName}
                </p>
              </div>
            </div>

            <div className="bg-[#f7f1e6] border border-[#e2d5c1] rounded-xl px-3 py-2 text-xs text-[#4e3d2f] space-y-1">
              <div className="flex items-center justify-between">
                <span>Quantity:</span>
                <span className="font-semibold text-[#2b2118]">
                  {addToOrderModal.details.quantity} {addToOrderModal.details.unit}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Subtotal:</span>
                <span className="font-bold text-[#2e633b]">
                  ₱{Number(addToOrderModal.details.lineTotal || 0).toFixed(2)}
                </span>
              </div>
              {addToOrderModal.details.cappedByStock && (
                <p className="text-[10px] text-[#9c5a20] pt-0.5">
                  Capped at available stock.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setAddToOrderModal({ isOpen: false, details: null })}
                className="py-1.5 px-2.5 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Keep Browsing
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddToOrderModal({ isOpen: false, details: null })
                  setOrderFeedback('')
                  setCheckoutNotice('')
                  setActiveTab('checkout')
                }}
                className="py-1.5 px-2.5 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
              >
                Go to Checkout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Produce Success Confirmation Modal */}
      {addSuccessModal.isOpen && addSuccessModal.item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7] font-bold text-sm shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-base font-bold text-[#2b2118]">
                  New Produce Added
                </h3>
                <p className="text-xs text-[#6c5948] mt-0.5">
                  <span className="font-semibold text-[#2b2118]">
                    {addSuccessModal.item.name}
                  </span>
                  {addSuccessModal.item.id ? ` (#${addSuccessModal.item.id})` : ''} is now listed
                  in the marketplace.
                </p>
              </div>
            </div>

            <div className="bg-[#f7f1e6] border border-[#e2d5c1] rounded-xl px-3.5 py-2.5 text-xs text-[#5c4a3a] space-y-1">
              <div className="flex items-center justify-between">
                <span>Farm / Co-op:</span>
                <span className="font-semibold text-[#2b2118]">
                  {addSuccessModal.item.farm_or_coop}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Price:</span>
                <span className="font-semibold text-[#2b2118]">
                  ₱{Number(addSuccessModal.item.price || 0).toFixed(2)} /{' '}
                  {normalizeUnit(addSuccessModal.item.unit)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Initial Stock:</span>
                <span className="font-semibold text-[#2b2118]">
                  {addSuccessModal.item.stock} {normalizeUnit(addSuccessModal.item.unit)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAddSuccessModal({ isOpen: false, item: null })}
              className="w-full py-2 px-3 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Edit Produce Success Confirmation Modal */}
      {editSuccessModal.isOpen && editSuccessModal.item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7] font-bold text-sm shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-base font-bold text-[#2b2118]">
                  Produce Updated Successfully
                </h3>
                <p className="text-xs text-[#6c5948] mt-0.5">
                  Changes to{' '}
                  <span className="font-semibold text-[#2b2118]">
                    {editSuccessModal.item.name}
                  </span>{' '}
                  (#{editSuccessModal.item.id}) have been saved.
                </p>
              </div>
            </div>

            <div className="bg-[#f7f1e6] border border-[#e2d5c1] rounded-xl px-3.5 py-2.5 text-xs text-[#5c4a3a] space-y-1">
              <div className="flex items-center justify-between">
                <span>Price:</span>
                <span className="font-semibold text-[#2b2118]">
                  ₱{Number(editSuccessModal.item.price || 0).toFixed(2)} /{' '}
                  {normalizeUnit(editSuccessModal.item.unit)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Stock:</span>
                <span className="font-semibold text-[#2b2118]">
                  {editSuccessModal.item.stock} {normalizeUnit(editSuccessModal.item.unit)}
                </span>
              </div>
              {editSuccessModal.item.harvest_date && (
                <div className="flex items-center justify-between">
                  <span>Harvest Date:</span>
                  <span className="font-semibold text-[#2b2118]">
                    {editSuccessModal.item.harvest_date}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs text-[#5c4a3a]">
              Would you like to continue editing this produce item or finish editing?
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleFinishEditing}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Done Editing
              </button>
              <button
                type="button"
                onClick={handleContinueEditing}
                className="py-2 px-3 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
              >
                Continue Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Placed Success Confirmation Modal */}
      {orderSuccessModal.isOpen && orderSuccessModal.summary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7] font-bold text-sm shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-base font-bold text-[#2b2118]">
                  Order Placed Successfully
                </h3>
                <p className="text-xs text-[#6c5948] mt-0.5">
                  {orderSuccessModal.summary.orderId
                    ? `Order #${orderSuccessModal.summary.orderId} has been confirmed and stock updated.`
                    : 'Your produce order has been recorded and stock has been updated.'}
                </p>
              </div>
            </div>

            <div className="bg-[#f7f1e6] border border-[#e2d5c1] rounded-xl px-3.5 py-2.5 text-xs text-[#5c4a3a] space-y-1">
              <div className="flex items-center justify-between">
                <span>Items / Farms:</span>
                <span className="font-semibold text-[#2b2118]">
                  {orderSuccessModal.summary.itemCount} item
                  {orderSuccessModal.summary.itemCount > 1 ? 's' : ''} (
                  {orderSuccessModal.summary.farmCount} farm
                  {orderSuccessModal.summary.farmCount > 1 ? 's' : ''})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Quantities:</span>
                <span className="font-semibold text-[#2b2118]">
                  {orderSuccessModal.summary.unitBreakdown}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Fulfillment:</span>
                <span className="font-semibold text-[#2b2118] capitalize">
                  {orderSuccessModal.summary.fulfillmentMethod === 'hub_pickup'
                    ? 'Hub Pickup'
                    : 'Delivery'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total Amount:</span>
                <span className="font-bold text-[#2e633b]">
                  ₱{Number(orderSuccessModal.summary.totalAmount || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOrderSuccessModal({ isOpen: false, summary: null })
                  setActiveTab('marketplace')
                }}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Continue Shopping
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderSuccessModal({ isOpen: false, summary: null })
                  setActiveTab('orders')
                  fetchOrders()
                }}
                className="py-2 px-3 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
              >
                View My Orders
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