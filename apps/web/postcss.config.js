/**
 * PostCSS — pipeline de transformação CSS
 *
 * O Vite chama o PostCSS automaticamente ao processar ficheiros .css.
 * A ordem dos plugins importa:
 *  1. tailwindcss  → expande @tailwind base/components/utilities
 *  2. autoprefixer → adiciona prefixos (-webkit-, etc.) para browsers antigos
 *
 * Não é necessário mais nenhum plugin para este projecto.
 */
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
