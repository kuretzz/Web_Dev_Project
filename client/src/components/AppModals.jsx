import { normalizeUnit } from '../utils/producehelpers'
import AuthModal from './AuthModal'
import StaffManagerModal from './StaffManagerModal'

export default function AppModals({
  addToOrderModal,
  onCloseAddToOrder,
  onGoToCheckoutFromAdd,
  addSuccessModal,
  onCloseAddSuccess,
  editSuccessModal,
  onFinishEditing,
  onContinueEditing,
  orderSuccessModal,
  onContinueShopping,
  onViewMyOrders,
  authModalOpen,
  onCloseAuth,
  onAuthSuccess,
  staffModalOpen,
  onCloseStaffManager,
}) {
  return (
    <>
      {/* Dedicated Small Pop-Up for Add to Order */}
      {addToOrderModal.isOpen && addToOrderModal.details && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl max-w-xs w-full p-5 shadow-xl space-y-3.5">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#e6efe3] text-[#285432] border border-[#bdd4b7] font-bold text-xs shrink-0">
                ✓
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#2b2118]">Added to Order List</h3>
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
                <p className="text-[10px] text-[#9c5a20] pt-0.5">Capped at available stock.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={onCloseAddToOrder}
                className="py-1.5 px-2.5 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Keep Browsing
              </button>
              <button
                type="button"
                onClick={onGoToCheckoutFromAdd}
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
                <h3 className="text-base font-bold text-[#2b2118]">New Produce Added</h3>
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
              onClick={onCloseAddSuccess}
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
                <h3 className="text-base font-bold text-[#2b2118]">Produce Updated Successfully</h3>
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
                onClick={onFinishEditing}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Done Editing
              </button>
              <button
                type="button"
                onClick={onContinueEditing}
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
                <h3 className="text-base font-bold text-[#2b2118]">Order Placed Successfully</h3>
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
                onClick={onContinueShopping}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#d4c5ae] bg-[#faf6ee] text-[#3a2c20] hover:bg-[#efe5d5] transition"
              >
                Continue Shopping
              </button>
              <button
                type="button"
                onClick={onViewMyOrders}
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
        onClose={onCloseAuth}
        onAuthSuccess={onAuthSuccess}
      />

      <StaffManagerModal
        isOpen={staffModalOpen}
        onClose={onCloseStaffManager}
      />
    </>
  )
}