import ExcelJS from 'exceljs';
import path from 'path';

export interface ScenarioConfig {
    name: string;
    enabled: boolean;
}

/**
 * Load feature and scenario configuration from Excel file
 * 
 * Structure:
 * - TestExecution sheet: Lists features with Execution_Flag (true/false)
 * - Feature-specific sheets: One sheet per feature, contains scenario names with enabled/disabled status
 * 
 * Returns: { featureName: { scenarioName: enabled } }
 */
export async function loadExecutionConfig(): Promise<Map<string, Map<string, ScenarioConfig>>> {
    const configPath = path.resolve(__dirname, '../../test-config-execution.xlsx');
    const workbook = new ExcelJS.Workbook();
    
    try {
        await workbook.xlsx.readFile(configPath);
        
        // Find TestExecution sheet (check for various formats)
        const testExecutionSheet = workbook.worksheets.find(ws => {
            const name = ws.name.toLowerCase().replace(/[-_\s]/g, '');
            return name.includes('testexecution');
        });
        
        if (!testExecutionSheet) {
            console.error('❌ TestExecution sheet not found in Excel file');
            console.log(`   Available sheets: ${workbook.worksheets.map(ws => ws.name).join(', ')}`);
            return new Map();
        }
        
        const allFeatureConfigs = new Map<string, Map<string, ScenarioConfig>>();
        const enabledFeatures = new Set<string>();
        
        // Step 1: Read TestExecution sheet to find enabled features
        let featureNameCol = 1;
        let executionFlagCol = 4;
        
        testExecutionSheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) {
                // Detect header columns
                row.eachCell((cell, colNumber) => {
                    const header = cell.value?.toString().toLowerCase().trim() || '';
                    if (header.includes('featurename') || header === 'feature') featureNameCol = colNumber;
                    if (header.includes('execution_flag') || header === 'executionflag') executionFlagCol = colNumber;
                });
                return;
            }
            
            const featureName = row.getCell(featureNameCol).value?.toString().trim();
            const executionValue = row.getCell(executionFlagCol).value?.toString().toLowerCase().trim();
            const enabled = executionValue === 'true' || executionValue === 'yes' || executionValue === '1';
            
            if (featureName && enabled) {
                enabledFeatures.add(featureName);
            }
        });
        
        // Step 2: For each enabled feature, read its dedicated sheet for scenarios
        for (const featureName of enabledFeatures) {
            const scenarioConfig = await loadScenariosForFeature(workbook, featureName);
            allFeatureConfigs.set(featureName, scenarioConfig);
        }
        
        return allFeatureConfigs;
    } catch (error) {
        console.error(`Failed to load execution config: ${error}`);
        return new Map();
    }
}

/**
 * Load scenarios from a feature-specific sheet
 */
async function loadScenariosForFeature(
    workbook: ExcelJS.Workbook,
    featureName: string
): Promise<Map<string, ScenarioConfig>> {
    const scenarioMap = new Map<string, ScenarioConfig>();
    
    // Find sheet matching feature name (case-insensitive)
    const featureSheet = workbook.worksheets.find(ws => {
        const wsName = ws.name.toLowerCase().trim();
        const featureLower = featureName.toLowerCase().trim();
        return wsName === featureLower || wsName === featureLower.replace(/\.feature$/, '');
    });
    
    if (!featureSheet) {
        return scenarioMap;
    }
    
    let scenarioNameCol = 1;
    let enabledCol = 2;
    
    featureSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
            // Detect header columns
            row.eachCell((cell, colNumber) => {
                const header = cell.value?.toString().toLowerCase().trim() || '';
                if (header.includes('scenario')) scenarioNameCol = colNumber;
                if (header.includes('execute') || header.includes('enabled') || header.includes('enable')) enabledCol = colNumber;
            });
            return;
        }
        
        const scenarioName = row.getCell(scenarioNameCol).value?.toString().trim();
        const enabledValue = row.getCell(enabledCol).value?.toString().toLowerCase().trim();
        const enabled = enabledValue === 'true' || enabledValue === 'yes' || enabledValue === '1';
        
        if (scenarioName) {
            scenarioMap.set(scenarioName, { name: scenarioName, enabled });
        }
    });
    
    return scenarioMap;
}

/**
 * Check if scenario should execute
 * Returns true if:
 * 1. Feature is enabled in TestExecution sheet
 * 2. Scenario exists and is marked true in feature sheet, OR
 * 3. Scenario doesn't exist in feature sheet (default to true)
 */
export function shouldExecuteScenario(
    featureName: string,
    scenarioName: string,
    allConfigs: Map<string, Map<string, ScenarioConfig>>
): boolean {
    // Try to find matching feature
    let foundFeature: string | undefined;
    
    // Exact match first
    if (allConfigs.has(featureName)) {
        foundFeature = featureName;
    } else {
        // Try fuzzy match (remove extensions, normalize)
        foundFeature = Array.from(allConfigs.keys()).find(key => {
            const keyNorm = key.toLowerCase().replace(/\.feature$/, '').replace(/_/g, ' ');
            const nameNorm = featureName.toLowerCase().replace(/\.feature$/, '').replace(/_/g, ' ');
            return keyNorm === nameNorm || keyNorm.includes(nameNorm) || nameNorm.includes(keyNorm);
        });
    }
    
    if (!foundFeature) {
        return false;  // Feature not enabled in Excel, skip scenario
    }
    
    const featureScenarios = allConfigs.get(foundFeature)!;
    
    // Scenario must be explicitly listed in Excel to execute
    if (!featureScenarios.has(scenarioName)) {
        return false;  // Scenario not in Excel, skip by default
    }
    
    // Return scenario's enabled status
    return featureScenarios.get(scenarioName)!.enabled;
}
