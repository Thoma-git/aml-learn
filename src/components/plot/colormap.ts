import { interpolateRgbBasis } from 'd3-interpolate';

/** Sequential map for non-negative values (design rule 1). */
export const viridis = interpolateRgbBasis(['#440154', '#482777', '#3f4a8a', '#31678e', '#26838f', '#1f9d8a', '#6cce5a', '#b6de2b', '#fee825']);
/** Diverging map for signed values, centred at 0: negative red, positive blue. */
export const rdbu = interpolateRgbBasis(['#b2182b', '#d6604d', '#f4a582', '#fddbc7', '#f7f7f7', '#d1e5f0', '#92c5de', '#4393c3', '#2166ac']);
