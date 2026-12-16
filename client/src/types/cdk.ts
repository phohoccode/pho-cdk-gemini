export type CdkProvider = 'legacy' | 'g3m';

export type VerificationMethod = 'authenticator' | 'backup_code';

export type WorkspaceTab = 'tasks' | 'create';

export type TaskStatusFilter = 'all' | 'active' | 'success' | 'failed';

export type CardSelection = 'all' | string;

export interface SavedCardEntry {
  cardKey: string;
  provider: CdkProvider;
  cardInfo: CardInfo;
  addedAt: number;
}

export interface G3mQueueSnapshot {
  queued: number;
  subscribing: number;
  updated_at: number;
}

export interface G3mMaintenanceState {
  enabled: boolean;
  reason: string;
}

export interface CardInfo {
  valid: boolean;
  is_active: boolean;
  disabled?: boolean;
  redeemable?: boolean;
  is_used_up?: boolean;
  provider?: CdkProvider;
  product?: string;
  message?: string;
  masked_key: string;
  remaining_quota: string;
  total_quota: string;
  remaining_quota_units: number;
  total_quota_units: number;
  maintenance?: G3mMaintenanceState | null;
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
  eta_min_minutes?: number | null;
  eta_max_minutes?: number | null;
  result_link?: string;
  message?: string;
  error_message?: string;
  error_code?: string;
  refunded?: boolean;
  charged_units?: number;
  refunded_units?: number;
  created_at?: string;
  updated_at?: string;
  source_card_key?: string;
  source_masked_key?: string;
  source_provider?: CdkProvider;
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
  maintenance?: G3mMaintenanceState | null;
  queue?: G3mQueueSnapshot;
}

export interface G3mSplitKeyItem {
  cdk: string;
  masked_key?: string;
  remaining: number;
}

export interface G3mSplitResponse {
  success: boolean;
  provider?: CdkProvider;
  action: 'split';
  distribution: 'equal' | 'custom' | string;
  output_count: number;
  total_remaining: number;
  keys: G3mSplitKeyItem[];
}

export interface G3mReplaceResponse {
  success: boolean;
  provider?: CdkProvider;
  action: 'replace';
  new_card_key: string;
  masked_key: string;
  remaining_quota: string;
  total_quota: string;
  remaining_quota_units: number;
  total_quota_units: number;
}

export interface G3mBatchCheckResultItem {
  line: number;
  ok: boolean;
  category: 'available' | 'refunded' | 'active' | 'used' | 'invalid' | string;
  key_mask?: string;
  total?: number;
  used?: number;
  remaining?: number;
  task_count?: number;
  error_code?: string;
  message?: string;
  latest_task?: {
    task_id: number | string;
    status: string;
    email?: string;
    queue_position?: number | null;
    queue_total?: number | null;
    eta_min_minutes?: number | null;
    eta_max_minutes?: number | null;
  } | null;
}

export interface G3mBatchCheckResponse {
  success: boolean;
  provider?: CdkProvider;
  total: number;
  valid: number;
  invalid: number;
  has_active: boolean;
  next_cursor: number;
  summary: {
    total: number;
    available: number;
    refunded: number;
    active: number;
    used: number;
    invalid: number;
  };
  results: G3mBatchCheckResultItem[];
}

export interface G3mBatchTaskEntry extends SubmitAccountPayload {
  cdk: string;
}
