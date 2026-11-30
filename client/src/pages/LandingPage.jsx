import ProduceArtwork from '../components/ProduceArtwork'
import {
  CATEGORY_ACCENT_STYLES,
  formatWeightDisplay,
  resolveHierarchyDetails,
} from '../utils/producehelpers'

export default function LandingPage({
  items,
  currentUser,
  checkingAuth,
  featuredItems,
  setActiveTab,
  onOpenAuth,
  getDisplayUnit,
  getItemUnitMetrics,
  renderUnitToggle,
  onAddToCart,
}) {
  return (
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
                onClick={onOpenAuth}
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
                          onOpenAuth()
                          return
                        }
                        onAddToCart(item, { openModal: true })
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
  )
}