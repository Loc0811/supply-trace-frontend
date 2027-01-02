import type { UUID } from '@shared/types/common';
import { apiClient } from './client';
import { ApiError } from './problem';

export interface PresignedUploadResponse {
  fileId: UUID;
  uploadUrl: string;
  expiresAt: string;
  headers: Record<string, string>;
}

export interface FileView {
  id: UUID;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  status: string;
  verifiedAt: string | null;
}

export interface DownloadUrlResponse {
  fileId: UUID;
  downloadUrl: string;
  expiresAt: string;
}

/**
 * 3-step direct object storage upload matching StorageController:
 * 1) POST /companies/{companyId}/files/presign-upload
 * 2) PUT directly to MinIO/S3/R2 presigned URL (without Authorization header)
 * 3) POST /companies/{companyId}/files/{fileId}/verify
 */
async function uploadPresigned(presignPath: string, verifyBasePath: string, file: File): Promise<FileView> {
  const contentType = file.type || 'application/octet-stream';

  const { data: presigned } = await apiClient.post<PresignedUploadResponse>(presignPath, {
    filename: file.name,
    contentType,
    sizeBytes: file.size,
  });

  const putHeaders: Record<string, string> = {
    ...presigned.headers,
  };
  if (!Object.keys(putHeaders).some((k) => k.toLowerCase() === 'content-type')) {
    putHeaders['Content-Type'] = contentType;
  }

  const putResponse = await fetch(presigned.uploadUrl, {
    method: 'PUT',
    headers: putHeaders,
    body: file,
  });

  if (!putResponse.ok) {
    throw new ApiError({
      status: putResponse.status,
      detail: 'Tải tệp lên hệ thống lưu trữ thất bại. Vui lòng thử lại.',
    });
  }

  const { data: verified } = await apiClient.post<FileView>(
    `${verifyBasePath}/${presigned.fileId}/verify`,
  );

  return verified;
}

export async function uploadCompanyFile(companyId: UUID, file: File): Promise<FileView> {
  return uploadPresigned(
    `/companies/${companyId}/files/presign-upload`,
    `/companies/${companyId}/files`,
    file,
  );
}

export async function uploadAccountFile(file: File): Promise<FileView> {
  return uploadPresigned('/account/files/presign-upload', '/account/files', file);
}

export async function getCompanyFileDownloadUrl(
  companyId: UUID,
  fileId: UUID,
  disposition: 'inline' | 'attachment' = 'attachment',
): Promise<DownloadUrlResponse> {
  const { data } = await apiClient.get<DownloadUrlResponse>(
    `/companies/${companyId}/files/${fileId}/download-url`,
    { params: { disposition } },
  );
  return data;
}
