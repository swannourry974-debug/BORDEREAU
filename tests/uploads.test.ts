import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FILE_CONTENT_SECURITY_POLICY, detectFileType, inlineDisposition, safeBaseName } from '../server/uploads.ts';

const text = (value: string) => new TextEncoder().encode(value);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF = text('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n');

test('reconnaît les images et PDF par leur signature, pas par le nom', () => {
  assert.deepEqual(detectFileType(PNG, 'n-importe-quoi.bin'), { mime: 'image/png', ext: 'png' });
  assert.deepEqual(detectFileType(PDF, 'sans-extension'), { mime: 'application/pdf', ext: 'pdf' });
  assert.deepEqual(detectFileType(new Uint8Array([0xff, 0xd8, 0xff, 0x01]), 'x'), { mime: 'image/jpeg', ext: 'jpg' });
});

test('accepte les pièces jointes texte du formulaire voyageur', () => {
  assert.deepEqual(detectFileType(text('Carte dembarquement AF123\n'), 'billet.txt'), { mime: 'text/plain', ext: 'txt' });
  assert.deepEqual(
    detectFileType(text('From: af@airfrance.fr\nSubject: Vol AF123\n\nReservation\n'), 'confirmation.eml'),
    { mime: 'message/rfc822', ext: 'eml' },
  );
});

test('refuse HTML et SVG, même déguisés', () => {
  assert.equal(detectFileType(text('<!doctype html><script>alert(1)</script>'), 'page.html'), null);
  assert.equal(detectFileType(text('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'), 'image.svg'), null);
  assert.equal(detectFileType(text('<script>alert(1)</script>'), 'photo.png'), null);
});

test("n'affiche en ligne que les images, tout le reste est téléchargé", () => {
  assert.equal(inlineDisposition('image/png'), 'inline');
  assert.equal(inlineDisposition('image/jpeg'), 'inline');
  assert.equal(inlineDisposition('application/pdf'), 'attachment');
  assert.equal(inlineDisposition('text/plain'), 'attachment');
  assert.equal(inlineDisposition('message/rfc822'), 'attachment');
  assert.equal(inlineDisposition('text/html'), 'attachment');
  assert.equal(inlineDisposition('image/svg+xml'), 'attachment');
});

test('la CSP des fichiers bloques scripts et isole le contenu', () => {
  assert.ok(FILE_CONTENT_SECURITY_POLICY.includes("default-src 'none'"));
  assert.ok(FILE_CONTENT_SECURITY_POLICY.includes('sandbox'));
});

test("assainit le nom de fichier et retire l'extension", () => {
  assert.equal(safeBaseName('Carte embarquement.pdf'), 'Carte_embarquement');
  assert.equal(safeBaseName('../../evil.png'), 'evil');
  assert.equal(safeBaseName('.hidden'), 'fichier');
});
