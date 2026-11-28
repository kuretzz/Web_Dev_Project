import { useEffect, useState } from 'react'
import api from './api/axios'

export default function App() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/produce')
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : res.data.data || []
        setItems(data)
      })
      .catch((err) => {
        setError(err.message || 'Hindi ma-reach ang backend API')
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-stone-100 p-6">
      <div className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-xl p-6 shadow-sm">
        <h1 className="text-xl font-bold text-emerald-800">AgriKonek — API Connection Check</h1>
        <p className="text-sm text-stone-600 mt-1">
          Testing live fetch mula sa Express + MySQL (`GET /api/produce`).
        </p>

        {loading && <p className="text-sm text-stone-500 mt-4">Naglo-load ng produce items...</p>}
        {error && <p className="text-sm text-red-600 mt-4">Error: {error}</p>}

        {!loading && !error && (
          <ul className="mt-4 divide-y divide-stone-200 text-sm">
            {items.length === 0 ? (
              <li className="py-2 text-stone-500">Walang laman na produce items sa database.</li>
            ) : (
              items.map((item, idx) => (
                <li key={item.id ?? idx} className="py-2 flex justify-between">
                  <span className="font-medium text-stone-800">
                    {item.name || item.produce_name || `Item #${idx + 1}`}
                  </span>
                  <span className="text-stone-600">
                    {item.price ? `₱${item.price}` : ''}
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  )
}