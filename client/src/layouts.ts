import type { LayoutKind, Version } from './types';

export interface LayoutMeta {
  version: Version;
  layoutKind: LayoutKind;
  shape: string;
  colourName: string;
  title: string;
  /** e.g. '■ BLUE — Glucose Alert' */
  badgeLabel: string;
  description: string;
  /** Consistent, equal-weight accessible colour tokens */
  barBg: string;
  borderColor: string;
  softBg: string;
  accentText: string;
}

export const LAYOUT_META_LIST: LayoutMeta[] = [
  {
    version: 'A',
    layoutKind: 'alert_only',
    shape: '■',
    colourName: 'BLUE',
    title: 'Glucose Alert',
    badgeLabel: '■ BLUE — Glucose Alert',
    description: 'Shows the AI alert and the glucose chart.',
    barBg: '#2563eb',
    borderColor: '#93c5fd',
    softBg: '#eff6ff',
    accentText: '#1d4ed8',
  },
  {
    version: 'B',
    layoutKind: 'alert_why',
    shape: '▲',
    colourName: 'GREEN',
    title: 'Glucose + Reasons',
    badgeLabel: '▲ GREEN — Glucose + Reasons',
    description: 'Shows the AI alert, the glucose chart, and why the AI gave this risk.',
    barBg: '#15803d',
    borderColor: '#86efac',
    softBg: '#f0fdf4',
    accentText: '#15803d',
  },
  {
    version: 'C',
    layoutKind: 'alert_why_evidence',
    shape: '◆',
    colourName: 'PURPLE',
    title: 'Glucose + Reasons + Evidence',
    badgeLabel: '◆ PURPLE — Glucose + Reasons + Evidence',
    description:
      'Shows the AI alert, the glucose chart, why the AI gave this risk, and extra evidence: usual days, track record, and what the data cannot tell.',
    barBg: '#7e22ce',
    borderColor: '#d8b4fe',
    softBg: '#faf5ff',
    accentText: '#7e22ce',
  },
];

export function getLayoutMeta(layoutKind: LayoutKind): LayoutMeta {
  return LAYOUT_META_LIST.find((m) => m.layoutKind === layoutKind) ?? LAYOUT_META_LIST[0];
}
