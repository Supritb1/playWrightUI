import { setWorldConstructor, IWorldOptions, World } from "@cucumber/cucumber";
import { Page, Browser, chromium } from "playwright";
import { PageFixture } from "../../fixtures/page-fixtures";
import { loadExecutionConfig, ScenarioConfig } from "../utils/excel-config";

// Global execution config loaded once
let executionConfig: Map<string, Map<string, ScenarioConfig>> | null = null;

export async function getExecutionConfig(): Promise<Map<string, Map<string, ScenarioConfig>>> {
    if (!executionConfig) {
        executionConfig = await loadExecutionConfig();
    }
    return executionConfig;
}

export class CustomWorld extends World {
    public page!: Page;
    public browser!: Browser;
    public pages!: PageFixture;

    constructor(options: IWorldOptions) {
        super(options);
    
    }

    async init() {
        this.browser = await chromium.launch({
            headless: false,
            slowMo: 50,
            args: ['--start-maximized']
        });
        const context = await this.browser.newContext();
        this.page = await context.newPage();
        this.pages = new PageFixture(this.page);
       // await this.page.setViewportSize({ width: 1920, height: 1080 });
    }
    async close() {
        if (this.page) {
            try { await this.page.close(); } catch {}
        }
        if (this.browser) {
            try { await this.browser.close(); } catch {}
        }
    }
}

setWorldConstructor(CustomWorld);


