/**
 * Centralized configuration for Eclipse Aperture.
 */
export const CONFIG = {
  background: {
    color: '#05070d',
    starCount: 90,
  },
  eclipse: {
    baseRadiusRatio: 0.18,
    minRadius: 60,
    maxRadius: 180,
    coronaMultiplier: 2.4,
    defaultAperture: 0.35,
    oscillationSpeed: 0.6,
    colors: {
      sunCore: '#fff6d6',
      sunRim: '#ff9f1c',
      coronaInner: 'rgba(255, 190, 92, 0.55)',
      coronaOuter: 'rgba(255, 140, 40, 0)',
      moon: '#070910',
      apertureRing: 'rgba(255, 210, 140, 0.45)',
    },
  },
};
