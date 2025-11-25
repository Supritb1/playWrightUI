import ExcelJS from 'exceljs';

async function checkExcel() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile('test-config-execution.xlsx');
  
  console.log('📋 TestExecution Sheet:');
  const sheet = workbook.worksheets.find(ws => ws.name.toLowerCase().replace(/[-_\s]/g, '').includes('testexecution'));
  if (sheet) {
    sheet.eachRow((row, idx) => {
      if (idx <= 2) {
        let data = '';
        row.eachCell((cell, col) => data += `Col${col}="${cell.value}" `);
        console.log(`Row${idx}: ${data}`);
      }
    });
  }
  
  console.log('\n📄 registration Sheet:');
  const regSheet = workbook.worksheets.find(ws => ws.name.toLowerCase() === 'registration');
  if (regSheet) {
    regSheet.eachRow((row, idx) => {
      if (idx <= 3) {
        let data = '';
        row.eachCell((cell, col) => data += `Col${col}="${cell.value}" `);
        console.log(`Row${idx}: ${data}`);
      }
    });
  }
}

checkExcel().catch(e => console.error(e));
