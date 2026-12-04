export type CdkProvider = 'legacy' | 'g3m';

export type VerificationMethod = 'authenticator' | 'backup_code';

export type WorkspaceTab = 'tasks' | 'create';

export interface G3mQueueSnapshot {
  queued: number;
  subscribing: number;
  updated_at: number;
}

export interface CardInfo {
  valid: boolean;
  is_active: boolean;
  is_used_up?: boolean;
  provider?: CdkProvider;
  product?: string;
  message?: string;
  masked_key: string;
  remaining_quota: string;
  total_quota: string;
  remaining_quota_units: number;
  total_quota_units: number;
  queue?: G3mQueueSnapshot | null;
}

export interface ServicePlan {
  id: string | number;
  name: string;
  description?: string;
  subscribe_units?: number;
  link_units?: number;
  subscribe_quota?: string;
  link_quota?: string;
  server_mode_text?: string;
  is_active?: boolean;
}

export interface ServiceSettings {
  service_online: boolean;
  maintenance_mode: boolean;
  enable_link_only: boolean;
  enable_subscribe: boolean;
  announcement_enabled: boolean;
  announcement_text: string;
}

export interface TaskProgressStep {
  key?: string;
  label: string;
  state: 'done' | 'active' | 'pending' | 'failed' | 'cancelled' | string;
}

export interface TaskItem {
  task_id: string;
  account_id?: string | number;
  email?: string;
  account?: string;
  plan_name?: string;
  service_type?: 'link_only' | 'subscribe';
  status: string;
  status_text?: string;
  progress_step?: string;
  progress_message?: string;
  progress_steps?: TaskProgressStep[];
  queue_position?: number | null;
  queue_total?: number | null;
  result_link?: string;
  message?: string;
  error_message?: string;
  error_code?: string;
  refunded?: boolean;
  charged_units?: number;
  refunded_units?: number;
  created_at?: string;
  updated_at?: string;
}

export interface SubmitAccountPayload {
  email: string;
  password: string;
  twofa_key?: string;
  verification_method?: VerificationMethod;
  secret_key?: string;
  backup_code_1?: string;
  backup_code_2?: string;
}

export interface AccountRow {
  id: string;
  email: string;
  password: string;
  twofa_key: string;
  verification_method: VerificationMethod;
  backup_code_1: string;
  backup_code_2: string;
}

export interface QueueActivityCell {
  start_ms: number;
  end_ms: number;
  count: number;
}

export interface QueueActivityData {
  provider?: CdkProvider;
  total: number;
  max: number;
  interval_minutes: number;
  cells: QueueActivityCell[];
  queue?: G3mQueueSnapshot;
}
