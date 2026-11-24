// Reads the colour tokens from css/tokens.css so the 3D scene uses the same palette.
const css = getComputedStyle(document.documentElement);
const read = name => new THREE.Color(css.getPropertyValue(name).trim());

export const C = {
  bg: read('--c-bg'),
  plate: read('--c-plate'),
  outline: read('--c-outline'),
  mountLo: read('--c-mount-lo'),
  mountHi: read('--c-mount-hi'),
  inkMute: read('--c-ink-mute'),
  primary: read('--c-primary'),
  accent: read('--c-accent'),
};

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
