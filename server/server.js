import 'dotenv/config';
import app from './app.js';

const PORT = Number(process.env.PORT) || 5001;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(
    `DeployLens API listening on http://${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`
  );
});
