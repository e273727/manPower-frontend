import { projectsApi } from '../api/projects.api';

export const MAX_PROJECT_DOCUMENT_BYTES = 3 * 1024 * 1024;

export const ACCEPTED_DOCUMENT_EXTENSIONS =
  '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg,.webp';

const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'md',
  'png',
  'jpg',
  'jpeg',
  'webp',
]);

const INLINE_PREVIEW_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function canPreviewDocumentMime(mimeType: string): boolean {
  return INLINE_PREVIEW_MIMES.has(mimeType.toLowerCase());
}

export function validateDocumentFile(file: File): string | null {
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return `"${file.name}" has an unsupported file type. Allowed: PDF, Word, Excel, CSV, TXT, MD, PNG, JPG, WEBP.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_PROJECT_DOCUMENT_BYTES) {
    return `"${file.name}" exceeds the 3 MB size limit.`;
  }
  return null;
}

export async function openProjectDocument(
  projectId: number,
  docId: number,
  fileName: string,
  inline: boolean,
): Promise<void> {
  const blob = await projectsApi.fetchDocumentBlob(projectId, docId, inline);
  const objectUrl = URL.createObjectURL(blob);

  if (inline) {
    const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    return;
  }

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}
