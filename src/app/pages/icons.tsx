/** Small signs. They always stand beside words, so screen readers skip them. */
export const Camera = () => (
  <svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true">
    <path d="M9 3l2-3h6l2 3h5a4 4 0 014 4v13a4 4 0 01-4 4H4a4 4 0 01-4-4V7a4 4 0 014-4z" fill="#43102a" />
    <circle cx="14" cy="13" r="6.2" fill="#ffd23f" />
    <circle cx="14" cy="13" r="3.4" fill="#43102a" />
  </svg>
);

export const Mic = () => (
  <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true">
    <rect x="7" y="0" width="10" height="18" rx="5" fill="#fff" />
    <path d="M2 13a10 10 0 0020 0M12 23v6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);

export const Tick = () => (
  <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
    <path d="M3 10l6 6L21 3" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Play = () => (
  <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true">
    <path d="M3 1.500v21l18 -10.500z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
