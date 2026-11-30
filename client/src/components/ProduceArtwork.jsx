export default function ProduceArtwork({ item, compact = false }) {
  const src = String(item?.image_url || '').trim()
  const cat = String(item?.category || 'Produce')

  if (src) {
    return (
      <div
        className={`w-full ${
          compact ? 'h-32' : 'h-40'
        } rounded-xl overflow-hidden bg-[#efe8dc] border border-[#dfd3c0] mb-3`}
      >
        <img
          src={src}
          alt={item?.name || 'Produce item'}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    )
  }

  return (
    <div
      className={`w-full ${
        compact ? 'h-32' : 'h-40'
      } rounded-xl bg-gradient-to-br from-[#f5ede0] via-[#faf6ef] to-[#e9dfd0] border border-dashed border-[#cbbba2] flex flex-col items-center justify-center gap-1.5 text-center px-3 mb-3`}
    >
      <svg
        className="w-7 h-7 text-[#9a4a2a]/80"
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
      <span className="text-[11px] font-semibold text-[#574435]">{cat} Photo Placeholder</span>
      {!compact && (
        <span className="text-[10px] text-[#7c6857] line-clamp-1">
          {item?.name || 'Farm Produce'}
        </span>
      )}
    </div>
  )
}