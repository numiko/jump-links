import dts from 'vite-plugin-dts';
import path from 'path';
import eslint from 'vite-plugin-eslint';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    eslint(),
    dts({
      tsconfigPath: './tsconfig.dts.json',
      entryRoot: 'lib',
      outDir: 'dist',
      rollupTypes: true
    })
  ],
  build: {
    lib: {
      entry: path.resolve(import.meta.dirname, 'lib/jumplinks.ts'),
      name: 'jumplinks',
      fileName: (format) => `jumplinks.${format}.js`
    },
  }
});
