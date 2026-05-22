import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const useEmulator = env.VITE_USE_FUNCTIONS_EMULATOR !== 'false';
  const projectId = 'quizmatrix-bc2c2';

  const cloudFunctionsProxy = useEmulator
    ? {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
        rewrite: (path) =>
          `/${projectId}/us-central1${path.replace(/^\/cloud-functions/, '')}`,
      }
    : {
        target: 'https://us-central1-quizmatrix-bc2c2.cloudfunctions.net',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/cloud-functions/, ''),
      };

  return {
  plugins: [react()],
  server: {
    proxy: {
      '/cloud-functions': cloudFunctionsProxy,
    },
  },
  build: {
    // Avoid unused modulepreload link warnings when not all chunks load immediately.
    modulePreload: false,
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
};
});


