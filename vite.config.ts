import {defineConfig} from 'vite'

export default defineConfig({
  build:{
    rollupOptions:{
      output:{
        manualChunks(id){
          if(id.includes('/node_modules/react/')||id.includes('/node_modules/react-dom/')||id.includes('/node_modules/scheduler/'))return 'react'
          if(id.includes('/node_modules/katex/'))return 'katex'
          if(id.endsWith('/three/build/three.core.js'))return 'three-core'
          if(id.endsWith('/three/build/three.module.js'))return 'three-webgl'
        },
      },
    },
  },
})
