export const AV_COUNT = 15;
export const C = ['#FF5A3C', '#FFD447', '#5BC8F5', '#FF8FB1', '#3BC48A', '#B9A2FF', '#FF9F2E', '#F4F1E6', '#7FE0D0', '#E86BD0', '#A9D93B', '#8FA6FF', '#C98A5B', '#2F9AA0', '#A3ABB5'];
export const B = [
  '<circle cx="50" cy="52" r="40"/>', '<rect x="12" y="14" width="76" height="76" rx="22"/>',
  '<path d="M50 6 62 24 84 18 82 41 97 55 79 67 78 90 56 84 38 97 29 77 7 72 17 52 6 33 28 28Z"/>',
  '<path d="M50 90C10 66 6 44 12 30c8-18 30-18 38-2 8-16 30-16 38 2 6 14 2 36-38 60Z"/>',
  '<path d="M50 8c6 16 40 48 40 60 0 18-18 26-40 26S10 86 10 68C10 56 44 24 50 8Z"/>',
  '<path d="M50 10a20 20 0 0 1 30 14 20 20 0 0 1 8 32 20 20 0 0 1-16 28 20 20 0 0 1-32 6 20 20 0 0 1-28-14 20 20 0 0 1-2-32 20 20 0 0 1 12-28 20 20 0 0 1 28-6Z"/>',
  '<path d="M20 94V44a30 30 0 0 1 60 0v50l-10-9-10 9-10-9-10 9-10-9Z"/>', '<path d="M50 8 94 88a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6Z"/>',
  '<ellipse cx="50" cy="54" rx="44" ry="32"/>', '<path d="M22 34 14 8l24 14a50 50 0 0 1 24 0L86 8l-8 26a36 36 0 1 1-56 0Z"/>',
  '<path d="M30 8h40l22 24v38L70 94H30L8 70V32Z"/>', '<path d="M34 20h32v14c18 6 24 20 24 32 0 18-16 28-40 28S10 84 10 66c0-12 6-26 24-32Z"/>',
  '<path d="M50 5 95 50 50 95 5 50Z"/>', '<path d="M28 44C16 4 34-2 42 34h16C66-2 84 4 72 44c12 8 18 18 18 28 0 16-16 24-40 24S10 88 10 72c0-10 6-20 18-28Z"/>',
  '<path d="M34 8h32v24h26v36H66v26H34V68H8V32h26Z"/>'];
const eye = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const L = d => `<path d="${d}" fill="none" stroke="#1C1A17" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
export const F = [
  eye(37, 48) + eye(63, 48) + L('M36 64q14 13 28 0'), eye(36, 46) + eye(64, 46) + `<ellipse cx="50" cy="66" rx="8" ry="10"/>`,
  L('M32 50q5-7 10 0') + L('M58 50q5-7 10 0') + L('M38 62q12 12 24 0'), eye(37, 42) + L('M58 43h11') + L('M40 60q12 8 22-3'),
  eye(40, 62, 6) + eye(60, 62, 6) + L('M44 78h12'), eye(36, 48) + eye(64, 48) + L('M36 68q14-12 28 0'),
  `<circle cx="50" cy="44" r="13" fill="#fff"/>` + eye(52, 45, 6) + L('M38 68q12 8 24 0'), eye(43, 60) + eye(58, 60) + L('M42 76q8 6 16 0'),
  L('M30 46l10 5') + L('M70 46l-10 5') + eye(38, 55, 4) + eye(62, 55, 4) + L('M42 69h16'), eye(38, 56) + eye(62, 56) + L('M42 70q4 6 8 0q4 6 8 0'),
  `<rect x="26" y="40" width="21" height="15" rx="5"/><rect x="53" y="40" width="21" height="15" rx="5"/>` + L('M46 45h8') + L('M40 69q12 6 20-2'),
  eye(38, 58) + eye(62, 58) + `<path d="M38 70h24q-2 13-12 13T38 70Z"/>`,
  L('M34 46q5 7 10 0') + L('M56 46q5 7 10 0') + eye(50, 66, 6), eye(38, 62) + eye(62, 62) + L('M40 74q10 6 20 0') + `<path d="M47 77h10v6a5 5 0 0 1-10 0Z" fill="#E5383B"/>`,
  L('M32 38l11-3') + L('M57 35l11 3') + eye(38, 48) + eye(62, 48) + L('M40 64q5-6 10 0t10 0')];
export const avColor = i => C[i % AV_COUNT];
let hats = false; export const setHats = v => { hats = v; };
const HAT = '<path d="M27 15Q38-14 80-7 70 1 73 15Z" fill="#E5383B" stroke="#1C1A17" stroke-width="3.5" stroke-linejoin="round"/><rect x="21" y="9" width="58" height="12" rx="6" fill="#fff" stroke="#1C1A17" stroke-width="3.5"/><circle cx="82" cy="-5" r="7" fill="#fff" stroke="#1C1A17" stroke-width="3.5"/>';
export const avatarIn = i => `<g fill="${C[i % AV_COUNT]}" stroke="#1C1A17" stroke-width="3.5" stroke-linejoin="round">${B[i % AV_COUNT]}</g><g fill="#1C1A17">${F[i % AV_COUNT]}</g>${hats ? HAT : ''}`;
export const avatar = (i, cls = '') => `<svg class="av ${cls}" viewBox="${hats ? '-4 -16 108 118' : '-2 0 104 102'}" aria-hidden="true">${avatarIn(i)}</svg>`;
