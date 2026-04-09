import 'dotenv/config';

// ─── Crash protection: log but don't die ───
process.on('uncaughtException', (err) => {
  console.error('⚠️  Uncaught Exception (server kept alive):', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('⚠️  Unhandled Rejection (server kept alive):', reason);
});
import cors from 'cors';
import express from 'express';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import resumeRoutes from './routes/resume.js';
import sessionRoutes from './routes/sessions.js';

const app = express();
const PORT = process.env.PORT || 5001;

app.use(
  cors({
    origin: function (origin, callback) {
      callback(null, true);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/sessions', sessionRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const isExistingPrepAIServer = async () => {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`);

    if (!response.ok) {
      return false;
    }

    const payload = await response.json();
    return payload?.status === 'ok';
  } catch {
    return false;
  }
};

const listen = () =>
  new Promise((resolve, reject) => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`PrepAI Backend running on http://0.0.0.0:${PORT}`);
      resolve(server);
    });

    // Fix for Vite proxy ECONNRESET errors (Node 18+ keep-alive timeouts)
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;

    server.on('error', reject);
  });

const start = async () => {
  try {
    if (await isExistingPrepAIServer()) {
      console.log(`PrepAI Backend is already running on http://localhost:${PORT}`);
      return;
    }

    await connectDB();
    await listen();
  } catch (error) {
    if (error.code === 'EADDRINUSE') {
      const alreadyRunning = await isExistingPrepAIServer();

      if (alreadyRunning) {
        console.log(`PrepAI Backend is already running on http://localhost:${PORT}`);
        return;
      }

      console.error(`Port ${PORT} is already in use by another process.`);
    } else {
      console.error('Failed to start PrepAI backend:', error);
    }

    process.exit(1);
  }
};

start();
