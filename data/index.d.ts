import type { Card, StudyNote, Unit } from '../js/types.js';

export const units: Unit[];
export const sharedCards: Card[];
export const stumbles: Record<string, StudyNote>;
export const bases: Record<string, string>;
export const needs: Record<string, string[]>;
