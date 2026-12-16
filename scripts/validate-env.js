/**
 * Environment validation script for ASA project
 * Usage: node scripts/validate-env.js
 * 
 * Validates that all required environment variables are set
 * and provides sensible defaults where appropriate.
 */

const { existsSync, readFileSync } = require('fs');
const { join } = require('path');

const PROJECT_ROOT = 'D:\\project_task';
const ENV_FILE = join(PROJECT_ROOT, '.env');
const EXAMPLE_ENV_FILE = join(PROJECT_ROOT, '.env.example');

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const content = readFileSync(filePath, 'utf-8');
  const env = {};
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...valueParts] = trimmed.split('=');
      env[key.trim()] = valueParts.join('=').trim();
    }
  });
  return env;
}

function validate() {
  console.log('🔐 Validating environment variables...\n');

  const env = loadEnvFile(ENV_FILE);
  const exampleEnv = loadEnvFile(EXAMPLE_ENV_FILE);

  const required = [
    { name: 'DATABASE_URL', desc: 'Database connection URL' },
    { name: 'GROQ_API_KEY', desc: 'Groq API key for AI services' },
  ];

  const optionalWithDefaults = {
    NODE_ENV: 'development',
    PORT_API: '5000',
    PORT_WEB: '3000',
  };

  let hasErrors = false;

  // Check required variables
  for (const { name, desc } of required) {
    if (!env[name]) {
      console.error(`❌ Missing required: ${name} (${desc})`);
      hasErrors = true;
    } else {
      console.log(`✅ ${name} - set`);
    }
  }

  // Check optional variables with defaults
  for (const [name, defaultValue] of Object.entries(optionalWithDefaults)) {
    if (!env[name]) {
      console.log(`⚠️  ${name} not set, using default: ${defaultValue}`);
      env[name] = defaultValue;
    } else {
      console.log(`✅ ${name} - ${env[name]}`);
    }
  }

  // Warn about missing Groq key in production
  if (env.NODE_ENV !== 'development' && !env.GROQ_API_KEY) {
    console.error('⚠️  WARNING: GROQ_API_KEY is required for production mode.');
  }

  console.log('');

  if (hasErrors) {
    console.log('Please fix the missing required variables above.');
    console.log(`Copy ${EXAMPLE_ENV_FILE} to .env and fill in the values.`);
    process.exit(1);
  }

  return env;
}

module.exports = { validate, loadEnvFile };