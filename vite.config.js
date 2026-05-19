import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Split vendor bundles so browsers cache them independently.
    // Vite 8 uses rolldown which requires manualChunks as a function.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('firebase'))                             return 'vendor-firebase';
          if (id.includes('framer-motion'))                        return 'vendor-motion';
          if (id.includes('chart.js') || id.includes('react-chartjs-2')) return 'vendor-charts';
          if (id.includes('lucide-react'))                         return 'vendor-icons';
          if (id.includes('node_modules'))                         return 'vendor-react';
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
});


