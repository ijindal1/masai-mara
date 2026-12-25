import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import {readFile} from 'node:fs/promises';
import {assets} from './tools/land-assets.mjs';

export default defineConfig({
  root: 'studio',
  base: './',
  server: {
    host: '127.0.0.1',
    fs: { strict: true, allow: [resolve('studio'), resolve('node_modules')] }
  },
  preview: {host: '127.0.0.1'},
  plugins:[{
    name:'selected-land-assets',
    apply:'build',
    async generateBundle(){
      for(const fileName of assets.map(file=>'land/'+file)){
        this.emitFile({type:'asset',fileName,source:await readFile('studio/public/'+fileName)});
      }
    }
  }],
  build: {copyPublicDir:false,outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 11500},
});
