const COLOURS = ['#ffb1c8', '#a8dff0', '#ffe27a', '#bfe8b4', '#e3c6f5', '#ffc896'];

/** Somebody's name on a strip of paper. The same name has the same colour everywhere. */
export function Tag({ name }: { name: string }) {
  const sum = [...name].reduce((n, letter) => n + letter.codePointAt(0)!, name.length);
  return <span className="tag" style={{ background: COLOURS[sum % COLOURS.length], rotate: `${(sum % 7) - 3}deg` }}>{name}</span>;
}
