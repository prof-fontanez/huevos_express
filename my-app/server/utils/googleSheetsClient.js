import { google } from 'googleapis';
import { fileURLToPath } from 'url';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets.readonly'];

let auth;

// Created on first use: if the credentials are wrong, only the calendar and the
// announcements fail, not the whole server.
const getAuth = () => {
  if (process.env.NODE_ENV !== 'production') {
    const keyFile = fileURLToPath(new URL('../google-credentials.json', import.meta.url));
    return new google.auth.GoogleAuth({ keyFile, scopes: SCOPES });
  }
  let credentials;
  try {
    credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON);
  } catch {
    throw new Error('GOOGLE_CREDENTIALS_JSON is missing or is not valid JSON');
  }
  return new google.auth.GoogleAuth({ credentials, scopes: SCOPES });
};

export const getSheetsClient = async () => {
  auth ??= getAuth();
  const client = await auth.getClient();
  return google.sheets({ version: 'v4', auth: client });
};
