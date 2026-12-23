  <defs>
    <radialGradient id="ball" cx="0.36" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#fbeed0"/><stop offset="1" stop-color="#e9cf9a"/>
    </radialGradient>
    <linearGradient id="hook" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd36a"/><stop offset="1" stop-color="#e2a11b"/>
    </linearGradient>
    <clipPath id="clipBall"><circle cx="50" cy="58" r="21"/></clipPath>
  </defs>
  <!-- sombra suave -->
  <ellipse cx="52" cy="82" rx="22" ry="3.2" fill="#140e3d" opacity="0.30"/>
  <!-- hebra que sale del ovillo y se enrolla en el gancho -->
  <path d="M64 74 C80 78 84 64 74 58 C66 53 58 60 66 66" fill="none" stroke="#fbeed0" stroke-width="3.2" stroke-linecap="round"/>
  <!-- ovillo -->
  <circle cx="50" cy="58" r="21" fill="url(#ball)"/>
  <g clip-path="url(#clipBall)" fill="none" stroke="#e2a11b" stroke-width="2.4" stroke-linecap="round" opacity="0.95">
    <path d="M24 50 C38 42 56 44 74 54"/>
    <path d="M24 60 C38 52 58 54 76 64"/>
    <path d="M26 70 C40 62 58 64 74 74"/>
    <path d="M38 38 C44 50 44 66 38 80" stroke="#4a3aa8" stroke-width="2" opacity="0.55"/>
    <path d="M54 36 C60 50 60 66 54 82" stroke="#4a3aa8" stroke-width="2" opacity="0.55"/>
  </g>
  <circle cx="50" cy="58" r="21" fill="none" stroke="#c9a96a" stroke-width="1.2" opacity="0.7"/>
  <!-- gancho de crochet cruzando el ovillo -->
  <g transform="rotate(38 54 52)">
    <path d="M50.6 76 V16.5 C50.6 11 54 8.6 57.2 9.8 C59.2 10.6 59.6 12.8 58 14 L55.6 15.8 C54.9 16.3 54.2 16.8 54.2 17.8 V22 C54.2 23.4 55.4 24 57 24 V76 Z" fill="url(#hook)" stroke="#b97c0a" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M52 22 V70" stroke="#fff3c9" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
    <rect x="49.4" y="38" width="8.8" height="4.2" rx="2.1" fill="#ffd36a" stroke="#b97c0a" stroke-width="0.9"/>
  </g>
