import axios from 'axios';
import { apiClient } from './client';
import {
  AttendanceSubmissionDetail,
  AttendanceSubmissionSummary,
  PaginatedResponse,
} from '../types';

function extractFilenameFromDisposition(disposition: unknown, fallback: string): string {
  const raw = String(disposition || '');
  const match = raw.match(/filename="?([^"]+)"?/i);
  return match ? match[1] : fallback;
}

async function downloadExportBlob(
  url: string,
  params: Record<string, string>,
  fallbackFilename: string,
): Promise<{ blob: Blob; filename: string }> {
  try {
    const res = await apiClient.get<Blob>(url, {
      params,
      responseType: 'blob',
    });
    return {
      blob: res.data,
      filename: extractFilenameFromDisposition(res.headers['content-disposition'], fallbackFilename),
    };
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
      try {
        const parsed = JSON.parse(await err.response.data.text()) as { error?: string };
        if (parsed.error) throw new Error(parsed.error);
      } catch (parseErr) {
        if (parseErr instanceof Error && !(parseErr instanceof SyntaxError)) {
          throw parseErr;
        }
      }
    }
    throw err;
  }
}

export const attendanceApi = {
  async listSubmissions(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<AttendanceSubmissionSummary>>(
      '/attendance/submissions',
      { params },
    );
    return res.data;
  },
  async getSubmission(id: number) {
    const res = await apiClient.get<{ submission: AttendanceSubmissionDetail }>(
      `/attendance/submissions/${id}`,
    );
    return res.data.submission;
  },
  async createSubmission(payload: { project_id: number; attendance_month: string }) {
    const res = await apiClient.post<{ submission: AttendanceSubmissionDetail }>(
      '/attendance/submissions',
      payload,
    );
    return res.data.submission;
  },
  async syncDraftEntries(id: number) {
    const res = await apiClient.post<{ submission: AttendanceSubmissionDetail }>(
      `/attendance/submissions/${id}/sync`,
    );
    return res.data.submission;
  },
  async updateEntries(
    id: number,
    entries: Array<{
      entry_id: number;
      days_present: number;
      paid_leave_days: number;
      unpaid_leave_days: number;
    }>,
  ) {
    const res = await apiClient.put<{ submission: AttendanceSubmissionDetail }>(
      `/attendance/submissions/${id}/entries`,
      { entries },
    );
    return res.data.submission;
  },
  async submit(id: number) {
    const res = await apiClient.post<{ submission: AttendanceSubmissionDetail }>(
      `/attendance/submissions/${id}/submit`,
    );
    return res.data.submission;
  },
  async deleteDraft(id: number) {
    const res = await apiClient.delete<{ deleted: boolean; submission_id: number }>(
      `/attendance/submissions/${id}`,
    );
    return res.data;
  },
  async verify(id: number) {
    const res = await apiClient.post<{ submission: AttendanceSubmissionDetail }>(
      `/attendance/submissions/${id}/verify`,
    );
    return res.data.submission;
  },
  async exportSubmission(
    id: number,
    format: 'xlsx' | 'csv' = 'xlsx',
  ): Promise<{ blob: Blob; filename: string }> {
    return downloadExportBlob(
      `/attendance/submissions/${id}/export`,
      { format },
      `attendance-${id}.${format}`,
    );
  },
  async exportConsolidated(params: {
    attendance_month: string;
    format?: 'xlsx' | 'csv';
    scope?: 'all' | 'verified_only';
  }): Promise<{ blob: Blob; filename: string }> {
    const fmt = params.format ?? 'xlsx';
    return downloadExportBlob(
      '/attendance/export',
      {
        attendance_month: params.attendance_month,
        format: fmt,
        scope: params.scope ?? 'all',
      },
      `attendance-all-projects-${params.attendance_month.slice(0, 7)}.${fmt}`,
    );
  },
};
