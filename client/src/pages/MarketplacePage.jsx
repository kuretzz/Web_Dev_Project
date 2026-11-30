import ProduceArtwork from '../components/ProduceArtwork'
import {
  CATEGORY_ACCENT_STYLES,
  UNIT_OPTIONS,
  convertWeightValue,
  formatWeightDisplay,
  getHarvestPriorityInfo,
  resolveHierarchyDetails,
} from '../utils/producehelpers'

export default function MarketplacePage({
  currentUser,
  checkingAuth,
  isStaffOrHead,
  inventoryStats,
  onOpenAuth,
  produceForm,
  setProduceForm,
  emptyProduceForm,
  categories,
  formTypeOptions,
  formVariantOptions,
  handleProduceChange,
  handleProduceSubmit,
  savingProduce,
  uploadingPhoto,
  uploadNotice,
  setUploadNotice,
  produceFeedback,
  setProduceFeedback,
  handlePhotoUpload,
  search,
  setSearch,
  filterPanelOpen,
  setFilterPanelOpen,
  activeFilterCount,
  selectedCategory,
  setSelectedCategory,
  selectedProduceType,
  setSelectedProduceType,
  selectedVariant,
  setSelectedVariant,
  selectedFarm,
  setSelectedFarm,
  inStockOnly,
  setInStockOnly,
  availableProduceTypes,
  availableVariants,
  availableFarms,
  lowStockOnly,
  setLowStockOnly,
  priorityQueueOnly,
  setPriorityQueueOnly,
  cart,
  cartNotice,
  setCartNotice,
  onGoToCheckout,
  loadingProduce,
  produceError,
  filteredItems,
  getDisplayUnit,
  getItemUnitMetrics,
  renderUnitToggle,
  handleEditProduce,
  handleDeleteProduce,
  onAddToCart,
}) {
  return (
    <div className="space-y-6">
      {/* Quick Metrics Row */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          isStaffOrHead ? 'sm:grid-cols-4' : 'sm:grid-cols-2'
        }`}
      >
        <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-medium text-[#6c5948]">Listed Produce</p>
          <p className="text-xl font-bold text-[#2b2118] mt-0.5">
            {inventoryStats.totalItems} items
          </p>
          <p className="text-[11px] text-[#84705e] mt-0.5">
            ~{inventoryStats.normalizedStockKg.toFixed(1)} kg total stock eq.
          </p>
        </div>

        <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
          <p className="text-xs font-medium text-[#6c5948]">Low / Out of Stock (&le;10)</p>
          <p className="text-xl font-bold text-[#9c5a20] mt-0.5">
            {inventoryStats.lowOrOutCount} items
          </p>
        </div>

        {isStaffOrHead && (
          <>
            <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
              <p className="text-xs font-medium text-[#6c5948]">Harvest Priority Queue</p>
              <p className="text-xl font-bold text-[#9e3528] mt-0.5">
                {inventoryStats.priorityQueueCount} items
              </p>
            </div>

            <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm">
              <p className="text-xs font-medium text-[#6c5948]">Estimated Inventory Value</p>
              <p className="text-xl font-bold text-[#2e633b] mt-0.5">
                ₱{inventoryStats.totalValue.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </>
        )}
      </div>

      {!checkingAuth && !currentUser && (
        <div className="bg-[#faecd6] border border-[#e3c393] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm">
          <p className="text-[#4a2f15]">
            <strong>Guest View:</strong> You can browse produce and market trends, but you need to
            sign in to add items to an order or checkout.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#8b3f23] text-[#fffaf2] hover:bg-[#713119] transition shrink-0"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {isStaffOrHead && (
        <form
          onSubmit={handleProduceSubmit}
          className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#2b2118]">
              {produceForm.id ? `Edit Produce #${produceForm.id}` : 'Add New Produce'}
            </h2>
            {produceForm.id && (
              <button
                type="button"
                onClick={() => {
                  setProduceForm(emptyProduceForm)
                  setUploadNotice('')
                  setProduceFeedback('')
                }}
                className="text-xs font-medium text-[#6c5948] hover:text-[#2b2118] underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              name="name"
              value={produceForm.name}
              onChange={handleProduceChange}
              placeholder="Produce name (e.g. Violet Talong)"
              required
              className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
            />

            <select
              name="category"
              value={produceForm.category}
              onChange={handleProduceChange}
              required
              className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
            >
              {categories
                .filter((c) => c !== 'All')
                .map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
            </select>

            <div className="flex flex-col">
              <input
                type="text"
                name="produce_type"
                list={`type-options-${produceForm.category}`}
                value={produceForm.produce_type}
                onChange={handleProduceChange}
                placeholder="Produce type (e.g. Talong)"
                className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />
              <datalist id={`type-options-${produceForm.category}`}>
                {formTypeOptions.map((typeOption) => (
                  <option key={typeOption} value={typeOption} />
                ))}
              </datalist>
              {formTypeOptions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 px-0.5">
                  {formTypeOptions.slice(0, 3).map((typeOption) => (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() =>
                        setProduceForm((prev) => ({
                          ...prev,
                          produce_type: typeOption,
                          variant: '',
                        }))
                      }
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f2eadc] text-[#5b4838] hover:bg-[#e8d8c0] hover:text-[#2b2118] transition"
                    >
                      {typeOption}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col">
              <input
                type="text"
                name="variant"
                list={`variant-options-${produceForm.category}-${produceForm.produce_type}`}
                value={produceForm.variant}
                onChange={handleProduceChange}
                placeholder="Specific variant (e.g. Araw-Araw)"
                className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />
              <datalist
                id={`variant-options-${produceForm.category}-${produceForm.produce_type}`}
              >
                {formVariantOptions.map((variantOption) => (
                  <option key={variantOption} value={variantOption} />
                ))}
              </datalist>
              {formVariantOptions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 px-0.5">
                  {formVariantOptions.slice(0, 3).map((variantOption) => (
                    <button
                      key={variantOption}
                      type="button"
                      onClick={() =>
                        setProduceForm((prev) => ({ ...prev, variant: variantOption }))
                      }
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#f2eadc] text-[#5b4838] hover:bg-[#e8d8c0] hover:text-[#2b2118] transition"
                    >
                      {variantOption}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <input
              type="text"
              name="farm_or_coop"
              value={produceForm.farm_or_coop}
              onChange={handleProduceChange}
              placeholder="Farm or co-op name"
              required
              className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
            />

            <input
              type="number"
              step="0.01"
              min="0.01"
              name="price"
              value={produceForm.price}
              onChange={handleProduceChange}
              placeholder="Price (₱)"
              required
              className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
            />

            {/* Available Stock type-in input with side unit dropdown (auto-converts on unit switch) */}
            <div className="flex items-stretch rounded-xl border border-[#d4c5ae] bg-[#fffdf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#8b3f23]">
              <input
                type="number"
                step="any"
                min="0"
                name="stock"
                value={produceForm.stock}
                onChange={handleProduceChange}
                placeholder={`Available stock (${produceForm.unit})`}
                required
                className="w-full min-w-0 px-3 py-2 text-sm bg-transparent focus:outline-none"
              />
              <select
                name="unit"
                value={produceForm.unit}
                onChange={handleProduceChange}
                aria-label="Stock unit"
                className="px-2.5 py-2 text-xs font-bold uppercase bg-[#f5efe4] text-[#3a2c20] border-l border-[#d4c5ae] focus:outline-none cursor-pointer"
              >
                {UNIT_OPTIONS.map((unitOpt) => (
                  <option key={unitOpt} value={unitOpt}>
                    {unitOpt}
                  </option>
                ))}
              </select>
            </div>

            {/* MOQ type-in input with side unit dropdown (auto-converts on unit switch) */}
            <div className="flex items-stretch rounded-xl border border-[#d4c5ae] bg-[#fffdf9] overflow-hidden focus-within:ring-2 focus-within:ring-[#8b3f23]">
              <input
                type="number"
                step="any"
                min="0.01"
                name="min_order_qty"
                value={produceForm.min_order_qty}
                onChange={handleProduceChange}
                placeholder={`Min order qty (${produceForm.unit})`}
                required
                className="w-full min-w-0 px-3 py-2 text-sm bg-transparent focus:outline-none"
              />
              <select
                name="unit"
                value={produceForm.unit}
                onChange={handleProduceChange}
                aria-label="MOQ unit"
                className="px-2.5 py-2 text-xs font-bold uppercase bg-[#f5efe4] text-[#3a2c20] border-l border-[#d4c5ae] focus:outline-none cursor-pointer"
              >
                {UNIT_OPTIONS.map((unitOpt) => (
                  <option key={unitOpt} value={unitOpt}>
                    {unitOpt}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col">
              <input
                type="date"
                name="harvest_date"
                value={produceForm.harvest_date}
                onChange={handleProduceChange}
                title="Harvest Date (internal admin tracking)"
                className="px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23] text-[#3a2c20]"
              />
              <span className="text-[11px] text-[#84705e] mt-0.5 px-1">
                Harvest Date (admin tracking)
              </span>
            </div>

            <input
              type="text"
              name="description"
              value={produceForm.description}
              onChange={handleProduceChange}
              placeholder="Short description (optional)"
              className="sm:col-span-2 lg:col-span-3 px-3 py-2 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
            />
          </div>

          {/* Farm Seller Photo Upload & Preview */}
          <div className="bg-[#f8f3ea] border border-[#e0d3bf] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#fffdf9] border border-[#d8c9b2] flex items-center justify-center shrink-0">
                {produceForm.image_url ? (
                  <img
                    src={produceForm.image_url}
                    alt="Produce preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-semibold text-[#8a7664] text-center px-1">
                    No Photo
                  </span>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2b2118]">Farm Seller Produce Photo</p>
                <p className="text-[11px] text-[#6c5948]">
                  Upload photo from farm seller (JPG, PNG, WEBP up to 5MB) or leave blank for
                  placeholder.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#fffdf9] border border-[#d2c2aa] text-[#3a2c20] hover:bg-[#efe6d7] cursor-pointer transition">
                    {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {produceForm.image_url && (
                    <button
                      type="button"
                      onClick={() => {
                        setProduceForm((prev) => ({ ...prev, image_url: '' }))
                        setUploadNotice('Removed photo.')
                      }}
                      className="text-xs font-medium text-[#9e3528] hover:underline"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
                {uploadNotice && (
                  <p className="text-[11px] font-medium text-[#2e633b]">{uploadNotice}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-[#2e633b]">{produceFeedback}</p>
            <button
              type="submit"
              disabled={savingProduce || uploadingPhoto}
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-[#2e633b] text-[#fffaf2] hover:bg-[#234d2d] disabled:opacity-50"
            >
              {savingProduce ? 'Saving...' : produceForm.id ? 'Update Produce' : 'Add Produce'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar + Filter Button + 3-Level + Farm Filter Panel */}
      <div className="space-y-4">
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex flex-1 gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search produce, type, variant, category, or farm..."
                className="flex-1 px-4 py-2.5 text-sm bg-[#fffdf9] border border-[#d4c5ae] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
              />
              <button
                type="button"
                onClick={() => setFilterPanelOpen((prev) => !prev)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition flex items-center gap-2 shrink-0 ${
                  filterPanelOpen || activeFilterCount > 0
                    ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                    : 'bg-[#fffdf9] text-[#3a2c20] border-[#d4c5ae] hover:bg-[#f4ece0]'
                }`}
              >
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#fffaf2] text-[#7c371d] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {isStaffOrHead && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLowStockOnly((prev) => !prev)}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                    lowStockOnly
                      ? 'bg-[#9c5a20] text-[#fffaf2] border-[#9c5a20]'
                      : 'bg-[#fffdf9] text-[#7a4515] border-[#dec199] hover:bg-[#fbf1e2]'
                  }`}
                >
                  {lowStockOnly ? 'Showing Low Stock' : 'Low Stock (≤10)'}
                </button>
                <button
                  type="button"
                  onClick={() => setPriorityQueueOnly((prev) => !prev)}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-xl border transition whitespace-nowrap ${
                    priorityQueueOnly
                      ? 'bg-[#9e3528] text-[#fffaf2] border-[#9e3528]'
                      : 'bg-[#fffdf9] text-[#8b2f24] border-[#e2b6b0] hover:bg-[#fdf0ee]'
                  }`}
                >
                  {priorityQueueOnly ? 'Showing Priority Queue' : 'Priority Queue'}
                </button>
              </div>
            )}
          </div>

          {filterPanelOpen && (
            <div className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5c4a3a]">
                  Category, Produce Type, Variant &amp; Farm Filters
                </p>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All')
                      setSelectedProduceType('All')
                      setSelectedVariant('All')
                      setSelectedFarm('All')
                      setInStockOnly(false)
                    }}
                    className="text-xs font-semibold text-[#8b3f23] hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                  <span>1. Category</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => {
                      setSelectedCategory(e.target.value)
                      setSelectedProduceType('All')
                      setSelectedVariant('All')
                    }}
                    className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'All' ? 'All Categories' : cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                  <span>2. Produce Type</span>
                  <select
                    value={selectedProduceType}
                    onChange={(e) => {
                      setSelectedProduceType(e.target.value)
                      setSelectedVariant('All')
                    }}
                    className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  >
                    {availableProduceTypes.map((typeOption) => (
                      <option key={typeOption} value={typeOption}>
                        {typeOption === 'All'
                          ? selectedCategory === 'All'
                            ? 'All Produce Types'
                            : `All ${selectedCategory} Types`
                          : typeOption}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                  <span>3. Specific Variant</span>
                  <select
                    value={selectedVariant}
                    onChange={(e) => setSelectedVariant(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  >
                    {availableVariants.map((variantOption) => (
                      <option key={variantOption} value={variantOption}>
                        {variantOption === 'All'
                          ? selectedProduceType === 'All'
                            ? 'All Variants'
                            : `All ${selectedProduceType} Variants`
                          : variantOption}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[#4a392b]">
                  <span>4. Farm / Co-op</span>
                  <select
                    value={selectedFarm}
                    onChange={(e) => setSelectedFarm(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#d4c5ae] rounded-xl bg-[#fffdf9] focus:outline-none focus:ring-2 focus:ring-[#8b3f23]"
                  >
                    {availableFarms.map((farmOption) => (
                      <option key={farmOption} value={farmOption}>
                        {farmOption === 'All' ? 'All Farms & Co-ops' : farmOption}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#4a392b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="rounded border-[#c9b79c] text-[#8b3f23] focus:ring-[#8b3f23]"
                  />
                  <span>Available / In Stock only</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {cartNotice && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#ebf2e8] border border-[#bfd1b8] text-[#244a2e] text-xs font-medium">
            <span>{cartNotice}</span>
            <div className="flex items-center gap-3">
              {currentUser && cart.length > 0 && (
                <button
                  type="button"
                  onClick={onGoToCheckout}
                  className="px-3 py-1 rounded-lg bg-[#8b3f23] text-[#fffaf2] font-semibold hover:bg-[#713119] transition"
                >
                  Go to Checkout ({cart.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setCartNotice('')}
                className="text-[#2e633b] hover:text-[#193820] font-semibold"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat)
                  setSelectedProduceType('All')
                  setSelectedVariant('All')
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition ${
                  selectedCategory === cat
                    ? 'bg-[#8b3f23] text-[#fffaf2] border-[#8b3f23]'
                    : 'bg-[#fffdf9] text-[#4e3d2f] border-[#d6c6ae] hover:bg-[#f4ece0]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {loadingProduce && <p className="text-sm text-[#6c5948]">Loading produce catalog...</p>}
        {produceError && <p className="text-sm text-[#9e3528]">Error: {produceError}</p>}

        {!loadingProduce && !produceError && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.length === 0 ? (
              <div className="col-span-full bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-6 text-sm text-[#6c5948]">
                No matching produce items found.
              </div>
            ) : (
              filteredItems.map((item) => {
                const numericStock = Number(item.stock ?? 0)
                const isOutOfStock = numericStock <= 0
                const isLowStock = numericStock > 0 && numericStock <= 10
                const { produceType, variant } = resolveHierarchyDetails(item)
                const harvestInfo = isStaffOrHead
                  ? getHarvestPriorityInfo(item.harvest_date, numericStock)
                  : null
                const inCart = currentUser
                  ? cart.find((c) => c.produce.id === item.id)
                  : null
                const unitLabel = getDisplayUnit(item)
                const { minQty, maxQty, unitPrice } = getItemUnitMetrics(item, unitLabel)
                const catPillStyle =
                  CATEGORY_ACCENT_STYLES[item.category] ||
                  'bg-[#efe5d5] text-[#4c3929] border-[#d5c3a8]'

                return (
                  <div
                    key={item.id}
                    className="bg-[#fffdf9] border border-[#dfd2be] rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-[#b57b52] transition"
                  >
                    <div>
                      <ProduceArtwork item={item} />

                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full border ${catPillStyle}`}
                          >
                            {item.category}
                          </span>
                          {produceType && (
                            <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#f3ece0] text-[#4e3d2f] border border-[#d8c8b0]">
                              {produceType}
                            </span>
                          )}
                          {variant && (
                            <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#faecd6] text-[#7c371d] border border-[#e2c299]">
                              {variant}
                            </span>
                          )}
                          {harvestInfo && (
                            <span
                              className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${harvestInfo.badgeClass}`}
                            >
                              {harvestInfo.label}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#6c5948]">
                          MOQ: {formatWeightDisplay(minQty)} {unitLabel}
                        </span>
                      </div>

                      <h3 className="text-lg font-semibold text-[#2b2118] mt-2">{item.name}</h3>

                      {(item.farm_or_coop || harvestInfo?.formattedDate) && (
                        <p className="text-xs text-[#6c5948]">
                          {item.farm_or_coop && (
                            <span className="font-medium text-[#4a392b]">
                              {item.farm_or_coop}
                            </span>
                          )}
                          {item.farm_or_coop && harvestInfo?.formattedDate && (
                            <span> &bull; </span>
                          )}
                          {harvestInfo?.formattedDate && (
                            <span>Harvested {harvestInfo.formattedDate}</span>
                          )}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 mt-2.5">
                        <p className="text-base font-bold text-[#2e633b]">
                          ₱{unitPrice.toFixed(2)}{' '}
                          <span className="text-xs font-normal text-[#6c5948]">
                            / {unitLabel}
                          </span>
                        </p>
                        {renderUnitToggle(item)}
                      </div>

                      {item.description && (
                        <p className="text-xs text-[#5c4a3a] mt-2">{item.description}</p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#ede3d4] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[#5c4a3a]">
                            Stock:{' '}
                            <strong className="text-[#2b2118]">
                              {formatWeightDisplay(maxQty)} {unitLabel}
                            </strong>
                          </span>
                          {isOutOfStock && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#fae6e3] text-[#9e3528]">
                              Out of Stock
                            </span>
                          )}
                          {isLowStock && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#faecd6] text-[#9c5a20]">
                              Low Stock
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => onAddToCart(item)}
                        className="w-full py-2 text-xs font-semibold rounded-xl bg-[#3a2417] text-[#fffaf2] hover:bg-[#26160d] disabled:bg-[#d5c9b8] disabled:text-[#7c6d5d] transition"
                      >
                        {isOutOfStock
                          ? 'Out of Stock'
                          : inCart
                            ? `Add More (${formatWeightDisplay(
                                convertWeightValue(
                                  inCart.quantity,
                                  inCart.selectedUnit || inCart.produce.unit,
                                  unitLabel
                                )
                              )} ${unitLabel} in list)`
                            : 'Add to Order'}
                      </button>

                      {isStaffOrHead && (
                        <div className="flex items-center justify-end gap-3 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => handleEditProduce(item)}
                            className="font-medium text-[#8b3f23] hover:text-[#662b15]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduce(item)}
                            className="font-medium text-[#9e3528] hover:text-[#6e2118]"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </div>
  )
}