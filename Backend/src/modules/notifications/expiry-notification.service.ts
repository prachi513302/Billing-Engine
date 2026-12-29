import type { Pool } from 'pg';
import type { NotificationService } from './notification.service';
import {
  runAllScheduledNotificationScans,
  type ScheduledScanResult,
} from './scheduled-notifications.service';

export type ExpiryScanResult = ScheduledScanResult;

export async function runExpiryNotificationScan(
  deps: {
    pool?: Pool | null;
    notificationService?: NotificationService;
  } = {},
): Promise<ExpiryScanResult> {
  return runAllScheduledNotificationScans(deps);
}
