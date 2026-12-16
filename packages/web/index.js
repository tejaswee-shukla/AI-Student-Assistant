/**
 * Web Client for AI Student Assistant
 * Simple development web server
 */

import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = process.env.PORT_WEB || 3000;

// Serve static files from the public directory
app.use(express.static('public'));

// API proxy to the backend
app.get('/api/v1/status', (req, res) => {
  res.json({ service: 'AI Student Assistant Web', status: 'ok' });
});

// Catch-all: return index.html for client-side routing
app.get('*', (req, res) => {
  res.sendFile('index.html', { root: 'public' });
});

app.listen(port, () => {
  console.log(`🌐 Web Server running at http://localhost:${port}`);
  console.log(`🔧 NODE_ENV: ${process.env.NODE_ENV}`);
});