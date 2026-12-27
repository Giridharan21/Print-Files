import { google } from 'googleapis';

export function isGoogleDriveConfigured(env = process.env) {
  return Boolean(
    env.GOOGLE_CLIENT_ID?.trim()
    && env.GOOGLE_CLIENT_SECRET?.trim()
    && env.GOOGLE_REFRESH_TOKEN?.trim()
    && env.GOOGLE_DRIVE_FOLDER_ID?.trim(),
  );
}

export function createGoogleDriveClient(env = process.env) {
  if (!isGoogleDriveConfigured(env)) {
    throw new Error('Google Drive OAuth is not configured.');
  }

  const auth = new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: env.GOOGLE_REFRESH_TOKEN });
  return google.drive({ version: 'v3', auth });
}
