// App name and iOS launch-screen sizes, shared by layout metadata, the
// manifest and scripts/make-icons.mjs (which reads the JSON copy below).

export const APP_NAME = "Try On";

/** What the home screen calls her: "Good afternoon, Darling". */
export const PET_NAME = "Darling";

export interface SplashScreen {
  file: string;
  w: number; // CSS device width (portrait)
  h: number; // CSS device height (portrait)
  dpr: number;
}

const sizes: Array<[number, number, number]> = [
  [440, 956, 3], // iPhone 16/17 Pro Max
  [402, 874, 3], // iPhone 16/17 Pro, 17
  [420, 912, 3], // iPhone Air
  [430, 932, 3], // iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [393, 852, 3], // iPhone 14 Pro, 15, 15 Pro, 16
  [428, 926, 3], // iPhone 12/13 Pro Max, 14 Plus
  [390, 844, 3], // iPhone 12, 13, 14, 16e
  [375, 812, 3], // iPhone X/XS/11 Pro, 12/13 mini
  [414, 896, 3], // iPhone XS Max, 11 Pro Max
  [414, 896, 2], // iPhone XR, 11
  [375, 667, 2], // iPhone SE (2nd/3rd gen), 8
];

export const SPLASH_SCREENS: SplashScreen[] = sizes.map(([w, h, dpr]) => ({
  file: `splash-${w * dpr}x${h * dpr}.png`,
  w,
  h,
  dpr,
}));
