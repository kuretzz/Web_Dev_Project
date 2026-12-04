import api from './axios'

const TOKEN_KEY = 'agrikonek_token'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  }
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY)
}

function unwrapData(res) {
  const payload = res?.data
  if (payload && typeof payload === 'object' && 'data' in payload && !Array.isArray(payload)) {
    return payload.data
  }
  return payload
}

function formatApiError(err, fallbackMessage) {
  const serverMessage =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallbackMessage
  return new Error(serverMessage)
}

export async function fetchMe() {
  try {
    const res = await api.get('/auth/me')
    const data = unwrapData(res)
    return data?.user ? data : { user: data }
  } catch (err) {
    throw formatApiError(err, 'Failed to fetch current user')
  }
}

export async function loginUser(credentials) {
  try {
    const res = await api.post('/auth/login', credentials)
    const data = unwrapData(res)
    if (data?.token) {
      setStoredToken(data.token)
    }
    return data
  } catch (err) {
    throw formatApiError(err, 'Failed to sign in')
  }
}

export async function registerUser(payload) {
  try {
    const res = await api.post('/auth/register', payload)
    const data = unwrapData(res)
    if (data?.token) {
      setStoredToken(data.token)
    }
    return data
  } catch (err) {
    throw formatApiError(err, 'Failed to register account')
  }
}

export async function fetchProduce() {
  try {
    const res = await api.get('/produce')
    const data = unwrapData(res)
    if (Array.isArray(data)) return data
    if (Array.isArray(data?.items)) return data.items
    if (Array.isArray(data?.produce)) return data.produce
    return []
  } catch (err) {
    throw formatApiError(err, 'Failed to fetch produce')
  }
}

export async function createProduce(payload) {
  try {
    const res = await api.post('/produce', payload)
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to create produce')
  }
}

export async function updateProduce(id, payload) {
  try {
    const res = await api.put(`/produce/${id}`, payload)
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to update produce')
  }
}

export async function deleteProduce(id) {
  try {
    const res = await api.delete(`/produce/${id}`)
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to delete produce')
  }
}

export async function uploadProducePhoto(file) {
  try {
    const formData = new FormData()
    formData.append('image', file)
    const res = await api.post('/produce/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to upload produce photo')
  }
}

export async function cancelOrder(orderId) {
  try {
    const res = await api.patch(`/orders/${orderId}/cancel`)
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to cancel order')
  }
}

export async function fetchOrders() {
  try {
    const res = await api.get('/orders')
    const data = unwrapData(res)
    if (Array.isArray(data)) return data
    if (Array.isArray(data?.orders)) return data.orders
    return []
  } catch (err) {
    throw formatApiError(err, 'Failed to fetch orders')
  }
}

export async function placeOrder(payload) {
  try {
    const res = await api.post('/orders', payload)
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to place order')
  }
}

export async function updateOrderStatus(orderId, status) {
  try {
    const res = await api.patch(`/orders/${orderId}/status`, { status })
    return unwrapData(res)
  } catch (err) {
    throw formatApiError(err, 'Failed to update order status')
  }
}