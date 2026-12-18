const DARK_CHART_COLORS = {
  accent: '#10B981',
  accentLight: '#34D399',
  accentDeep: '#059669',
  accent2: '#38BDF8',
  grid: '#232D3B',
  axis: '#93A1B5',
  surface: '#11161E',
  surfaceRaised: '#181F2B',
  lineStrong: '#36465C',
  ink: '#F2F6FA',
  cursorBar: 'rgba(242, 246, 250, 0.05)',
};

const LIGHT_CHART_COLORS = {
  accent: '#059669',
  accentLight: '#10B981',
  accentDeep: '#047857',
  accent2: '#0284C7',
  grid: '#DCE2EA',
  axis: '#526075',
  surface: '#FFFFFF',
  surfaceRaised: '#ECEFF4',
  lineStrong: '#BEC9D8',
  ink: '#0F172A',
  cursorBar: 'rgba(15, 23, 42, 0.045)',
};

export function getChartColors(theme = 'dark') {
  return theme === 'light' ? LIGHT_CHART_COLORS : DARK_CHART_COLORS;
}

export const CHART_COLORS = DARK_CHART_COLORS;
