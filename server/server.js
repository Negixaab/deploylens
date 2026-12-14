import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const PORT = Number(process.env.PORT) || 5001;
const HOST = '0.0.0.0';

async function start() {
  await connectDB();
  app.listen(PORT, HOST, () => {
    console.log(
      `DeployLens API listening on http://${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`
    );
  });
}

start().catch((err) => {
  console.error('Failed to start DeployLens API:', err.message);
  process.exit(1);
});
