/** The front row on an upright phone: the rest of the kitchen has come to watch. Seen from behind, in the dark. */
const SEATS: { x: number; d: string }[] = [
  { x: 30, d: 'M-28 90V34Q-28 12 0 12Q28 12 28 34V90ZM-7 13V2H7V13ZM28 40Q50 40 48 58Q46 74 28 72V63Q38 64 38 56Q38 49 28 49Z' }, // teapot
  { x: 108, d: 'M-17 90V34Q-17 22 -8 16V-10H8V16Q17 22 17 34V90ZM-10 -16H10V-9H-10Z' }, // bottle
  { x: 172, d: 'M-27 90L-31 30H31L27 90ZM-22 30Q-24 6 -8 10Q0 -4 10 9Q25 6 22 30Z' }, // muffin
  { x: 238, d: 'M-19 90V26L0 4L19 26V90ZM-4 8V-8H12V-2H4V8Z' }, // milk carton with a straw
  { x: 300, d: 'M-6 90V44H6V90ZM-25 18Q-25 -14 0 -14Q25 -14 25 18Q25 48 0 48Q-25 48 -25 18Z' }, // spoon
  { x: 362, d: 'M-30 90V46H30V90ZM-24 46Q-26 14 0 14Q26 14 24 46ZM-5 15Q-7 4 0 4Q7 4 5 15Z' }, // sugar bowl
];

export const Audience = () => (
  <svg className="audience" viewBox="0 0 390 92" aria-hidden="true">
    {SEATS.map(({ x, d }, i) => (
      <g key={x} transform={`translate(${x} 0)`}><path d={d} fillRule="evenodd" style={{ animationDelay: `${i * -0.9}s` }} /></g>
    ))}
  </svg>
);
