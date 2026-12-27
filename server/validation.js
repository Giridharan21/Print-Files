export const MAX_FILE_SIZE = 25 * 1024 * 1024;

export const DOCUMENT_TYPES = {
  '.pdf': {
    mimeType: 'application/pdf',
    matchesSignature: (buffer) => buffer.subarray(0, 1024).includes(Buffer.from('%PDF-')),
  },
  '.doc': {
    mimeType: 'application/msword',
    matchesSignature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
  },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    matchesSignature: (buffer) => buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04,
  },
};

const orientations = new Set(['portrait', 'landscape']);
const colorModes = new Set(['color', 'black-and-white']);
const paperSizes = new Set(['A4', 'Letter', 'Legal']);
const pagesPerSheetOptions = new Set(['1', '2', '4', '6', '9', '16']);

export function validateUpload(file, fields) {
  if (!file) return 'Choose a document to upload.';
  if (file.size > MAX_FILE_SIZE) return 'The file exceeds the 25 MB limit.';

  const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
  const documentType = DOCUMENT_TYPES[extension];
  if (!documentType) return 'Only PDF, DOC, and DOCX files are accepted.';
  if (!documentType.matchesSignature(file.buffer)) return 'The file contents do not match its file type.';

  const copies = Number(fields.copies);
  if (!Number.isInteger(copies) || copies < 1 || copies > 100) {
    return 'Enter a number of copies between 1 and 100.';
  }
  if (!orientations.has(fields.orientation)) return 'Choose a valid page orientation.';
  if (!colorModes.has(fields.colorMode)) return 'Choose a valid print color.';
  if (!paperSizes.has(fields.paperSize)) return 'Choose a valid paper size.';
  if (!pagesPerSheetOptions.has(fields.pagesPerSheet)) return 'Choose a valid pages-per-sheet setting.';
  if (typeof fields.comment !== 'string' || fields.comment.length > 1000) {
    return 'Comments must be 1000 characters or fewer.';
  }

  return null;
}

export function getDocumentType(fileName) {
  const extension = fileName.slice(fileName.lastIndexOf('.')).toLowerCase();
  return DOCUMENT_TYPES[extension] ?? null;
}

export function safeFileName(fileName) {
  const baseName = fileName.replaceAll('\\', '/').split('/').pop() ?? 'document';
  return baseName.replace(/[\u0000-\u001f\u007f]/g, '').trim() || 'document';
}

export function getPublicUploadSetting(value = process.env.GOOGLE_DRIVE_PUBLIC) {
  if (value === undefined || value.trim() === '') return true;
  if (value.trim().toLowerCase() === 'true') return true;
  if (value.trim().toLowerCase() === 'false') return false;
  return null;
}

export function buildPrintDescription(fields) {
  return [
    'Print request',
    `Copies: ${fields.copies}`,
    `Orientation: ${fields.orientation}`,
    `Color: ${fields.colorMode === 'color' ? 'Color' : 'Black & white'}`,
    `Paper size: ${fields.paperSize}`,
    `Pages per sheet: ${fields.pagesPerSheet}`,
    `Comment: ${fields.comment.trim() || 'None'}`,
  ].join('\n');
}
