import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_SIZE, buildPrintDescription, getDocumentType, getPublicUploadSetting, safeFileName, validateUpload } from './validation.js';

const validFields = {
  copies: '1',
  orientation: 'portrait',
  colorMode: 'color',
  paperSize: 'A4',
  pagesPerSheet: '1',
  comment: '',
};

function file(originalname, buffer, size = buffer.length) {
  return { originalname, buffer, size };
}

test('accepts a PDF with expected settings and signature', () => {
  const document = file('brief.pdf', Buffer.from('%PDF-1.7 content'));
  assert.equal(validateUpload(document, validFields), null);
});

test('accepts supported Word document signatures', () => {
  const doc = file('legacy.doc', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  const docx = file('modern.docx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01]));
  assert.equal(validateUpload(doc, validFields), null);
  assert.equal(validateUpload(docx, validFields), null);
});

test('rejects invalid format, mismatched content, and files above the limit', () => {
  assert.match(validateUpload(file('notes.txt', Buffer.from('text')), validFields), /Only PDF/);
  assert.match(validateUpload(file('fake.pdf', Buffer.from('not a pdf')), validFields), /do not match/);
  assert.match(validateUpload(file('large.pdf', Buffer.from('%PDF-'), MAX_FILE_SIZE + 1), validFields), /25 MB/);
});

test('validates print settings and comment length server-side', () => {
  assert.match(validateUpload(file('brief.pdf', Buffer.from('%PDF-')), { ...validFields, copies: '0' }), /copies/);
  assert.match(validateUpload(file('brief.pdf', Buffer.from('%PDF-')), { ...validFields, orientation: 'diagonal' }), /orientation/);
  assert.match(validateUpload(file('brief.pdf', Buffer.from('%PDF-')), { ...validFields, comment: 'a'.repeat(1001) }), /1000 characters/);
});

test('derives MIME type and sanitizes paths in filenames', () => {
  assert.equal(getDocumentType('letter.DOCX').mimeType, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.equal(safeFileName('C:\\private\\..\\letter.pdf'), 'letter.pdf');
});

test('defaults uploads to public and supports an explicit private setting', () => {
  assert.equal(getPublicUploadSetting(''), true);
  assert.equal(getPublicUploadSetting('false'), false);
  assert.equal(getPublicUploadSetting('true'), true);
  assert.equal(getPublicUploadSetting('sometimes'), null);
});

test('stores print choices and comment with the uploaded Drive file', () => {
  assert.match(buildPrintDescription({ ...validFields, comment: 'Please staple' }), /Copies: 1/);
  assert.match(buildPrintDescription({ ...validFields, comment: 'Please staple' }), /Comment: Please staple/);
});
