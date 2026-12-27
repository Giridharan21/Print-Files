import 'dotenv/config';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { google } from 'googleapis';

const callbackPort = 53682;
const callbackPath = '/oauth2callback';
const redirectUri = `http://localhost:${callbackPort}${callbackPath}`;

async function saveRefreshToken(refreshToken) {
  const envPath = path.resolve(process.cwd(), '.env');
  let contents;
  try {
    contents = await readFile(envPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Create .env from .env.example before connecting Google.');
    }
    throw error;
  }

  const lines = contents
    .split(/\r?\n/)
    .filter((line) => !/^\s*GOOGLE_REFRESH_TOKEN\s*=/.test(line));
  lines.push(`GOOGLE_REFRESH_TOKEN=${refreshToken}`);
  await writeFile(envPath, `${lines.join('\n').replace(/\n+$/, '')}\n`, { mode: 0o600 });
}

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || clientId.startsWith('your-') || clientSecret.startsWith('your-')) {
    throw new Error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env first.');
  }

  const oauth = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const state = randomBytes(32).toString('hex');
  const authorizationUrl = oauth.generateAuthUrl({
    access_type: 'offline',
    include_granted_scopes: true,
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/drive'],
    state,
  });

  const server = createServer();
  let callbackInProgress = false;
  let finish;
  let fail;
  const callbackResult = new Promise((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });

  server.on('request', async (request, response) => {
    const url = new URL(request.url ?? '/', redirectUri);
    if (request.method !== 'GET' || url.pathname !== callbackPath) {
      response.writeHead(404).end('Not found');
      return;
    }
    if (url.searchParams.get('state') !== state) {
      response.writeHead(400).end('OAuth state check failed. You can close this tab.');
      return;
    }
    if (callbackInProgress) {
      response.writeHead(409).end('Authorization is already being processed.');
      return;
    }
    callbackInProgress = true;

    const authorizationError = url.searchParams.get('error');
    if (authorizationError) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Google authorization was not completed. You can close this tab.');
      fail(new Error(`Google authorization was not completed (${authorizationError}).`));
      return;
    }

    const code = url.searchParams.get('code');
    if (!code) {
      response.writeHead(400).end('Google did not return an authorization code.');
      fail(new Error('Google did not return an authorization code.'));
      return;
    }

    try {
      const { tokens } = await oauth.getToken(code);
      if (!tokens.refresh_token) {
        throw new Error('Google did not issue a refresh token. Revoke this app access and run setup again.');
      }
      await saveRefreshToken(tokens.refresh_token);
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end('<!doctype html><title>Connected</title><p>Google Drive is connected. You can close this tab and return to the terminal.</p>');
      finish();
    } catch (error) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Google Drive setup failed. Check the terminal for details.');
      fail(error);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(callbackPort, 'localhost', resolve);
  });

  console.log('Open this URL, sign in with the Google account that owns or can access the Drive folder, then approve access:');
  console.log(authorizationUrl);
  const timeout = setTimeout(() => {
    fail(new Error('OAuth setup timed out. Run npm run connect-google again.'));
  }, 5 * 60 * 1000);

  try {
    await callbackResult;
    console.log('Google Drive refresh token saved to .env. Restart the app to use it.');
  } finally {
    clearTimeout(timeout);
    server.close();
  }
}

main().catch((error) => {
  console.error(`Google OAuth setup failed: ${error.message}`);
  process.exitCode = 1;
});
