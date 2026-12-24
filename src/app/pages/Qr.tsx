import { create } from 'qrcode';
import { useMemo } from 'react';

/** A QR code as one SVG path, dark on paper. */
export function Qr({ url, label }: { url: string; label: string }) {
  const { path, size } = useMemo(() => {
    const { data, size: n } = create(url, { errorCorrectionLevel: 'M' }).modules;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (data[y * n + x]) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, size: n };
  }, [url]);
  return (
    <svg className="qr" viewBox={`-3 -3 ${size + 6} ${size + 6}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-3" y="-3" width={size + 6} height={size + 6} fill="#fffaf0" rx="2" />
      <path d={path} fill="#43102a" />
    </svg>
  );
}

/** Where other phones vote on this film. */
const voteAt = (poll: string) => `${location.origin}/v/${poll}`;
export const VoteCode = ({ poll }: { poll: string }) => <Qr url={voteAt(poll)} label={`QR code for ${voteAt(poll)}`} />;
/** To be typed by hand, so the code at its end is never torn apart. */
export const VoteAddress = ({ poll }: { poll: string }) => <span className="vote-address">{location.host}<wbr /><b>/v/{poll}</b></span>;
