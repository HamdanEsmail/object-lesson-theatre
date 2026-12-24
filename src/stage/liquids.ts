import type { Film } from './pieces/api';

/** What a drop, a splash or a puddle is made of, read from what the thing is called: coffee is not blue. */
export interface Liquid { deep: string; plain: string; pale: string }

export const WATER: Liquid = { deep: '#2567b8', plain: '#4aa3e8', pale: '#8fd3f4' };
const LIQUIDS: [RegExp, Liquid][] = [
  [/\b(coffee|espresso|cappuccino|latte|cocoa|chocolate|cola|gravy|soy sauce|mud|muddy)\b/i, { deep: '#4f2a16', plain: '#a0623a', pale: '#c08a5c' }],
  [/\b(tea|cider|broth)\b/i, { deep: '#8f4513', plain: '#c4702a', pale: '#eab06a' }],
  [/\b(milk|cream|yoghurt|yogurt)\b/i, { deep: '#d9cdb8', plain: '#fff7e6', pale: '#ffffff' }],
  [/\b(honey|syrup|oil|oily|butter|beer|lemonade)\b/i, { deep: '#c67f0e', plain: '#f2b02c', pale: '#ffdf8a' }],
  [/\b(juice|orange squash)\b/i, { deep: '#d4660f', plain: '#f79327', pale: '#ffc878' }],
  [/\b(blood|ketchup|tomato|wine|cranberry)\b/i, { deep: '#8f1626', plain: '#cf2b3a', pale: '#f07b80' }],
];

/** What runs out of somebody, or out of a paper: a mug of coffee does not spill water. */
export const wetOf = ({ header, table }: Pick<Film, 'header' | 'table'>, id: string): string => {
  const role = header.cast.find((r) => r.id === id), body = role?.body ?? id;
  const name = table.things.find((t) => t.id === body)?.name ?? header.papers.find((p) => p.id === body.replace('paper:', ''))?.label ?? '';
  return (liquidIn(`${name} ${role?.part ?? ''}`) ?? WATER).plain;
};

/** The first of them that is named; null when it can only be water, or nobody says. */
export const liquidIn = (words: string): Liquid | null => LIQUIDS.find(([named]) => named.test(words))?.[1] ?? null;
