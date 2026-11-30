import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../api/axios';

const CATEGORIES = ['Vegetables', 'Fruits', 'Grains & Staples'];
const LOCAL_TRENDS_KEY = 'agrikonek_market_trends_v1';

const ADMIN_ROLES = new Set(['head_admin', 'staff_admin', 'staff', 'admin']);

function readLocalTrends() {
  try {
    const raw = localStorage.getItem(LOCAL_TRENDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalTrends(items) {
  try {
    localStorage.setItem(LOCAL_TRENDS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function formatPeriodDisplay(periodValue) {
  const raw = String(periodValue || '').trim();
  if (!raw) return '—';
  // Match YYYY-MM-DD from <input type="date" />
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dateObj = new Date(year, month, day);
    if (!Number.isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  return raw;
}

function getPeriodTimestamp(periodValue) {
  const raw = String(periodValue || '').trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    return new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    ).getTime();
  }
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

export default function MarketTrendsTab({ user, currentUser }) {
  const activeUser = user || currentUser || null;
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProduce, setSelectedProduce] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [form, setForm] = useState({
    produce_name: '',
    category: 'Vegetables',
    period_label: '',
    avg_price: '',
    demand_volume: '',
    notes: '',
  });

  const normalizedRole = String(activeUser?.role || '').trim().toLowerCase();
  const canManageTrends = Boolean(activeUser && ADMIN_ROLES.has(normalizedRole));

  const fetchTrends = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/market-trends');
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setTrends(list);
      writeLocalTrends(list);
    } catch {
      const localList = readLocalTrends();
      setTrends(localList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrends();
  }, []);

  const produceOptions = useMemo(() => {
    const unique = Array.from(new Set(trends.map((t) => t.produce_name).filter(Boolean)));
    return unique;
  }, [trends]);

  const filteredTrends = useMemo(() => {
    const base =
      selectedProduce === 'ALL'
        ? trends
        : trends.filter((t) => t.produce_name === selectedProduce);

    // Sort chronologically when dates are present so the timeline stays ordered
    return [...base].sort((a, b) => {
      const ta = getPeriodTimestamp(a.period_label);
      const tb = getPeriodTimestamp(b.period_label);
      if (ta !== null && tb !== null) return ta - tb;
      if (ta !== null) return 1;
      if (tb !== null) return -1;
      return 0;
    });
  }, [trends, selectedProduce]);

  const chartData = useMemo(() => {
    return filteredTrends.map((item) => {
      const formattedDate = formatPeriodDisplay(item.period_label);
      return {
        name:
          selectedProduce === 'ALL'
            ? `${formattedDate} (${item.produce_name})`
            : formattedDate,
        avgPrice: Number(item.avg_price),
        demandVolume: Number(item.demand_volume),
      };
    });
  }, [filteredTrends, selectedProduce]);

  const stats = useMemo(() => {
    const trackedCount = produceOptions.length;
    const latest = filteredTrends[filteredTrends.length - 1];
    const totalDemand = filteredTrends.reduce(
      (sum, item) => sum + Number(item.demand_volume || 0),
      0
    );
    return {
      trackedCount,
      latestPrice: latest ? Number(latest.avg_price) : 0,
      latestPeriod: latest ? formatPeriodDisplay(latest.period_label) : '—',
      totalDemand,
    };
  }, [produceOptions, filteredTrends]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    setSubmitting(true);

    const payload = {
      produce_name: form.produce_name.trim(),
      category: form.category,
      period_label: form.period_label.trim(),
      avg_price: Number(form.avg_price),
      demand_volume: Number(form.demand_volume || 0),
      notes: form.notes.trim(),
      updated_by_name: activeUser?.full_name || activeUser?.name || activeUser?.role || 'Admin',
    };

    try {
      await api.post('/market-trends', payload);
      setFeedback({
        type: 'success',
        message: 'Market trend statistic published for farmers and buyers.',
      });
      await fetchTrends();
    } catch {
      const localEntry = {
        ...payload,
        id: `local-${Date.now()}`,
      };
      const nextList = [...trends, localEntry];
      setTrends(nextList);
      writeLocalTrends(nextList);
      setFeedback({
        type: 'success',
        message: 'Market trend saved locally (backend /market-trends endpoint not active).',
      });
    } finally {
      setForm({
        produce_name: '',
        category: form.category,
        period_label: '',
        avg_price: '',
        demand_volume: '',
        notes: '',
      });
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setFeedback({ type: '', message: '' });
    try {
      await api.delete(`/market-trends/${id}`);
      const nextList = trends.filter((item) => item.id !== id);
      setTrends(nextList);
      writeLocalTrends(nextList);
      setFeedback({ type: 'success', message: 'Market trend record removed.' });
    } catch {
      const nextList = trends.filter((item) => item.id !== id);
      setTrends(nextList);
      writeLocalTrends(nextList);
      setFeedback({ type: 'success', message: 'Market trend record removed.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-xs font-semibold mb-2">
            Farmer Market Intelligence
          </span>
          <h2 className="text-2xl font-bold text-stone-900">Market Price &amp; Demand History</h2>
          <p className="text-sm text-stone-600 mt-1">
            Historical price benchmarks and demand signals curated by AgriKonek administrators to guide farm planning.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="produceFilter" className="text-xs font-semibold text-stone-600">
            Produce:
          </label>
          <select
            id="produceFilter"
            value={selectedProduce}
            onChange={(e) => setSelectedProduce(e.target.value)}
            className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">All Tracked Produce</option>
            {produceOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback.message && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-stone-200 p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Tracked Crops
          </p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{stats.trackedCount}</p>
          <p className="text-xs text-stone-500 mt-1">Active produce commodities</p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Latest Avg Price
          </p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            ₱{stats.latestPrice.toFixed(2)}
          </p>
          <p className="text-xs text-stone-500 mt-1">Date: {stats.latestPeriod}</p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Recorded Demand
          </p>
          <p className="text-2xl font-bold text-stone-900 mt-1">
            {stats.totalDemand.toLocaleString()} kg
          </p>
          <p className="text-xs text-stone-500 mt-1">Cumulative logged volume</p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Data Entries
          </p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{filteredTrends.length}</p>
          <p className="text-xs text-stone-500 mt-1">Historical market snapshots</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm">
          <h3 className="text-base font-bold text-stone-900 mb-1">Average Farmgate / Market Price (₱)</h3>
          <p className="text-xs text-stone-500 mb-4">Price movement across recorded dates</p>
          <div className="h-72 w-full">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-stone-400 border border-dashed border-stone-200 rounded-xl">
                No trend data available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534e' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#57534e' }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="avgPrice"
                    name="Avg Price (₱)"
                    stroke="#047857"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#047857' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm">
          <h3 className="text-base font-bold text-stone-900 mb-1">Buyer Demand Volume (kg)</h3>
          <p className="text-xs text-stone-500 mb-4">Observed market absorption per date</p>
          <div className="h-72 w-full">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-stone-400 border border-dashed border-stone-200 rounded-xl">
                No demand data available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534e' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#57534e' }} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="demandVolume"
                    name="Demand (kg)"
                    fill="#d97706"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Admin Publish Form */}
      {canManageTrends && (
        <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-stone-900">Publish Market Trend Statistic</h3>
              <p className="text-xs text-stone-500">
                Admin &amp; Staff tool: record verified market price and demand history for farmers.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-xs font-semibold">
              Admin Editor
            </span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={form.produce_name}
              onChange={(e) => setForm({ ...form, produce_name: e.target.value })}
              placeholder="Produce name (e.g., Fresh Talong)"
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <input
              type="date"
              required
              value={form.period_label}
              onChange={(e) => setForm({ ...form, period_label: e.target.value })}
              aria-label="Record date"
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm bg-white text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.avg_price}
              onChange={(e) => setForm({ ...form, avg_price: e.target.value })}
              placeholder="Average price per kg (₱)"
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.demand_volume}
              onChange={(e) => setForm({ ...form, demand_volume: e.target.value })}
              placeholder="Demand volume (kg)"
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Market note (optional, e.g., High weekend demand)"
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold px-6 py-2.5 text-sm transition"
              >
                {submitting ? 'Publishing...' : 'Add Market Statistic'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Cards */}
      <div className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-stone-900 mb-4">Recorded Market History</h3>

        {loading ? (
          <p className="text-sm text-stone-500">Loading market history...</p>
        ) : filteredTrends.length === 0 ? (
          <p className="text-sm text-stone-500">No market trend entries recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTrends.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 flex flex-col justify-between gap-3 hover:border-emerald-300 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {item.category}
                    </span>
                    <span className="text-xs font-medium text-stone-500">
                      {formatPeriodDisplay(item.period_label)}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-stone-900">{item.produce_name}</h4>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-lg font-bold text-emerald-700">
                      ₱{Number(item.avg_price).toFixed(2)} / kg
                    </span>
                    <span className="text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                      Demand: {Number(item.demand_volume).toLocaleString()} kg
                    </span>
                  </div>
                  {item.notes && (
                    <p className="text-xs text-stone-600 mt-2">{item.notes}</p>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-200/80 flex items-center justify-between text-[11px] text-stone-500">
                  {canManageTrends ? (
                    <span>Logged by {item.updated_by_name || 'Admin'}</span>
                  ) : (
                    <span>Verified Market Record</span>
                  )}

                  {canManageTrends && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="text-red-600 hover:text-red-800 font-semibold"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}