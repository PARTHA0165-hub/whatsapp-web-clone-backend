require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectDB } = require('./utils/db');
const { handlePayloadObject } = require('./controllers/chatController');

const MONGO_URI = process.env.MONGO_URI;
const PAYLOAD_DIR = path.join(__dirname, 'payloads'); // put extracted sample JSONs here

async function processAllFiles() {
  if (!fs.existsSync(PAYLOAD_DIR)) {
    console.error('Payloads folder not found. Create backend/payloads and extract sample JSON files there.');
    process.exit(1);
  }
  await connectDB(MONGO_URI);

  const files = fs.readdirSync(PAYLOAD_DIR).filter(f => f.endsWith('.json'));
  console.log(`Found ${files.length} json files`);

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(PAYLOAD_DIR, file), 'utf8');
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        // Some files may contain multiple JSON objects or arrays — attempt to recover
        parsed = raw;
      }
      const result = await handlePayloadObject(parsed);
      console.log(file, '=>', result);
    } catch (err) {
      console.error('Error processing', file, err);
    }
  }
  console.log('Done processing payloads.');
  process.exit(0);
}

processAllFiles().catch(err => {
  console.error('Fatal error', err);
  process.exit(1);
});
