// Muhomor — the mushroom mentor. Pure SVG so it stays sharp and themeable.
// moods: happy | talk | think | celebrate | sad | wink
let n = 0;

const MOUTHS = {
  happy: '<path d="M91 180 q9 8 18 0" stroke="#7a2b2b" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
  wink: '<path d="M91 180 q9 8 18 0" stroke="#7a2b2b" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
  talk: '<ellipse class="mouth-talk" cx="100" cy="182" rx="6" ry="5" fill="#7a2b2b"/><ellipse cx="100" cy="185" rx="3.5" ry="1.8" fill="#e9737a"/>',
  think: '<path d="M93 182 q4 -2 8 0 t7 -1" stroke="#7a2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>',
  celebrate: '<path d="M89 177 q11 16 22 0 z" fill="#7a2b2b"/><path d="M93 183 q7 5 14 0" fill="#e9737a"/>',
  sad: '<path d="M92 185 q8 -7 16 0" stroke="#7a2b2b" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
};

function eyes(mood) {
  if (mood === 'celebrate') {
    return '<path d="M78 154 q6 -7 12 0M110 154 q6 -7 12 0" stroke="#1b1b1f" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
  }
  const dy = mood === 'think' ? -3 : 0;
  const right = mood === 'wink'
    ? '<path d="M110 154 q6 4 12 0" stroke="#1b1b1f" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
    : `<circle cx="116" cy="${153 + dy}" r="4.6" fill="#1b1b1f"/><circle cx="117.6" cy="${151.4 + dy}" r="1.5" fill="#fff"/>`;
  return `<g class="blink"><circle cx="84" cy="${153 + dy}" r="4.6" fill="#1b1b1f"/><circle cx="85.6" cy="${151.4 + dy}" r="1.5" fill="#fff"/>${right}</g>`;
}

export function mascot({ mood = 'happy', size = 180, tablet = true, wave = true, float = false, cls = '', label = 'Muhomor' } = {}) {
  const u = 'mu' + (++n);
  const brows = mood === 'sad'
    ? '<path d="M73 140 q9 4 19 -1M108 139 q10 5 19 1" stroke="#8b8b98" stroke-width="5" fill="none" stroke-linecap="round"/>'
    : mood === 'think'
      ? '<path d="M73 136 q9 -9 19 -3M108 139 q10 -3 19 0" stroke="#8b8b98" stroke-width="5" fill="none" stroke-linecap="round"/>'
      : '<path d="M73 139 q9 -8 19 -2M108 137 q10 -6 19 2" stroke="#8b8b98" stroke-width="5" fill="none" stroke-linecap="round"/>';
  const extras = mood === 'celebrate'
    ? '<g><rect x="20" y="60" width="7" height="12" rx="2" fill="#f3c544" transform="rotate(-20 23 66)"/><rect x="172" y="52" width="7" height="12" rx="2" fill="#3fd08a" transform="rotate(25 175 58)"/><circle cx="182" cy="96" r="4" fill="#7ea6ff"/><circle cx="14" cy="104" r="4" fill="#f0373e"/><path d="M160 22 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#f3c544"/></g>'
    : mood === 'think'
      ? '<g fill="#d39a0b" font-family="Georgia,serif" font-weight="700"><text x="168" y="64" font-size="22">?</text><text x="182" y="44" font-size="14">?</text></g>'
      : '<g fill="#d39a0b" font-family="Georgia,serif" font-weight="700" opacity=".9"><text x="8" y="70" font-size="18">π</text><text x="176" y="44" font-size="20">Σ</text><circle cx="40" cy="28" r="2.4"/><circle cx="190" cy="92" r="2.4"/></g>';

  const tabletSvg = tablet
    ? `<g transform="rotate(-12 40 196)"><rect x="18" y="178" width="44" height="34" rx="6" fill="#1b1f2b" stroke="#5b6b8c" stroke-width="2.5"/><polyline points="25,203 34,195 41,199 54,187" fill="none" stroke="#5ad1ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M66 172 q-14 8 -22 18" stroke="#efdcb7" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="44" cy="191" r="6.5" fill="#f6e7c9" stroke="#d9c29c" stroke-width="1.5"/>`
    : '<path d="M66 172 q-12 12 -10 24" stroke="#efdcb7" stroke-width="9" fill="none" stroke-linecap="round"/>';
  const arm = `<g class="${wave ? 'arm-wave' : ''}"><path d="M134 170 q18 -6 24 -28" stroke="#efdcb7" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="158" cy="140" r="7.5" fill="#f6e7c9" stroke="#d9c29c" stroke-width="1.5"/></g>`;

  return `<svg class="mascot ${float ? 'float' : ''} ${cls}" width="${size}" height="${Math.round(size * 1.15)}" viewBox="0 0 200 230" role="img" aria-label="${label}">
  <defs>
    <radialGradient id="${u}c" cx="34%" cy="24%" r="85%"><stop offset="0" stop-color="#ff7b6b"/><stop offset=".5" stop-color="#e5262e"/><stop offset="1" stop-color="#9e1219"/></radialGradient>
    <linearGradient id="${u}s" x1="0" x2="1"><stop offset="0" stop-color="#fff6e6"/><stop offset=".7" stop-color="#f3e3c4"/><stop offset="1" stop-color="#e4cfaa"/></linearGradient>
  </defs>
  ${extras}
  <ellipse cx="100" cy="222" rx="60" ry="6" fill="#000" opacity=".13"/>
  <path d="M68 116 Q64 168 58 214 Q100 225 142 214 Q136 168 132 116 Z" fill="url(#${u}s)" stroke="#cdb58c" stroke-width="2"/>
  <path d="M64 114 h72 q-1 13 -6 16 q-6 -6 -12 0 q-6 -6 -12 0 q-6 -6 -12 0 q-6 -6 -12 0 q-6 -6 -12 0 q-5 -3 -6 -16z" fill="#fff9ef" stroke="#dcc6a0" stroke-width="1.5"/>
  <path d="M16 104 C16 46 55 12 100 12 C145 12 184 46 184 104 C184 112 178 117 170 117 L30 117 C22 117 16 112 16 104Z" fill="url(#${u}c)" stroke="#8e0f17" stroke-width="2.5"/>
  <path d="M24 111 Q100 129 176 111 Q174 121 162 123 Q100 133 38 123 Q26 121 24 111Z" fill="#f3ddb5"/>
  <path d="M46 56 C56 37 74 27 92 24" stroke="#fff" stroke-opacity=".42" stroke-width="8" fill="none" stroke-linecap="round"/>
  <g fill="#fffaf2"><ellipse cx="100" cy="34" rx="15" ry="9"/><ellipse cx="58" cy="66" rx="12" ry="9" transform="rotate(-20 58 66)"/><ellipse cx="140" cy="62" rx="12" ry="9" transform="rotate(18 140 62)"/><ellipse cx="96" cy="74" rx="10" ry="7"/><ellipse cx="36" cy="98" rx="8" ry="5.5"/><ellipse cx="70" cy="100" rx="7" ry="5"/><ellipse cx="128" cy="98" rx="8" ry="5.5"/><ellipse cx="164" cy="96" rx="7" ry="5"/></g>
  ${brows}
  <circle cx="74" cy="168" r="7" fill="#f7a9a0" opacity=".55"/><circle cx="126" cy="168" r="7" fill="#f7a9a0" opacity=".55"/>
  <g fill="#fff" fill-opacity=".25" stroke="#d39a0b" stroke-width="3.2"><circle cx="84" cy="153" r="12"/><circle cx="116" cy="153" r="12"/></g>
  <path d="M96 152 q4 -3 8 0" stroke="#d39a0b" stroke-width="3" fill="none"/>
  ${eyes(mood)}
  <path d="M80 176 q4 22 20 26 q16 -4 20 -26 q-20 8 -40 0z" fill="#f6f6f3" stroke="#cfcfca" stroke-width="1.5"/>
  <path d="M100 168 q-9 -3 -18 4 q-4 4 0 7 q9 -1 18 -6 q9 5 18 6 q4 -3 0 -7 q-9 -7 -18 -4z" fill="#fbfbf9" stroke="#cfcfca" stroke-width="1.5"/>
  <ellipse cx="100" cy="165" rx="6" ry="5" fill="#f09a8a"/>
  ${MOUTHS[mood] || MOUTHS.happy}
  ${tabletSvg}
  ${arm}
  <path d="M148 214 q2 -16 -4 -26 q10 8 10 26z M156 214 q4 -10 12 -14 q-4 8 -4 14z" fill="#35a465"/>
</svg>`;
}

// Small logo mark for nav bars / favicons
export function logoMark(size = 32) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#141416"/><path d="M8 25C8 15 15 9 24 9s16 6 16 16c0 1.6-1.2 2.6-2.8 2.6H10.8C9.2 27.6 8 26.6 8 25Z" fill="#e5262e"/><g fill="#fff"><ellipse cx="24" cy="14.5" rx="3.2" ry="2"/><ellipse cx="15.5" cy="20" rx="2.4" ry="1.8"/><ellipse cx="32.5" cy="20" rx="2.4" ry="1.8"/></g><path d="M17 28h14l-1.3 11.5a2 2 0 0 1-2 1.8h-7.4a2 2 0 0 1-2-1.8z" fill="#f6ead2"/><circle cx="21" cy="33" r="1.4" fill="#141416"/><circle cx="27" cy="33" r="1.4" fill="#141416"/></svg>`;
}

// The robot face (used on the robot screen and in previews)
export function robotFace({ mood = 'happy', cls = '' } = {}) {
  const mouth = {
    happy: '<path class="r-mouth" d="M150 150 q50 40 100 0" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/>',
    talk: '<ellipse class="r-mouth talk" cx="200" cy="160" rx="34" ry="22" fill="#fff"/>',
    think: '<path class="r-mouth" d="M160 160 h80" stroke="#fff" stroke-width="14" stroke-linecap="round"/>',
    celebrate: '<path class="r-mouth" d="M140 140 q60 70 120 0z" fill="#fff"/>',
    sad: '<path class="r-mouth" d="M155 170 q45 -34 90 0" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/>',
    wink: '<path class="r-mouth" d="M150 150 q50 40 100 0" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/>',
  }[mood] || '';
  const eyeL = mood === 'celebrate' ? '<path d="M100 100 q30 -34 60 0" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>' : '<ellipse class="r-eye" cx="130" cy="95" rx="24" ry="32" fill="#fff"/>';
  const eyeR = mood === 'celebrate' || mood === 'wink' ? '<path d="M240 100 q30 -34 60 0" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>' : '<ellipse class="r-eye" cx="270" cy="95" rx="24" ry="32" fill="#fff"/>';
  return `<svg class="robot-face mood-${mood} ${cls}" viewBox="0 0 400 220" aria-hidden="true">
    <g class="r-eyes">${eyeL}${eyeR}</g>
    <circle cx="80" cy="150" r="20" fill="#f0373e" opacity=".85"/><circle cx="320" cy="150" r="20" fill="#f0373e" opacity=".85"/>
    ${mouth}
  </svg>`;
}
