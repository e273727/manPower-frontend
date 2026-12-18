import React, { useRef, useState } from 'react';
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { ProjectDocumentRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  canPreviewDocumentMime,
  formatFileSize,
  openProjectDocument,
  validateDocumentFile,
} from '../../utils/projectDocuments';

interface ProjectDocumentsSectionProps {
  projectId: number;
  documents: ProjectDocumentRecord[];
  canManage: boolean;
  canArchive: boolean;
  projectIsActive: boolean;
  compact?: boolean;
  onManageClick?: () => void;
  onChanged: () => Promise<void> | void;
}

export function ProjectDocumentsSection({
  projectId,
  documents,
  canManage,
  canArchive,
  projectIsActive,
  compact = false,
  onManageClick,
  onChanged,
}: ProjectDocumentsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<ProjectDocumentRecord | null>(null);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationError = validateDocumentFile(file);
    if (validationError) {
      setUploadError(validationError);
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Select a file to upload.');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      await projectsApi.uploadDocument(projectId, selectedFile, description);
      setSelectedFile(null);
      setDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await onChanged();
    } catch (err) {
      setUploadError(extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleOpen(doc: ProjectDocumentRecord, inline: boolean) {
    setActionError(null);
    setOpeningId(doc.document_id);
    try {
      await openProjectDocument(projectId, doc.document_id, doc.file_name, inline);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setOpeningId(null);
    }
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiveSaving(true);
    setArchiveError(null);
    try {
      await projectsApi.toggleDocumentStatus(projectId, archiveTarget.document_id, false);
      setArchiveTarget(null);
      await onChanged();
    } catch (err) {
      setArchiveError(extractErrorMessage(err));
    } finally {
      setArchiveSaving(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
      <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h3 className="font-headline text-headline-md text-on-surface">
            Project documents ({documents.length})
          </h3>
          <p className="font-body text-body-sm text-on-surface-variant">
            Project documents uploaded by HR for team reference and review.
          </p>
        </div>
        {compact && onManageClick ? (
          <button
            type="button"
            onClick={onManageClick}
            className="font-label text-label-md text-primary hover:underline"
          >
            {canManage && projectIsActive ? 'Upload / manage documents' : 'Open Documents tab'}
          </button>
        ) : null}
      </div>

      {!compact && canManage && projectIsActive ? (
        <form
          onSubmit={handleUpload}
          noValidate
          className="px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface flex flex-col gap-gutter-sm"
        >
          <FormError message={uploadError} />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end">
            <div className="md:col-span-5">
              <FormField
                label="Choose document"
                htmlFor={`doc-upload-file-${projectId}`}
                hint="PDF, Word, Excel, CSV, TXT, MD, or image up to 3 MB."
              >
                <input
                  ref={fileInputRef}
                  id={`doc-upload-file-${projectId}`}
                  type="file"
                  accept={ACCEPTED_DOCUMENT_EXTENSIONS}
                  onChange={handleFileChange}
                  className="block w-full text-body-sm text-on-surface-variant file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-outline-variant file:bg-surface-container-lowest file:font-label file:text-label-md file:text-on-surface hover:file:bg-surface-container-low cursor-pointer"
                />
              </FormField>
            </div>
            <div className="md:col-span-5">
              <FormField label="Notes / label (optional)" htmlFor={`doc-upload-desc-${projectId}`}>
                <Input
                  id={`doc-upload-desc-${projectId}`}
                  type="text"
                  maxLength={255}
                  placeholder="e.g. Statement of Work, Scope Sheet"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </FormField>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" loading={uploading} disabled={!selectedFile}>
                <Upload className="w-4 h-4" />
                Upload
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {actionError ? (
        <div className="px-gutter-lg pt-gutter-md">
          <FormError message={actionError} />
        </div>
      ) : null}

      {documents.length === 0 ? (
        <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
          No documents uploaded for this project yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Document</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Size</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Uploaded by</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Uploaded on</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-sm">
              {documents.map((doc) => {
                const isOpening = openingId === doc.document_id;
                const canPreview = canPreviewDocumentMime(doc.mime_type);
                return (
                  <tr key={doc.document_id} className="hover:bg-surface-container-low/50">
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex items-start gap-2">
                        <FileText className="w-4 h-4 text-on-surface-variant mt-0.5 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-on-surface">{doc.file_name}</span>
                          {doc.description ? (
                            <span className="text-label-sm text-on-surface-variant">{doc.description}</span>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                      {formatFileSize(doc.file_size)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                      {doc.uploadedByUser.employee.employee_name} ({doc.uploadedByUser.employee.employee_code})
                    </td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                      {toDateInput(doc.created_at)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-gutter-md">
                        {canPreview ? (
                          <button
                            type="button"
                            disabled={isOpening}
                            onClick={() => void handleOpen(doc, true)}
                            className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={isOpening}
                          onClick={() => void handleOpen(doc, false)}
                          className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        {!compact && canArchive ? (
                          <button
                            type="button"
                            onClick={() => {
                              setArchiveTarget(doc);
                              setArchiveError(null);
                            }}
                            className="inline-flex items-center gap-1 font-label text-label-md text-on-surface-variant hover:text-error hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Remove project document"
        description={
          archiveTarget
            ? `Remove "${archiveTarget.file_name}" from active project documents?`
            : undefined
        }
        confirmLabel="Remove"
        variant="destructive"
        loading={archiveSaving}
        error={archiveError}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </section>
  );
}
