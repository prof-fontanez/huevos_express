import express from 'express';
import { reportProblem } from '../utils/reportProblem.js';
import { cached } from '../utils/cached.js';
import { getSheetsClient } from '../utils/googleSheetsClient.js'; // shared auth logic

const router = express.Router();

// Every open page asks for these, so Google Sheets is read once a minute at most
const getMessages = cached(60 * 1000, async () => {
  const sheets = await getSheetsClient();

  const spreadsheetId = '1kxJehaZAw28GVp6RqFn_OvbJuPj3Ga_-Q4SYzCZ77lM';
  const range = 'messages!A:A';

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });

  const rows = response.data.values || [];
  return rows.flat().filter(msg => msg && msg.trim());
});

router.get('/', async (req, res) => {
  try {
    const messages = await getMessages();

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.set('Surrogate-Control', 'no-store');

    res.json({ announcements: messages });
  } catch (error) {
    reportProblem('Could not read the announcements', error);
    res.status(500).json({ announcements: [] });
  }
});

export default router;
