import { STATUS_BADGE_STYLES, normalizeUnit } from '../utils/producehelpers'

function OrderItemThumb({ imageUrl, name, size = 'md' }) {
  const src = String(imageUrl || '').trim()
  const dimClass = size === 'sm' ? 'w-10 h-10' : 'w-12 h-12'

  if (src) {
    return (
      <div
        className={`${dimClass} rounded-lg overflow-hidden bg-[#efe8dc] border border-[#dfd3c0] shrink-0`}
      >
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
    <div
      className={`${dimClass} rounded-lg bg-gradient-to-br from-[#f5ede0] via-[#faf6ef] to-[#e9dfd0] border border-dashed border-[#cbbba2] flex items-center justify-center shrink-0`}
    >
      <svg
        className="w-4 h-4 text-[#9a4a2a]/75"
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

export default function OrdersPage({
  currentUser,
  isStaffOrHead,
  produceItems = [],
  orders,
  filteredOrders,
  orderStatusFilter,
  setOrderStatusFilter,
  orderStatuses,
  loadingOrders,
  ordersError,
  expandedReceiptId,
  setExpandedReceiptId,
  handleOrderStatusChange,
  handleCancelOrder,
  onRefreshOrders,
}) {
  const resolveItemImage = (entry) => {
    if (entry?.image_url) return entry.image_url
    const matched = produceItems.find(
      (p) =>
        (entry?.produce_id && Number(p.id) === Number(entry.produce_id)) ||
        String(p.name || '').trim().toLowerCase() ===
          String(entry?.produce_name || '').trim().toLowerCase()
    )
    return matched?.image_url || ''
  }

  return (
    <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#2b2118]">
          {isStaffOrHead ? 'Customer Orders' : 'My Orders'}
        </h2>
        <button
          type="button"
          onClick={onRefreshOrders}
          className="px-3 py-1.5 text-xs font-medium rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5]"
        >
          Refresh Orders
        </button>
      </div>

      {/* Order Status Filter */}
      {orders.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {['All', ...orderStatuses].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setOrderStatusFilter(status)}
              className={`px-3 py-1 text-xs font-semibold rounded-full border transition ${
                orderStatusFilter === status
                  ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                  : 'bg-[#faf6ee] text-[#4e3d2f] border-[#d6c6ae] hover:bg-[#f1e8d8]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      )}

      {loadingOrders && <p className="text-sm text-[#6c5948]">Loading orders...</p>}
      {ordersError && <p className="text-sm text-[#9e3528]">Error: {ordersError}</p>}

      {!loadingOrders && !ordersError && filteredOrders.length === 0 && (
        <p className="text-sm text-[#6c5948]">No orders match the selected filter.</p>
      )}

      <div className="space-y-3">
        {filteredOrders.map((order) => {
          const isReceiptOpen = expandedReceiptId === order.id
          const displayOrderNumber =
            !isStaffOrHead && order.customer_order_number != null
              ? order.customer_order_number
              : order.id
          const itemsList = Array.isArray(order.items) ? order.items : []
          const firstItem = itemsList[0]
          const previewImage = firstItem ? resolveItemImage(firstItem) : ''
          const badgeStyle =
            STATUS_BADGE_STYLES[order.status] ||
            'bg-[#f2eadc] text-[#4e3d2f] border-[#d6c6ae]'

          return (
            <div
              key={order.id}
              className="border border-[#e2d5c1] rounded-xl p-4 bg-[#faf6ee] space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {firstItem && (
                    <OrderItemThumb
                      imageUrl={previewImage}
                      name={firstItem.produce_name}
                      size="md"
                    />
                  )}
                  <div className="space-y-1">
                    <div>
                      <span className="font-bold text-sm text-[#2b2118]">
                        Order #{displayOrderNumber}
                      </span>
                      <span className="ml-2 text-[#6c5948]">
                        {order.buyer_name}
                        {order.buyer_phone ? ` (${order.buyer_phone})` : ''}
                      </span>
                      {isStaffOrHead && order.user_email && (
                        <span className="ml-2 text-[#84705e]">&bull; {order.user_email}</span>
                      )}
                    </div>

                    {itemsList.length > 0 && (
                      <p className="text-[#4a392b] font-medium">
                        {itemsList
                          .map(
                            (it) =>
                              `${it.produce_name} (${Number(it.quantity || 0)} ${normalizeUnit(
                                it.unit
                              )})`
                          )
                          .join(', ')}
                      </p>
                    )}

                    <div className="text-[#5c4a3a] flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Fulfillment:{' '}
                        <strong className="capitalize">
                          {order.fulfillment_method === 'hub_pickup'
                            ? 'Hub Pickup (Cooperative Hub)'
                            : `Delivery (${order.hub_or_address || order.delivery_address || 'N/A'})`}
                        </strong>
                      </span>
                      {order.notes && <span>Notes: {order.notes}</span>}
                      {order.created_at && (
                        <span>Date: {new Date(order.created_at).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-semibold border ${badgeStyle}`}
                  >
                    {order.status}
                  </span>
                  <span className="font-bold text-sm text-[#2e633b]">
                    ₱{Number(order.total_amount).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Staff / Head Admin Status Control */}
              {isStaffOrHead && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[#5c4a3a] font-medium">Update Status:</span>
                  <select
                    value={order.status}
                    onChange={(e) => handleOrderStatusChange(order.id, e.target.value)}
                    className="px-2.5 py-1 border border-[#d4c5ae] rounded-lg bg-[#fffdf9] text-xs font-medium"
                  >
                    {orderStatuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Customer Cancel Option while Pending */}
              {!isStaffOrHead &&
                currentUser &&
                order.user_id === currentUser.id &&
                order.status === 'Pending' && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(order.id)}
                      className="px-3 py-1 rounded-lg bg-rose-100/85 text-rose-900 border border-rose-300 font-semibold hover:bg-rose-200/80 transition"
                    >
                      Cancel Order
                    </button>
                  </div>
                )}

              {/* Itemized Receipt Toggle */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setExpandedReceiptId(isReceiptOpen ? null : order.id)}
                  className="text-[#8b3f23] hover:text-[#682c16] font-semibold underline"
                >
                  {isReceiptOpen
                    ? 'Hide Itemized Receipt'
                    : `View Itemized Receipt (${itemsList.length} item${
                        itemsList.length === 1 ? '' : 's'
                      })`}
                </button>
              </div>

              {isReceiptOpen && (
                <div className="mt-2 bg-[#fffdf9] border border-[#dfd2be] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#ede3d4] pb-1.5">
                    <span className="font-bold text-[#2b2118]">
                      Receipt &mdash; Order #{displayOrderNumber}
                    </span>
                    <span className="text-[#6c5948]">
                      {order.fulfillment_method === 'hub_pickup'
                        ? 'Hub Pickup'
                        : 'Home / Stall Delivery'}
                    </span>
                  </div>

                  {itemsList.length === 0 ? (
                    <p className="text-[#6c5948]">
                      No item breakdown stored for this order record.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {itemsList.map((entry, idx) => {
                        const qty = Number(entry.quantity || 0)
                        const unitPrice = Number(entry.unit_price || 0)
                        const lineSub = Number(entry.subtotal ?? entry.line_total ?? qty * unitPrice)
                        const itemUnit = normalizeUnit(entry.unit)
                        const itemImage = resolveItemImage(entry)

                        return (
                          <div
                            key={`${order.id}-${entry.produce_id || idx}`}
                            className="flex items-center justify-between gap-3 text-[#4e3d2f]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <OrderItemThumb
                                imageUrl={itemImage}
                                name={entry.produce_name}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <span className="font-semibold text-[#2b2118]">
                                  {entry.produce_name}
                                </span>
                                {entry.farm_or_coop && (
                                  <span className="text-[#6c5948]">
                                    {' '}
                                    ({entry.farm_or_coop})
                                  </span>
                                )}
                                <p className="text-[#6c5948]">
                                  {qty} {itemUnit} @ ₱{unitPrice.toFixed(2)}/{itemUnit}
                                </p>
                              </div>
                            </div>
                            <span className="font-semibold text-[#2b2118] shrink-0">
                              ₱{lineSub.toFixed(2)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#ede3d4] flex items-center justify-between font-bold text-[#2b2118]">
                    <span>Order Total</span>
                    <span className="text-[#2e633b]">
                      ₱{Number(order.total_amount).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}