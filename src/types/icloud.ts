export interface ICloudCalendarOption {
  url: string;
  displayName: string;
  color: string | null;
}

export interface ICloudSyncEventStatus {
  id: string;
  title: string;
  type: string;
  subjectId: string;
  date: string;
  time: string | null;
  completed: boolean;
  icloudSyncedAt: string | null;
  icloudSyncError: string | null;
  needsSync: boolean;
}

export interface ICloudSyncDashboardData {
  hasCredentials: boolean;
  maskedEmail: string | null;
  timezone: string;
  enabled: boolean;
  onlyExams: boolean;
  calendarUrl: string | null;
  calendarName: string | null;
  reminderMinutes: number;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  events: ICloudSyncEventStatus[];
}

export interface ICloudBatchSyncResult {
  totalChecked: number;
  syncedCount: number;
  failedCount: number;
  skippedCount: number;
  lastError: string | null;
}
