const fs = require('fs');
const path = require('path');

const tempDir = 'C:\\Users\\Admin\\AppData\\Local\\Temp\\opencode';
if (fs.existsSync(tempDir)) {
  const files = fs.readdirSync(tempDir, { recursive: true });
  for (const file of files) {
    if (file.endsWith('.out') && file.startsWith('sh_')) {
      const filePath = path.join(tempDir, file);
      try {
        fs.unlinkSync(filePath);
        console.log('Deleted: ' + file);
      } catch (e) {
        console.log('Could not delete: ' + file + ' - ' + e.message);
      }
    }
  }
  try {
    fs.rmdirSync(tempDir, { recursive: true });
    console.log('Removed opencode temp dir');
  } catch (e) {
    console.log('Could not remove temp dir: ' + e.message);
  }
} else {
  console.log('Opencode temp dir does not exist');
}