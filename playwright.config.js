import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/e2e',use:{baseURL:'http://localhost:3101',channel:process.env.BOLO_CHROME?'chrome':undefined},webServer:{command:'npm start',url:'http://localhost:3101/api/health',reuseExistingServer:false,env:{PORT:'3101',DATABASE_PATH:':memory:'}}});


