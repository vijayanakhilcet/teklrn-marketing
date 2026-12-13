export default function ProfileHeader() {
  return (
    <div className="relative mb-12">
      <div className="h-40 sm:h-56 w-full rounded-2xl overflow-hidden border border-white/10">
        <svg
          viewBox="0 0 1200 400"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Teklrn Social cover"
        >
          <defs>
            <linearGradient id="ph" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3b82f6" />
              <stop offset="1" stopColor="#9b72f2" />
            </linearGradient>
          </defs>
          <rect width="1200" height="400" fill="url(#ph)" />
          <circle cx="180" cy="80" r="160" fill="#ffffff" opacity="0.08" />
          <circle cx="1050" cy="340" r="200" fill="#ffffff" opacity="0.08" />

          {/* Person: shoulders + neck + head (face and shoulders only) */}
          <g>
            <ellipse cx="880" cy="430" rx="260" ry="190" fill="#0b0b0d" opacity="0.85" />
            <rect x="840" y="250" width="80" height="90" rx="30" fill="#0b0b0d" opacity="0.85" />
            <circle cx="880" cy="190" r="95" fill="#0b0b0d" opacity="0.9" />
          </g>

          <text
            x="70"
            y="230"
            font-family="Segoe UI, Arial, sans-serif"
            font-size="120"
            font-weight="800"
            fill="#ffffff"
            letter-spacing="-2"
          >
            teklrn
          </text>
        </svg>
      </div>

      {/* Teklrn icon avatar overlapping the banner */}
      <div className="absolute -bottom-8 left-6 w-20 h-20 rounded-full bg-white p-1 shadow-lg">
        <img src="/2.2.png" alt="Teklrn" className="w-full h-full object-contain rounded-full p-[10%]" />
      </div>
    </div>
  );
}