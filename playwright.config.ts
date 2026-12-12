import { defineConfig } from '@playwright/test'
export default defineConfig({
 testDir:'tests',testMatch:'*.spec.ts',timeout:60_000,workers:1,
 use:{actionTimeout:8500,navigationTimeout:12000,baseURL:'http://127.0.0.1:4173',launchOptions:{args:['--enable-unsafe-swiftshader']}},
 webServer:{command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173',reuseExistingServer:true}
})

