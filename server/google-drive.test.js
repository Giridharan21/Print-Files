import test from 'node:test';
import assert from 'node:assert/strict';
import { isGoogleDriveConfigured } from './google-drive.js';

const validConfig = {
  GOOGLE_CLIENT_ID: 'client-id',
  GOOGLE_CLIENT_SECRET: 'client-secret',
  GOOGLE_REFRESH_TOKEN: 'refresh-token',
  GOOGLE_DRIVE_FOLDER_ID: 'folder-id',
};

test('requires OAuth credentials and a Drive folder before enabling uploads', () => {
  assert.equal(isGoogleDriveConfigured(validConfig), true);
  assert.equal(isGoogleDriveConfigured({ ...validConfig, GOOGLE_REFRESH_TOKEN: '' }), false);
  assert.equal(isGoogleDriveConfigured({ ...validConfig, GOOGLE_DRIVE_FOLDER_ID: '' }), false);
});
