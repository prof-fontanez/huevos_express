import express from 'express';
import { cached } from '../utils/cached.js';
import { getSheetsClient } from '../utils/googleSheetsClient.js';
import { reportProblem } from '../utils/reportProblem.js';
import dayjs from 'dayjs';

const router = express.Router();

// A typo in the spreadsheet must not keep the server busy
const MAX_REPEATS = 1000;

const expandRecurringEvents = (event) => {
    const { date, time, activity, location, recurring, recurring_count, interval } = event;

    if (recurring !== 'Y' || !recurring_count || recurring_count <= 0 || !interval) {
        return [{ date, time, activity, location, recurring_count, interval }];
    }

    const events = [];
    let currentDate = dayjs(date);

    for (let i = 0; i < Math.min(recurring_count, MAX_REPEATS); i++) {
        events.push({
            date: currentDate.format('YYYY-MM-DD'),
            time,
            activity,
            location,
            interval,
            recurring_count: recurring_count - i,
        });

        switch (interval.toUpperCase()) {
            case 'DAILY':
                currentDate = currentDate.add(1, 'day');
                break;
            case 'WEEKLY':
                currentDate = currentDate.add(1, 'week');
                break;
            case 'MONTHLY':
                currentDate = currentDate.add(1, 'month');
                break;
            default:
                i = recurring_count;
        }
    }

    return events;
};

// Google Sheets is read once a minute at most
const getEvents = cached(60 * 1000, async () => {
    const sheets = await getSheetsClient();

    const spreadsheetId = '1_mHzDxZghiIUDjPw1MIBu9VbZE0qj9nPm7aiUMjCagg';
    const range = 'eventos!A2:G';

    const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
    });

    const rows = response.data.values || [];

    return rows
        .filter(row => row.length >= 3)
        .flatMap(([date, time, activity = '', location, recurring = 'N', recurring_count = '0', interval = '']) => {
            return expandRecurringEvents({
                date,
                time,
                activity,
                location,
                recurring: recurring.trim().toUpperCase(),
                recurring_count: parseInt(recurring_count, 10) || 0,
                interval: interval.trim().toUpperCase(),
            });
        });
});

router.get('/', async (req, res) => {
    try {
        const events = await getEvents();

        res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.set('Pragma', 'no-cache');
        res.set('Expires', '0');
        res.set('Surrogate-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('X-Platform-Fix', 'ios');

        return res.json({ events });

    } catch (error) {
        reportProblem('Could not read the calendar', error);
        res.status(500).json({ events: [] });
    }
});

export default router;