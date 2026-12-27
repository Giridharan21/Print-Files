import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { Readable } from 'node:stream';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_FILE_SIZE, buildPrintDescription, getDocumentType, getPublicUploadSetting, safeFileName, validateUpload } from './validation.js';
import { createGoogleDriveClient, isGoogleDriveConfigured } from './google-drive.js';

const app = express();
const port = Number(process.env.PORT) || 3001;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 7, fieldSize: 10 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (!getDocumentType(file.originalname)) {
      callback(new Error('Only PDF, DOC, and DOCX files are accepted.'));
      return;
    }
    callback(null, true);
  },
});

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.get('/api/config', (_request, response) => {
  const publicUploads = getPublicUploadSetting();
  if (publicUploads === null) {
    response.status(503).json({ message: 'The upload visibility setting is invalid.' });
    return;
  }
  response.json({ publicUploads, driveConfigured: isGoogleDriveConfigured() });
});

app.post('/api/upload', upload.single('document'), async (request, response) => {
  const validationError = validateUpload(request.file, request.body);
  if (validationError) {
    response.status(400).json({ message: validationError });
    return;
  }

  const publicUploads = getPublicUploadSetting();
  if (publicUploads === null) {
    console.error('GOOGLE_DRIVE_PUBLIC must be set to true or false.');
    response.status(503).json({
      message: 'Uploads are not configured yet. Please contact the print provider.',
    });
    return;
  }

  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId || !isGoogleDriveConfigured()) {
    console.error('Google Drive OAuth is not configured. Set the OAuth client ID, client secret, and refresh token.');
    response.status(503).json({
      message: 'Google Drive is not connected yet. Please contact the print provider.',
    });
    return;
  }

  try {
    const drive = createGoogleDriveClient();
    const documentType = getDocumentType(request.file.originalname);
    const result = await drive.files.create({
      requestBody: {
        name: safeFileName(request.file.originalname),
        parents: [folderId],
        mimeType: documentType.mimeType,
        description: buildPrintDescription(request.body),
      },
      media: {
        mimeType: documentType.mimeType,
        body: Readable.from(request.file.buffer),
      },
      fields: 'id',
      supportsAllDrives: true,
    });

    if (!result.data.id) {
      throw new Error('Google Drive did not return a file ID after upload.');
    }
    if (publicUploads) {
      try {
        await drive.permissions.create({
          fileId: result.data.id,
          requestBody: { type: 'anyone', role: 'reader' },
          supportsAllDrives: true,
        });
      } catch (error) {
        console.error('The document was uploaded, but public Drive access could not be enabled:', error);
        response.status(502).json({
          message: 'Your document was saved to Drive, but public access could not be enabled. Do not resubmit; contact your print provider.',
        });
        return;
      }
    }
    response.status(201).json({
      message: publicUploads
        ? 'Your document and print details were uploaded and are publicly accessible to anyone with the link.'
        : 'Your document and print details were uploaded using the provider’s private Drive access.',
    });
  } catch (error) {
    console.error('Google Drive upload failed:', error);
    response.status(502).json({
      message: 'We could not save your document to Drive. Please try again or contact your print provider.',
    });
  }
});

app.use((error, _request, response, _next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'The file exceeds the 25 MB limit.'
      : 'The upload could not be processed. Please check the document and try again.';
    response.status(400).json({ message });
    return;
  }
  if (error) {
    response.status(400).json({
      message: error.message || 'The upload could not be processed.',
    });
    return;
  }
});

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const builtClient = path.resolve(currentDirectory, '../dist');
if (existsSync(builtClient)) {
  app.use(express.static(builtClient));
  app.get('*path', (_request, response) => {
    response.sendFile(path.join(builtClient, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`Print request server listening on port ${port}`);
});
