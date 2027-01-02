export type UUID = string;

export type BundleCode = 'SUPPLY' | 'TRANSPORT' | 'DISTRIBUTION';

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  totalCapped?: boolean;
}

export interface PageParams {
  page?: number;
  size?: number;
  sort?: string;
}

export interface FieldErrorItem {
  field: string;
  message: string;
}

export interface ProblemDetail {
  code?: string;
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  correlationId?: string;
  errors?: FieldErrorItem[];
}
