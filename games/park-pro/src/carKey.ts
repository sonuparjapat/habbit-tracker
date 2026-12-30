/** The names of the car pictures in assets/cars. The art script and the game both use these. */
export const TAXI = '#F2C230';
/** The grey of a car that is not earned yet. */
export const LOCKED = '#3A414B';
export const carKey = (kind: string, color: string, stripe?: string) => [kind, color.slice(1), stripe?.slice(1)].filter(Boolean).join('-');
