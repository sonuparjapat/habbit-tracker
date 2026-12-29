/** Look of Fitoga: deep night blue, big bold type, and one bright colour for each kind of training. */
import type { Section } from './trainer/moves.ts';

export const C = {
  bg: '#0D1128',
  bg2: '#1B2150',
  card: '#1C2350',
  card2: '#2A3370',
  line: 'rgba(255,255,255,0.09)',
  ink: '#FFFFFF',
  soft: '#B9C1E6',
  dark: '#0D1128', // text on bright colours
  accent: '#FF7A4D',
  accent2: '#FFB03A',
  good: '#4FE0A0',
  gold: '#FFCB4A',
  water: '#5CC4FF',
};
export const FONT = { black: 'Outfit_900Black', bold: 'Outfit_700Bold', semi: 'Outfit_600SemiBold', body: 'Outfit_500Medium' };
export const CONFETTI = ['#FF7A4D', '#FFCB4A', '#4FE0A0', '#5CC4FF', '#B08CFF', '#FFFFFF'];

/** Colour pair, icon and name for each kind of training. */
export const KIND: Record<Section | 'food' | 'breathe', { name: string; from: string; to: string; icon: string }> = {
  home: { name: 'Home', from: '#FF7A4D', to: '#FFB03A', icon: 'home-variant' },
  gym: { name: 'Gym', from: '#5B9BFF', to: '#6FE0FF', icon: 'dumbbell' },
  yoga: { name: 'Yoga', from: '#B08CFF', to: '#FF9BD2', icon: 'meditation' },
  stretch: { name: 'Stretch', from: '#2BD4B5', to: '#A6F08A', icon: 'human-handsup' },
  food: { name: 'Food', from: '#57CF7C', to: '#C6E84F', icon: 'food-apple' },
  breathe: { name: 'Breathe', from: '#5CC4FF', to: '#A9B8FF', icon: 'weather-windy' },
};
