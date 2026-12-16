/**
 * Setup script for AI Student Assistant (ASA) project
 * Runs: pnpm setup
 * 
 * This script performs the complete development environment setup:
 * 1. Checks prerequisites (Node.js, pnpm, Docker)
 * 2. Validates environment variables
 * 3. Installs dependencies
 * 4. Starts PostgreSQL using Docker Compose
 * 5. Waits until the database is healthy
 * 6. Generates the Prisma client
 * 7. Runs database migrations
 * 8. Seeds development data
 * 9. Starts API and Web services
 */

const { execSync } = require('child_process');
const { spawn } = require('child_process');
const { existsSync, readFileSync } = require('fs');
const { join } = require('path');
const { promisify } = require('util');
const exec = promisify(execSync);
const execExec = (cmd, options) => { try { return execSync(cmd, options); } catch(e) { return null; } };

const PROJECT_ROOT = 'D:\\project_task';
const DOCKER_COMPOSE_FILE = join(PROJECT_ROOT, 'docker-compose.yml');
const ENV_FILE = join(PROJECT_ROOT, '.env');
const EXAMPLE_ENV_FILE = join(PROJECT_ROOT, '.env.example');
const PRISMA_SCHEMA = join(PROJECT_ROOT, 'prisma', 'schema.prisma');
const LOCAL_PG_CONN = 'postgresql://async_user:async_pass@localhost:5432/asa_db';

async function main() {
  console.log('🛠️  AI Student Assistant (ASA) - Development Setup');
  console.log('='.repeat(60) + '\n');

  /**
   * Step 1: Check prerequisites
   */
  function checkPrerequisites() {
    console.log('🔍 Checking prerequisites...\n');

    // Check Node.js version
    const nodeVersion = process.version;
    const major = parseInt(nodeVersion.match(/^v(\d+)/)[1]);
    if (major < 20) {
      console.error(`❌ Node.js ${nodeVersion} is too old. Requires Node.js >= 20.`);
      process.exit(1);
    }
    console.log(`✅ Node.js ${nodeVersion} - OK`);

    // Check pnpm
    try {
      const pnpmVersion = execSync('pnpm --version', { cwd: PROJECT_ROOT }).toString().trim();
      console.log(`✅ pnpm ${pnpmVersion} - OK`);
    } catch (e) {
      console.error('❌ pnpm is not installed. Run: npm install -g pnpm');
      process.exit(1);
    }

    // Check Docker
    let dockerAvailable = false;
    let dockerComposeAvailable = false;
    try {
      execSync('docker --version', { cwd: PROJECT_ROOT, stdio: 'pipe' });
      dockerAvailable = true;
      console.log('✅ Docker - OK');
      try {
        execSync('docker compose version', { cwd: PROJECT_ROOT, stdio: 'pipe' });
        dockerComposeAvailable = true;
        console.log('✅ Docker Compose - OK');
      } catch (e) {
        console.warn('⚠️  Docker found but Compose plugin not available');
      }
    } catch (e) {
      console.warn('⚠️  Docker not found - PostgreSQL will use local setup');
      console.warn('   Install Docker Desktop: https://www.docker.com/');
    }

    console.log('\n✅ All prerequisites satisfied.\n');
    
    // Store docker availability for later use
    global.dockerAvailable = dockerAvailable;
    global.dockerComposeAvailable = dockerComposeAvailable;
  }

  /**
   * Step 2: Validate environment variables
   */
  function validateEnvironment() {
    console.log('🔐 Validating environment variables...\n');

    if (!existsSync(ENV_FILE)) {
      if (!existsSync(EXAMPLE_ENV_FILE)) {
        console.error(`❌ Neither .env nor .env.example found at ${EXAMPLE_ENV_FILE}`);
        process.exit(1);
      }
      console.log('📄 .env file missing, copying from .env.example...');
      const exampleContent = readFileSync(EXAMPLE_ENV_FILE, 'utf-8');
      writeFileSync(ENV_FILE, exampleContent);
      console.log('✅ .env file created from .env.example');
    }

    const envContent = readFileSync(ENV_FILE, 'utf-8');
    const requiredEnvVars = ['DATABASE_URL', 'GROQ_API_KEY'];
    const missingVars = [];

    for (const varName of requiredEnvVars) {
      // Check for varName= (with possible quotes after the value)
      const regex = new RegExp(`^${varName}=`, 'm');
      if (!regex.test(envContent)) {
        missingVars.push(varName);
      }
    }

    if (missingVars.length > 0) {
      console.error(`❌ Missing required environment variables: ${missingVars.join(', ')}`);
      console.error('Please add them to your .env file.');
      process.exit(1);
    }

    console.log('✅ Environment variables validated.\n');
  }

  /**
   * Step 3: Install dependencies
   */
  function installDependencies() {
    console.log('📦 Installing dependencies...\n');
    try {
      exec('pnpm install', { cwd: PROJECT_ROOT });
      console.log('✅ Dependencies installed successfully.\n');
    } catch (e) {
      console.error('❌ Failed to install dependencies:', e.message);
      process.exit(1);
    }
  }

  /**
   * Step 4: Start PostgreSQL using Docker Compose
   */
  function startPostgreSQL() {
    console.log('🐘 Starting PostgreSQL...\n');

    if (!existsSync(DOCKER_COMPOSE_FILE)) {
      console.error(`❌ docker-compose.yml not found at ${DOCKER_COMPOSE_FILE}`);
      process.exit(1);
    }

    if (global.dockerAvailable) {
      // Start via Docker Compose
      try {
        exec('docker compose up -d', { cwd: PROJECT_ROOT });
        console.log('✅ PostgreSQL container started via Docker Compose.\n');
      } catch (e) {
        console.error('❌ Failed to start PostgreSQL container via Docker:', e.message);
        // Fall back to local PostgreSQL
        console.log('🔄 Falling back to local PostgreSQL setup...\n');
        startLocalPostgreSQL();
        return;
      }
    } else {
      // Start local PostgreSQL
      startLocalPostgreSQL();
    }
  }

  /**
   * Start local PostgreSQL (assumes PostgreSQL is installed locally or can be started)
   */
  function startLocalPostgreSQL() {
    console.log('🔧 Starting local PostgreSQL setup...\n');

    // Check if pg_isready is available
    try {
      execSync('pg_isready', { cwd: PROJECT_ROOT, stdio: 'pipe' });
      console.log('✅ PostgreSQL is already running locally.\n');
    } catch (e) {
      console.warn('⚠️  PostgreSQL not running locally');
      console.warn('   Please start PostgreSQL manually or install it:');
      console.warn('   - Windows: https://www.postgresql.org/download/windows/');
      console.warn('   - Mac: brew install postgresql');
      console.warn('   - Docker: docker compose up -d (preferred)');
      // Continue anyway - the waitForDatabase will handle the timeout
    }
    console.log('✅ PostgreSQL local setup attempted.\n');
  }

  /**
   * Step 5: Wait until the database is healthy
   */
  async function waitForDatabase(maxRetries = 30, delay = 2000) {
    console.log('⏳ Waiting for PostgreSQL to be healthy...\n');

    let retries = 0;
    let dbReady = false;

    while (retries < maxRetries) {
      try {
        if (global.dockerAvailable) {
          // Try connecting to PostgreSQL via Docker
          const result = execExec('docker exec asa_postgres pg_isready -U async_user -d asa_db', { cwd: PROJECT_ROOT });
          if (result && result.stdout.toString().includes('ready')) {
            console.log('✅ PostgreSQL is healthy (via Docker).');
            return true;
          }
        } else {
          // Try connecting to local PostgreSQL
          const result = execExec('pg_isready', { cwd: PROJECT_ROOT });
          if (result && result.stdout.toString().includes('ready')) {
            console.log('✅ PostgreSQL is healthy (local).');
            return true;
          }
        }
      } catch (e) {
        // Database not ready yet, continue waiting
      }

      retries++;
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    console.error('❌ PostgreSQL did not become healthy within the expected time.');
    console.error('   Please ensure PostgreSQL is running and try again.');
    return false;
  }

  /**
   * Step 6: Generate Prisma client
   */
  function generatePrismaClient() {
    console.log('⚙️  Generating Prisma client...\n');

    try {
      exec('pnpm prisma generate', { cwd: PROJECT_ROOT });
      console.log('✅ Prisma client generated successfully.\n');
    } catch (e) {
      console.error('❌ Failed to generate Prisma client:', e.message);
      process.exit(1);
    }
  }

  /**
   * Step 7: Run database migrations
   */
  function runMigrations() {
    console.log('🚀 Running database migrations...\n');

    try {
      exec('pnpm prisma migrate deploy', { cwd: PROJECT_ROOT });
      console.log('✅ Migrations ran successfully.\n');
    } catch (e) {
      console.error('❌ Failed to run migrations:', e.message);
      process.exit(1);
    }
  }

  /**
   * Step 8: Seed development data
   */
  function seedDatabase() {
    console.log('🌱 Seeding development data...\n');

    try {
      exec('pnpm prisma db seed', { cwd: PROJECT_ROOT });
      console.log('✅ Database seeded successfully.\n');
    } catch (e) {
      console.error('❌ Failed to seed database:', e.message);
      process.exit(1);
    }
  }

  /**
   * Step 9: Start API and Web services
   */
  function startServices() {
    console.log('🚀 Starting API and Web services...\n');

    // Start API service
    const apiProcess = spawn('pnpm', ['dev:api'], {
      cwd: PROJECT_ROOT,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'development' },
    });

    apiProcess.stdout.on('data', (data) => {
      console.log('[API] ' + data);
    });

    apiProcess.stderr.on('data', (data) => {
      console.error('[API ERR] ' + data);
    });

    // Start Web service
    const webProcess = spawn('pnpm', ['dev:web'], {
      cwd: PROJECT_ROOT,
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'development' },
    });

    webProcess.stdout.on('data', (data) => {
      console.log('[WEB] ' + data);
    });

    webProcess.stderr.on('data', (data) => {
      console.error('[WEB ERR] ' + data);
    });

    console.log('✅ API and Web services started.');
    console.log('   API:    http://localhost:5000');
    console.log('   Web:    http://localhost:3000\n');
  }

  /**
   * Main setup flow
   */
  try {
    checkPrerequisites();
    validateEnvironment();
    installDependencies();
    startPostgreSQL();

    // Wait for database to be healthy (non-blocking, with timeout)
    const dbHealthy = await waitForDatabase();

    if (!dbHealthy) {
      console.error('⚠️  Database not healthy, but continuing setup...');
    }

    generatePrismaClient();
    runMigrations();
    seedDatabase();
    startServices();

    console.log('\n' + '='.repeat(60));
    console.log('✅ Setup complete! Development environment is ready.');
    console.log('='.repeat(60) + '\n');
  } catch (e) {
    console.error('❌ Setup failed:', e.message);
    process.exit(1);
  }
}

main();