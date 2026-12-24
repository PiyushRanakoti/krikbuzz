// Surface colours come from CSS variables so the dark theme can swap them.
const themed = name => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Cricket-ground palette: dark outfield, grass, pale mint page, lime boundary rope, leather red.
      colors: { card: themed('card'), heading: themed('heading'), accent: themed('accent'), pitch: '#0b3d2e', field: '#14693f', mint: themed('mint'), rope: '#c6ff3d', gold: '#ffc933', lime: '#86c232', leather: '#b3261e', ink: themed('ink'), muted: themed('muted'), line: themed('line') },
      fontFamily: { sans: ['Barlow', 'system-ui', 'sans-serif'], score: ['"Barlow Condensed"', 'Barlow', 'sans-serif'] }
    }
  },
  plugins: []
};
