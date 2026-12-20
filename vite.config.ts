import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { jobScraperPlugin } from './server/jobScraperPlugin';

export default defineConfig({
  plugins: [react(), jobScraperPlugin()],
});
