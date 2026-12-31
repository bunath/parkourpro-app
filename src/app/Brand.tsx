export function BrandMark({ large = false }: { large?: boolean }) {
  return <span className={"brand-mark" + (large ? " large-mark" : "")} aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M9 32 15 8h15l4 4-3 11-5 4H15l-1 5H9Zm8-11h8l2-8h-8l-2 8Z" fill="currentColor"/><path d="m5 32 2-8h4l-2 8H5Z" fill="currentColor"/></svg></span>;
}
export function Brand() {
  return <div className="brand"><BrandMark/><div><strong>PARKOUR<span>PRO</span></strong><small>GESTION SPORTIVE</small></div></div>;
}
export function CourseArt() {
  return <svg className="course-art" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#718094" strokeOpacity=".17" strokeWidth="1"/></pattern>
      <linearGradient id="track" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ff8b38"/><stop offset="1" stopColor="#f34b20"/></linearGradient></defs>
    <rect width="600" height="340" fill="url(#grid)"/>
    <g fill="none" stroke="#697482" strokeOpacity=".28" strokeWidth="1">
      <path d="M-20 240 158 137 365 256 583 130 650 169"/><path d="m-20 258 178-103 207 119 218-126 67 39"/>
      <path d="m-20 276 178-103 207 119 218-126 67 39"/><path d="m-20 294 178-103 207 119 218-126 67 39"/>
      <path d="m-20 312 178-103 207 119 218-126 67 39"/><path d="M20 340 520 52M65 340 565 52M110 340 610 52M155 340 655 52"/>
    </g>
    <g stroke="#707b88" strokeWidth="1.5" strokeLinejoin="round">
      <path d="m83 204 72-42 61 35-73 43Z" fill="#343b44"/><path d="m83 204 30 18 61-35-19-25Z" fill="#424c57" opacity=".8"/>
      <path d="m113 222 60-35 43 10-73 43v33l-30-17Z" fill="#242b33"/><path d="m143 240 73-43v33l-73 43Z" fill="#303842"/>
      <path d="m244 177 89-51 49 28-89 52Z" fill="#39424c"/><path d="m244 177 49 29v48l-49-29Z" fill="#242b33"/><path d="m293 206 89-52v48l-89 52Z" fill="#303842"/>
      <path d="m412 115 56-32 64 37-56 33Z" fill="#39424c"/><path d="m412 115 64 38v39l-64-37Z" fill="#242b33"/><path d="m476 153 56-33v39l-56 33Z" fill="#303842"/>
      <path d="m193 273 48-28 41 23-49 29Z" fill="#39424c"/><path d="m193 273 40 24v24l-40-23Z" fill="#242b33"/><path d="m233 297 49-29v24l-49 29Z" fill="#303842"/>
    </g>
    <path d="M38 281 124 231 167 215 240 241 300 202 344 182 396 196 479 149 554 108" fill="none" stroke="#ff6a2a" strokeOpacity=".18" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M38 281 124 231 167 215 240 241 300 202 344 182 396 196 479 149 554 108" fill="none" stroke="url(#track)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
    <g fill="#ff7131" stroke="#171a1f" strokeWidth="3"><circle cx="38" cy="281" r="7"/><circle cx="167" cy="215" r="6"/><circle cx="344" cy="182" r="6"/><circle cx="554" cy="108" r="8"/></g>
    <g fill="#a5adb7" fontSize="10" fontFamily="monospace" letterSpacing="2"><text x="20" y="306">START</text><text x="527" y="88">FINISH</text><text x="250" y="106">02</text></g>
  </svg>;
}

