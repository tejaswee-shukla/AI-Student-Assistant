/**
 * Cleanup temporary files from opencode sessions
 * This helps free up disk space that's preventing pnpm from working
 */

const fs = require('fs');
const path = require('path');

function cleanupTempDir(tempDir, maxAgeDays = 7) {
  if (!fs.existsSync(tempDir)) return 0;

  const now = Date.now();
  let deleted = 0;

  const files = fs.readdirSync(tempDir, { recursive: true });
  for (const file of files) {
    if (file.endsWith('.out')) {
      const filePath = path.join(tempDir, file);
      try {
        const stat = fs.statSync(filePath);
        const ageHours = (now - stat.mtimeMs) / 36e5;
        if (ageHours > maxAgeDays * 24) {
          fs.unlinkSync(filePath);
          deleted++;
        }
      } catch (e) {}
    }
  }
  return deleted;
}

const tempDirs = [
  'C:\\Users\\Admin\\AppData\\Local\\Temp\\opencode',
  'C:\\Users\\Admin\\.local\\share\\opencode\\shell'
];

let totalDeleted = 0;
for (const tempDir of tempDirs) {
  totalDeleted += cleanupTempDir(tempDir);
}

console.log(`Freed up ${totalDeleted} temporary files`);
process.exit(0);