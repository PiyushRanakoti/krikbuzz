export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Cricket-ground palette: dark outfield, grass, pale mint page, lime boundary rope, leather red.
      colors: { pitch: '#0b3d2e', field: '#14693f', mint: '#eef5ef', rope: '#c6ff3d', gold: '#ffc933', lime: '#86c232', leather: '#b3261e', ink: '#10231a', muted: '#506358', line: '#d5e3d8' },
      fontFamily: { sans: ['Barlow', 'system-ui', 'sans-serif'], score: ['"Barlow Condensed"', 'Barlow', 'sans-serif'] }
    }
  },
  plugins: []
};
