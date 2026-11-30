import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatWeightDisplay } from '../utils/producehelpers'

export default function SummaryPage({
  isStaffOrHead,
  summaryMetrics,
  categorySalesChartData,
  topMovingProduce,
  farmSupplySummary,
  onExportCsv,
  onPrintReport,
}) {
  if (!isStaffOrHead) return null

  return (
    <div className="space-y-6">
      <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ede3d4] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#2b2118]">
              Cooperative Operations &amp; Sales Summary
            </h2>
            <p className="text-xs text-[#6c5948]">
              Consolidated overview of orders, revenue, stock health, top produce, and farm
              supply.
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={onExportCsv}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={onPrintReport}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
            >
              Print Report
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4">
            <p className="text-xs text-[#6c5948]">Active / Fulfilled Revenue</p>
            <p className="text-xl font-bold text-[#2e633b] mt-1">
              ₱
              {summaryMetrics.activeRevenue.toLocaleString('en-PH', {
                minimumFractionDigits: 2,
              })}
            </p>
            <p className="text-[11px] text-[#7c6857] mt-0.5">
              Excludes cancelled orders ({summaryMetrics.cancelledCount})
            </p>
          </div>

          <div className="bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4">
            <p className="text-xs text-[#6c5948]">Total Orders</p>
            <p className="text-xl font-bold text-[#2b2118] mt-1">
              {summaryMetrics.totalOrders}
            </p>
            <p className="text-[11px] text-[#7c6857] mt-0.5">
              {summaryMetrics.pendingCount} pending &bull; {summaryMetrics.completedCount}{' '}
              completed
            </p>
          </div>

          <div className="bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4">
            <p className="text-xs text-[#6c5948]">Catalog Stock Value</p>
            <p className="text-xl font-bold text-[#8b3f23] mt-1">
              ₱
              {summaryMetrics.inventoryValue.toLocaleString('en-PH', {
                minimumFractionDigits: 2,
              })}
            </p>
            <p className="text-[11px] text-[#7c6857] mt-0.5">
              {summaryMetrics.lowStockCount} low/out of stock (&le;10)
            </p>
          </div>

          <div className="bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4">
            <p className="text-xs text-[#6c5948]">Partner Farms / Co-ops</p>
            <p className="text-xl font-bold text-[#9c5a20] mt-1">
              {farmSupplySummary.length}
            </p>
            <p className="text-[11px] text-[#7c6857] mt-0.5">
              Across {summaryMetrics.totalListings} produce listings
            </p>
          </div>
        </div>

        {/* Category Sales Chart + Top Moving Produce */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#2b2118]">Sales by Category (₱)</h3>
            {categorySalesChartData.length === 0 ? (
              <p className="text-xs text-[#6c5948] py-8 text-center">
                No itemized order sales recorded yet.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categorySalesChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2d5c1" />
                    <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#4e3d2f' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#4e3d2f' }} />
                    <Tooltip
                      formatter={(value) => [`₱${Number(value).toFixed(2)}`, 'Sales']}
                      contentStyle={{
                        backgroundColor: '#fffdf9',
                        borderColor: '#dfd2be',
                        borderRadius: '12px',
                      }}
                    />
                    <Bar dataKey="revenue" fill="#2e633b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#2b2118]">Top Moving Produce</h3>
            {topMovingProduce.length === 0 ? (
              <p className="text-xs text-[#6c5948] py-8 text-center">
                No movement data from orders yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topMovingProduce.map((row, index) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between bg-[#fffdf9] border border-[#e5d8c5] rounded-lg px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#8b3f23] mr-2">#{index + 1}</span>
                      <span className="font-semibold text-[#2b2118]">{row.name}</span>
                      <span className="block text-[11px] text-[#6c5948] pl-5">
                        {formatWeightDisplay(row.qtyKg)} kg eq. moved
                      </span>
                    </div>
                    <span className="font-bold text-[#2e633b]">
                      ₱{row.revenue.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Farm & Co-op Supply Breakdown */}
        <div className="bg-[#faf6ee] border border-[#e2d5c1] rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#2b2118]">
            Farm &amp; Cooperative Supply Overview
          </h3>
          {farmSupplySummary.length === 0 ? (
            <p className="text-xs text-[#6c5948]">No farm listings available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#dfd2be] text-[#6c5948]">
                    <th className="py-2 pr-3 font-semibold">Farm / Co-op</th>
                    <th className="py-2 px-3 font-semibold">Listings</th>
                    <th className="py-2 px-3 font-semibold">Total Stock (kg eq.)</th>
                    <th className="py-2 pl-3 font-semibold text-right">Stock Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede3d4]">
                  {farmSupplySummary.map((farm) => (
                    <tr key={farm.farmName} className="text-[#3a2c20]">
                      <td className="py-2 pr-3 font-semibold text-[#2b2118]">
                        {farm.farmName}
                      </td>
                      <td className="py-2 px-3">{farm.listingCount}</td>
                      <td className="py-2 px-3">{formatWeightDisplay(farm.stockKg)} kg</td>
                      <td className="py-2 pl-3 text-right font-semibold text-[#2e633b]">
                        ₱{farm.stockValue.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}