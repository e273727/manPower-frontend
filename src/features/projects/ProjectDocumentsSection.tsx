import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Trash2, Upload, X } from 'lucide-react';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { ProjectDocumentRecord } from '../../types';
import { formatDisplayDate } from '../../utils/formatDate';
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
  const [dragActive, setDragActive] = useState(false);
  const [description, setDescription] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [recentDocId, setRecentDocId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<ProjectDocumentRecord | null>(null);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  function selectCandidateFile(file: File | null) {
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationError = validateDocumentFile(file);
    if (validationError) {
      setUploadError(validationError);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    selectCandidateFile(e.target.files?.[0] || null);
  }

  function clearSelectedFile() {
    setSelectedFile(null);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Select a file to upload.');
      return;
    }
    setUploadError(null);
    setUploadSuccess(null);
    setUploading(true);
    try {
      const created = await projectsApi.uploadDocument(projectId, selectedFile, description);
      setSelectedFile(null);
      setDescription('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setRecentDocId(created.document_id);
      setUploadSuccess(`Uploaded "${created.file_name}" (${formatFileSize(created.file_size)}).`);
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
          className="px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface flex flex-col gap-gutter-md"
        >
          <FormError message={uploadError} />

          {uploadSuccess ? (
            <div
              role="status"
              className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded border border-on-status-success/30 bg-status-success text-on-status-success"
            >
              <div className="flex items-center gap-gutter-sm min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="font-label text-label-md truncate">{uploadSuccess}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss upload confirmation"
                onClick={() => setUploadSuccess(null)}
                className="p-1 rounded hover:bg-on-status-success/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
            <div className="md:col-span-6">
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
                  className="sr-only"
                />

                {!selectedFile ? (
                  <label
                    htmlFor={`doc-upload-file-${projectId}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      selectCandidateFile(e.dataTransfer.files?.[0] || null);
                    }}
                    className={`flex items-center justify-between gap-gutter-md px-gutter-md py-3 rounded border border-dashed transition-colors duration-state-change cursor-pointer ${
                      dragActive
                        ? 'border-primary bg-primary-container text-on-primary-container'
                        : 'border-outline bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <Upload className="w-4 h-4 text-primary shrink-0" />
                      <span className="font-body text-body-sm truncate">
                        Click to choose or drop a file here
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest font-label text-label-sm text-on-surface shrink-0">
                      Browse
                    </span>
                  </label>
                ) : (
                  <div className="flex items-center justify-between gap-gutter-sm px-gutter-md py-2.5 rounded border border-primary bg-primary-container/60">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <FileText className="w-4 h-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-on-surface truncate">
                          {selectedFile.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                            {formatFileSize(selectedFile.size)}
                          </span>
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-status-warning text-on-status-warning font-label text-label-sm">
                            Ready — click Upload to save
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Clear selected file"
                      onClick={clearSelectedFile}
                      disabled={uploading}
                      className="p-1.5 rounded text-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </FormField>
            </div>

            <div className="md:col-span-4">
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

            <div className="md:col-span-2 md:pt-6 flex justify-end">
              <Button
                type="submit"
                disabled={!selectedFile || uploading}
                className="w-full md:w-auto"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload'}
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
                const isRecentlyUploaded = recentDocId === doc.document_id;
                return (
                  <tr
                    key={doc.document_id}
                    className={
                      isRecentlyUploaded
                        ? 'bg-status-success/40 hover:bg-status-success/60 transition-colors'
                        : 'hover:bg-surface-container-low/50'
                    }
                  >
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex items-start gap-2">
                        <FileText className="w-4 h-4 text-on-surface-variant mt-0.5 shrink-0" />
                        <div className="flex flex-col">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-label text-label-md text-on-surface">{doc.file_name}</span>
                            {isRecentlyUploaded ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-status-success text-on-status-success font-label text-label-sm">
                                Uploaded
                              </span>
                            ) : null}
                          </div>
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
                      {formatDisplayDate(doc.created_at)}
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
