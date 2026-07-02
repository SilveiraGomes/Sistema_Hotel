/**
 * Tailwind CSS — configuração do apps/web
 *
 * `content`: define quais ficheiros o Tailwind analisa para remover classes
 * CSS não usadas no build final (tree-shaking de CSS). Inclui também o
 * packages/ui porque os componentes partilhados usam classes Tailwind.
 *
 * `theme.extend`: não substituímos o tema base, apenas adicionamos.
 * As cores `primary` e `secondary` são lidas de variáveis CSS (--color-*)
 * definidas em index.css, o que permite white-label por cliente sem rebuild.
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    // Componentes partilhados também usam classes Tailwind
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],

  theme: {
    extend: {
      colors: {
        // Mapeados para variáveis CSS → permite trocar cores por cliente
        // sem recompilar (só muda o CSS da configuracoes_sistema)
        primary: 'var(--color-primary)',
        secondary: 'var(--color-secondary)',
      },

      fontFamily: {
        // Sistema operativo decide a fonte — evita carregar fontes externas
        // (importante para ambiente offline de Angola)
        sans: [
          'Segoe UI',       // Windows
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
    },
  },

  plugins: [],
}
