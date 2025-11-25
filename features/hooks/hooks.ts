import { Before, After, Status, ITestCaseHookParameter, defineStep} from '@cucumber/cucumber';
import fs from 'fs';
import path from 'path';
import { CustomWorld, getExecutionConfig } from './world';
import { shouldExecuteScenario } from '../utils/excel-config';

// Store skipped scenarios to handle in After hook
const skippedScenarios = new Set<string>();

Before({timeout: 30000}, async function (this: CustomWorld, scenario: ITestCaseHookParameter) {
    // Load execution config (multi-sheet structure)
    const allConfigs = await getExecutionConfig();
    
    const featureName = scenario.gherkinDocument.feature?.name || 'Unknown';
    const scenarioName = scenario.pickle.name;
    
    // Check if scenario should execute
    const shouldExecute = shouldExecuteScenario(featureName, scenarioName, allConfigs);
    
    if (!shouldExecute) {
        console.log(`⏭️  Skipped: ${scenarioName}`);
        skippedScenarios.add(scenarioName);
        // Mark as pending to skip execution
        return 'pending';
    }
    
    await this.init();
});

After(async function (this: CustomWorld) {
  await this.close();
});

After(async function (this: CustomWorld, scenario) {
  if (scenario.result?.status === Status.FAILED && this.page) {
    const screenshotPath = path.resolve(`screenshots/${Date.now()}.png`);

    // Ensure folder exists
    fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });

    // Capture and save screenshot
    await this.page.screenshot({ path: screenshotPath, fullPage: true });

    // Attach screenshot to report (if supported by reporter)
    const imageBuffer = fs.readFileSync(screenshotPath);
    await this.attach(imageBuffer, 'image/png');
  }
});