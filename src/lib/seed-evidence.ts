// Generates lightweight, realistic SVG food inspection photo evidence for seeded complaints
// so inspectors see real visual evidence out of the box without broken external links.

export function createSeedEvidenceDataUrl(params: {
  title: string;
  subtitle: string;
  issueTag: string;
  accentColor: string;
  batchCode: string;
  timestamp: string;
}): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480" viewBox="0 0 720 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="tray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
  </defs>
  <rect width="720" height="480" fill="url(#bg)"/>
  <rect x="24" y="24" width="672" height="432" rx="18" fill="#0b1120" stroke="#334155" stroke-width="2"/>
  <!-- Simulated meal tray -->
  <rect x="85" y="105" width="550" height="270" rx="22" fill="url(#tray)" stroke="#475569" stroke-width="3"/>
  <rect x="110" y="130" width="210" height="140" rx="12" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
  <circle cx="215" cy="200" r="46" fill="#92400e" opacity="0.85"/>
  <circle cx="205" cy="192" r="18" fill="#b45309" opacity="0.9"/>
  <rect x="340" y="130" width="130" height="140" rx="12" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
  <ellipse cx="405" cy="200" rx="44" ry="34" fill="#d97706" opacity="0.7"/>
  <rect x="490" y="130" width="120" height="140" rx="12" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
  <rect x="515" y="155" width="70" height="90" rx="8" fill="#eab308" opacity="0.45"/>
  <!-- Tamper / Issue Highlight Marker -->
  <rect x="110" y="286" width="500" height="64" rx="10" fill="#090d16" stroke="${esc(params.accentColor)}" stroke-width="2" stroke-dasharray="6 4"/>
  <circle cx="144" cy="318" r="12" fill="${esc(params.accentColor)}" opacity="0.25"/>
  <circle cx="144" cy="318" r="5" fill="${esc(params.accentColor)}"/>
  <text x="170" y="314" fill="#f8fafc" font-family="monospace" font-size="15" font-weight="bold">${esc(params.issueTag)}</text>
  <text x="170" y="335" fill="#94a3b8" font-family="sans-serif" font-size="13">${esc(params.subtitle)}</text>
  <!-- Camera HUD Overlay -->
  <rect x="44" y="42" width="190" height="30" rx="6" fill="${esc(params.accentColor)}" opacity="0.18" stroke="${esc(params.accentColor)}" stroke-width="1"/>
  <text x="58" y="62" fill="${esc(params.accentColor)}" font-family="monospace" font-size="13" font-weight="bold">EVIDENCE CAPTURE</text>
  <text x="480" y="62" fill="#94a3b8" font-family="monospace" font-size="12">${esc(params.batchCode)}</text>
  <text x="44" y="425" fill="#e2e8f0" font-family="sans-serif" font-size="15" font-weight="bold">${esc(params.title)}</text>
  <text x="470" y="425" fill="#64748b" font-family="monospace" font-size="12">${esc(params.timestamp)}</text>
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
