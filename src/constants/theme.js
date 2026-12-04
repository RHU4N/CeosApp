export const colors = {
  // Paleta usada pelo site Céos: o mobile preserva a mesma identidade.
  primary: '#7D5CFF',
  primaryDark: '#5A3BFD',
  primaryLight: '#A896FF',
  primarySoft: '#F1EEFF',
  nav: '#1E88E5',
  navDark: '#145D9C',
  footer: '#007BFF',
  math: '#FF6600',
  mathLight: '#FFCC00',
  physics: '#00C672',
  physicsLight: '#66FFB3',
  chemistry: '#662D91',
  chemistryLight: '#B833FF',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  white: '#FFFFFF',
  surfaceMuted: '#F5F7FA',
  surfaceTint: '#FAF7FD',
  surfaceTintLight: '#FCFBFE',
  text: '#222222',
  muted: '#666666',
  textSecondary: '#444444',
  shadowInk: '#101828',
  overlay: 'rgba(16, 24, 40, 0.45)',
  border: '#ECECEC',
  danger: '#B42318',
  dangerSoft: '#FEF3F2',
  success: '#067647',
  successSoft: '#ECFDF3',
  warningSoft: '#FFF4E5',
  mathDark: '#B54708',
  mathSoft: '#FFF1E8',
  physicsSoft: '#E8FFF3',
  chemistrySoft: '#F4ECF8',
  chemistryDark: '#4A1D68',
};

export const spacing = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 };

export const radii = { sm: 8, md: 12, lg: 16, pill: 999 };

export const areaThemes = {
  matematica: { color: colors.math, soft: colors.mathSoft, dark: colors.mathDark },
  fisica: { color: colors.physics, soft: colors.physicsSoft, dark: colors.success },
  quimica: { color: colors.chemistry, soft: colors.chemistrySoft, dark: colors.chemistryDark },
};

export function getAreaTheme(area) {
  return areaThemes[area] || { color: colors.primary, soft: colors.primarySoft, dark: colors.primaryDark };
}

export const shadow = {
  shadowColor: colors.shadowInk,
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};
