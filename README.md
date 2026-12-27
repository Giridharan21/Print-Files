# Papertrail print request

A small print-request web app. Customers upload a PDF, DOC, or DOCX file, select print settings, and add an optional note. The server saves the document to a Google Drive folder and, by default, makes each uploaded document publicly readable by anyone with its link. The app does not keep a print-order database.

## Requirements

- Node.js 20 or newer
- A Google account with access to the destination Drive folder
- A Google Cloud project with the Google Drive API enabled

The app uses OAuth on behalf of your Google account, so it can upload to your personal Drive quota without a service account. By default, each uploaded document is shared with `anyone` as a reader; anyone with its URL can view the document and its print details. The form displays this visibility before submission. Set `GOOGLE_DRIVE_PUBLIC=false` to make future uploads private. Keep the destination folder itself private if you want this setting to control file access. Changing the setting does not retroactively change files already uploaded.

## Connect Google Drive

1. In the [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the **Google Drive API**.
2. Configure the OAuth consent screen. For a personal app, choose **External** and add the Google account you will authorize as a test user.
3. Create an OAuth client ID of type **Web application**. Add this exact **Authorized redirect URI**: `http://localhost:53682/oauth2callback`.
4. Copy its client ID and client secret into `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Set `GOOGLE_DRIVE_FOLDER_ID` to the folder ID from its Drive URL. The Google account you authorize must be able to add files to that folder.
5. Run `npm run connect-google` and open the URL printed in the terminal. Sign in with the Google account that owns or can access the folder and approve Drive access. This localhost callback is only for the provider's one-time connection; print-request customers do not need to sign in. The setup flow stores the refresh token in the ignored `.env` file and does not print the token.
6. Restart the app after setup.

OAuth in **Testing** mode may issue refresh tokens that expire after seven days. Re-run the connection setup when that happens. For long-running public use, review Google's OAuth verification and publishing requirements. Keep `.env` private; it is excluded from version control. Do not share OAuth tokens.

Print settings and comments are saved in the uploaded document's Drive description so the print provider can see them. They are not stored in a separate order database. Google Workspace policies may prohibit public sharing; if so, the document is saved but the app reports that the visibility change failed.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
# Set OAuth client ID/secret and the Drive folder ID in .env
npm run connect-google
npm run dev
```

Open the Vite URL printed in the terminal. The frontend forwards `/api` requests to the local Express server.

## Build and run

```powershell
npm test
npm run build
npm start
```

The production server serves the built frontend and handles uploads on the same port. Set `PORT` if the default port `3001` is unavailable. Set OAuth values as environment variables in the production host; do not deploy the local `.env` file.

Uploads are limited to 25 MB and one document per request. Copies must be between 1 and 100; supported settings are portrait/landscape, color/black & white, A4/US Letter/US Legal, and 1/2/4/6/9/16 pages per sheet.
