import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/\/node_modules\/@lezer\/(html|css|json|javascript)\//.test(id))
            return 'template-grammars';
          if (/\/node_modules\/(handlebars|marked|dompurify|isomorphic-dompurify)\//.test(id))
            return 'resume-rendering';
        },
      },
    },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:3001' } },
});
