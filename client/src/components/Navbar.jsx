export default function Navbar({
  activeTab,
  setActiveTab,
  currentUser,
  checkingAuth,
  isHeadAdmin,
  isStaffOrHead,
  cartCount,
  cartTotal,
  ordersCount,
  onOpenAuth,
  onOpenStaffManager,
  onLogout,
  onOpenCheckout,
  onOpenOrders,
  onOpenSummary,
}) {
  return (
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
          {currentUser && cartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCheckout}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition"
            >
              Checkout ({cartCount}) • ₱{cartTotal.toFixed(0)}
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
                  onClick={onOpenStaffManager}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#f4deb4] text-[#5c390c] border border-[#ddb772] hover:bg-[#ebd09a] transition"
                >
                  Manage Staff
                </button>
              )}

              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-[#d4c5ae] bg-[#fffdf9] text-[#4e3d2f] hover:bg-[#f6efe3] transition"
              >
                Sign Out
              </button>
            </>
          ) : (
            !checkingAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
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
            onClick={onOpenCheckout}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
              activeTab === 'checkout'
                ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
            }`}
          >
            Order Checkout{cartCount > 0 ? ` (${cartCount})` : ''}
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
            onClick={onOpenOrders}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl border transition ${
              activeTab === 'orders'
                ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                : 'bg-[#faf6ef] text-[#4b3b2d] border-[#d9cbb5] hover:bg-[#f1e8d8]'
            }`}
          >
            {isStaffOrHead ? `Orders (${ordersCount})` : `My Orders (${ordersCount})`}
          </button>
        )}

        {isStaffOrHead && (
          <button
            type="button"
            onClick={onOpenSummary}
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
  )
}