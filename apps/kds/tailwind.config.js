/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './src/renderer/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  // KDS usa tema escuro por padrão — não é necessário darkMode: 'class'
  // porque o fundo escuro está fixo no CSS base
  theme: {
    extend: {},
  },
  plugins: [],
}
