export const CATEGORY_OPTIONS = ['Rice', 'Vegetables', 'Fruits', 'Root Crops', 'Other']

export const UNIT_OPTIONS = ['kg', 'lbs']

export const KG_TO_LBS = 2.205
export const LBS_TO_KG = 1 / KG_TO_LBS

// 3-tier hierarchy: Category -> Produce Type -> Specific Variants
export const PRODUCE_HIERARCHY = {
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

export const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-100/90 text-amber-950 border-amber-300',
  Confirmed: 'bg-sky-100/80 text-sky-950 border-sky-300',
  Preparing: 'bg-orange-100/85 text-orange-950 border-orange-300',
  'Out for Delivery / Ready for Pickup': 'bg-yellow-100/85 text-yellow-950 border-yellow-300',
  Completed: 'bg-emerald-100/85 text-emerald-950 border-emerald-300',
  Cancelled: 'bg-rose-100/85 text-rose-900 border-rose-300',
}

export const CATEGORY_ACCENT_STYLES = {
  Rice: 'bg-amber-100/90 text-amber-950 border-amber-300/90',
  Vegetables: 'bg-emerald-100/85 text-emerald-950 border-emerald-300/90',
  Fruits: 'bg-orange-100/85 text-orange-950 border-orange-300/90',
  'Root Crops': 'bg-stone-200/80 text-stone-900 border-stone-300',
  Other: 'bg-yellow-100/80 text-yellow-950 border-yellow-300/80',
}

export function normalizeUnit(unit) {
  return String(unit || 'kg').trim().toLowerCase() === 'lbs' ? 'lbs' : 'kg'
}

export function roundWeight(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100) / 100
}

export function formatWeightDisplay(val) {
  const rounded = roundWeight(val)
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(2).replace(/\.?0+$/, '')
}

// Converts weight values only (e.g., 200 kg -> 441 lbs via * 2.205, 441 lbs -> 200 kg via / 2.205)
export function convertWeightValue(value, fromUnit, toUnit) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  const from = normalizeUnit(fromUnit)
  const to = normalizeUnit(toUnit)
  if (from === to) return roundWeight(num)
  if (from === 'kg' && to === 'lbs') return roundWeight(num * KG_TO_LBS)
  if (from === 'lbs' && to === 'kg') return roundWeight(num / KG_TO_LBS)
  return roundWeight(num)
}

export function toKgEquivalent(qty, unit) {
  const num = Number(qty || 0)
  return normalizeUnit(unit) === 'lbs' ? num * LBS_TO_KG : num
}

export function resolveHierarchyDetails(item) {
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

export function toDateInputValue(rawDate) {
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

export function getHarvestPriorityInfo(harvestDate, stock) {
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