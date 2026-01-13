import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { copyFileSync, mkdirSync } from 'fs'

export default defineConfig({
  plugins: [
    react(),
    // Custom plugin to copy extension files
    {
      name: 'copy-extension-files',
      writeBundle() {
        // Copy extension scripts from public to build
        const files = [
          'background.js',
          'content-ashby.js', 
          'content-elevenlabs.js',
          'content-universal.js'
        ]
        
        files.forEach(file => {
          try {
            copyFileSync(
              resolve(__dirname, 'public', file),
              resolve(__dirname, 'build', file)
            )
            console.log(`Copied ${file}`)
          } catch (err) {
            console.warn(`Could not copy ${file}:`, err.message)
          }
        })
      }
    }
  ],
  build: {
    outDir: 'build',
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'index.html'),
      },
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]'
      }
    },
    target: 'esnext',
    minify: false, // Keep false for easier debugging
  },
  define: {
    global: 'globalThis',
  },
  publicDir: 'public', // This copies manifest.json, icons, and extension scripts
})