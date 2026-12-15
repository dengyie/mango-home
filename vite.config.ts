import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.replace(/\\/g, '/');
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('/src/components/SiteAmbientBackdrop.') ||
            id.includes('/src/components/awesome-ui/AmberEmbersBackdrop.') ||
            id.includes('/src/components/awesome-ui/PointerRipples.')
          ) {
            return 'ambient-backdrop';
          }
          if (
            id.includes('/src/lib/') ||
            id.includes('/src/layout/') ||
            id.includes('/src/components/AppErrorBoundary.') ||
            id.includes('/src/components/awesome-ui/') ||
            id.includes('/src/components/creative/ScrollChapterRail.')
          ) {
            return 'app-shared';
          }
          if (id.includes('/src/components/creative/')) {
            return 'creative-visuals';
          }
          return undefined;
        },
      },
    },
  },
});
