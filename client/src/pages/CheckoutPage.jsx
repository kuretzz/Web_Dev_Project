import {
  UNIT_OPTIONS,
  convertWeightValue,
  formatWeightDisplay,
  normalizeUnit,
} from '../utils/producehelpers'

const LBS_PER_KG = 2.2046226218

function getConvertedUnitPrice(basePrice, baseUnit, targetUnit) {
  const numericPrice = Number(basePrice || 0)
  const from = normalizeUnit(baseUnit)
  const to = normalizeUnit(targetUnit)
  if (!Number.isFinite(numericPrice) || from === to) return numericPrice

  if (from === 'kg' && to === 'lbs') {
    return numericPrice / LBS_PER_KG
  }
  if (from === 'lbs' && to === 'kg') {
    return numericPrice * LBS_PER_KG
  }
  return numericPrice
}

function ProduceThumb({ imageUrl, name }) {
  const src = String(imageUrl || '').trim()
  if (src) {
    return (
      <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#efe8dc] border border-[#dfd3c0] shrink-0">
        <img
          src={src}
          alt={name || 'Produce'}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    )
  }

  return (
    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#f5ede0] via-[#faf6ef] to-[#e9dfd0] border border-dashed border-[#cbbba2] flex items-center justify-center shrink-0">
      <svg
        className="w-5 h-5 text-[#9a4a2a]/75"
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
    </div>
  )
}

export default function CheckoutPage({
  currentUser,
  cart,
  setCart,
  cartGroupedByFarm,
  cartTotal,
  deliveryFee = 0,
  grandTotal,
  setActiveTab,
  updateCartQty,
  removeFromCart,
  fulfillmentMethod,
  setFulfillmentMethod,
  buyerName,
  setBuyerName,
  buyerPhone,
  setBuyerPhone,
  deliveryAddress,
  setDeliveryAddress,
  orderNotes,
  setOrderNotes,
  handleCheckout,
  submittingOrder,
  orderMessage,
}) {
  const finalAmount = Number.isFinite(Number(grandTotal))
    ? Number(grandTotal)
    : Number(cartTotal || 0) + Number(deliveryFee || 0)

  return (
    <div className="space-y-6">
      <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ede3d4] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#2b2118]">Order Checkout</h2>
            <p className="text-xs text-[#6c5948]">
              Review items grouped by farm or co-op, adjust quantities or units (kg/lbs), and
              place your order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('marketplace')}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
          >
            &larr; Add More Produce
          </button>
        </div>

        {!currentUser ? (
          <p className="text-sm text-[#6c5948]">Please sign in to access checkout.</p>
        ) : cart.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm text-[#6c5948]">Your order list is currently empty.</p>
            <button
              type="button"
              onClick={() => setActiveTab('marketplace')}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
            >
              Browse Marketplace
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Grouped Cart Items */}
            <div className="lg:col-span-7 space-y-4">
              {cartGroupedByFarm.map((group) => (
                <div
                  key={group.farmName}
                  className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee] space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#e5d8c5] pb-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#7c371d]">
                      {group.farmName}
                    </span>
                    <span className="text-xs font-semibold text-[#4e3d2f]">
                      Farm Subtotal: ₱{group.subtotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {group.entries.map(({ produce, quantity, selectedUnit }) => {
                      const activeUnit = normalizeUnit(selectedUnit || produce.unit)
                      const convertedPrice = getConvertedUnitPrice(
                        produce.price,
                        produce.unit,
                        activeUnit
                      )
                      const minQty = convertWeightValue(
                        Number(produce.min_order_qty || 1),
                        produce.unit,
                        activeUnit
                      )
                      const maxStock = convertWeightValue(
                        Number(produce.stock ?? 0),
                        produce.unit,
                        activeUnit
                      )
                      const lineTotal = convertedPrice * Number(quantity)

                      return (
                        <div
                          key={produce.id}
                          className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf9] border border-[#e5d8c5] rounded-xl p-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ProduceThumb imageUrl={produce.image_url} name={produce.name} />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#2b2118] text-sm truncate">
                                {produce.name}
                              </p>
                              <p className="text-[#6c5948]">
                                ₱{convertedPrice.toFixed(2)} / {activeUnit} &bull; MOQ:{' '}
                                {formatWeightDisplay(minQty)} {activeUnit} &bull; Stock:{' '}
                                {formatWeightDisplay(maxStock)} {activeUnit}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="any"
                              min={minQty}
                              max={maxStock}
                              value={quantity}
                              onChange={(e) =>
                                updateCartQty(produce.id, e.target.value, activeUnit)
                              }
                              className="w-20 px-2 py-1 border border-[#d4c5ae] rounded-lg bg-[#fffdf9] text-right font-medium"
                            />
                            <select
                              value={activeUnit}
                              onChange={(e) => {
                                const nextUnit = normalizeUnit(e.target.value)
                                const convertedQty = convertWeightValue(
                                  quantity,
                                  activeUnit,
                                  nextUnit
                                )
                                setCart((prev) =>
                                  prev.map((c) =>
                                    c.produce.id === produce.id
                                      ? {
                                          ...c,
                                          selectedUnit: nextUnit,
                                          quantity: convertedQty,
                                        }
                                      : c
                                  )
                                )
                              }}
                              className="px-2 py-1 border border-[#d4c5ae] rounded-lg bg-[#f5efe4] text-xs font-bold uppercase text-[#3a2c20]"
                            >
                              {UNIT_OPTIONS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                            <span className="w-24 text-right font-bold text-[#2b2118]">
                              ₱{lineTotal.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(produce.id)}
                              className="text-[#9e3528] hover:text-[#6e2118] font-medium ml-1"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Fulfillment & Order Submission */}
            <form
              onSubmit={handleCheckout}
              className="lg:col-span-5 bg-[#f7f1e6] border border-[#dfd1bc] rounded-xl p-5 space-y-3.5 h-fit"
            >
              <h3 className="text-sm font-bold text-[#2b2118] uppercase tracking-wide">
                Fulfillment &amp; Summary
              </h3>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentMethod('delivery')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                    fulfillmentMethod === 'delivery'
                      ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                      : 'bg-[#fffdf9] text-[#4e3d2f] border-[#d4c5ae]'
                  }`}
                >
                  Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentMethod('hub_pickup')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                    fulfillmentMethod === 'hub_pickup'
                      ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                      : 'bg-[#fffdf9] text-[#4e3d2f] border-[#d4c5ae]'
                  }`}
                >
                  Hub Pickup
                </button>
              </div>

              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Buyer / recipient full name"
                required
                className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />

              <input
                type="text"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="Contact number (e.g. 09171234567)"
                required
                className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />

              {fulfillmentMethod === 'delivery' ? (
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Delivery address"
                  required
                  className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                />
              ) : (
                <div className="px-3 py-2.5 rounded-xl bg-[#e6efe3] border border-[#bdd4b7] text-xs text-[#244a2e]">
                  Pickup Location: <strong>AgriKonek Cooperative Hub (Main Drop-off)</strong>
                </div>
              )}

              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery / pickup notes (optional)"
                className="w-full px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />

              <div className="pt-2 border-t border-[#e2d6c3] space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#5b4838]">
                  <span>Produce Subtotal</span>
                  <span className="font-semibold text-[#2b2118]">
                    ₱{Number(cartTotal || 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5b4838]">
                  <span>
                    {fulfillmentMethod === 'delivery' ? 'Delivery Fee' : 'Hub Pickup Fee'}
                  </span>
                  <span
                    className={`font-semibold ${
                      Number(deliveryFee || 0) > 0 ? 'text-[#8b3f23]' : 'text-[#2e633b]'
                    }`}
                  >
                    {Number(deliveryFee || 0) > 0
                      ? `+₱${Number(deliveryFee).toFixed(2)}`
                      : 'FREE (₱0.00)'}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-[#e2d6c3] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#3a2c20]">Total Amount</span>
                  <span className="text-lg font-bold text-[#2e633b]">₱{finalAmount.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full py-2.5 text-sm font-semibold rounded-xl bg-[#2e633b] text-[#fffaf2] hover:bg-[#234d2d] disabled:opacity-50 transition"
              >
                {submittingOrder ? 'Placing Order...' : 'Place Order'}
              </button>

              {orderMessage && (
                <p className="text-xs font-medium text-[#2e633b]">{orderMessage}</p>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  )
}