import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
 testDir:"./tests/e2e",timeout:35000,workers:1,reporter:"list",
 use:{baseURL:process.env.E2E_URL||"http://127.0.0.1:3100",trace:"retain-on-failure"},
 projects:[{name:"chromium",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["iPhone 13"],defaultBrowserType:"chromium"}}],
 webServer:process.env.E2E_URL?undefined:{command:"npm run start -- -p 3100 -H 127.0.0.1",url:"http://127.0.0.1:3100",reuseExistingServer:true,timeout:30000}
});
