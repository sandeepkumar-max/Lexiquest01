import { Capacitor } from '@capacitor/core';
import { FirebaseAnalytics } from '@capacitor-firebase/analytics';
import { FirebaseCrashlytics } from '@capacitor-firebase/crashlytics';

export async function setTelemetryUser(uid: string | null): Promise<void> {
  if (!Capacitor.isNativePlatform() || !uid) return;
  try {
    await Promise.all([
      FirebaseAnalytics.setUserId({ userId: uid }).catch(() => {}),
      FirebaseCrashlytics.setUserId({ userId: uid }).catch(() => {}),
    ]);
  } catch {}
}

export async function trackEvent(
  name: string,
  params?: Record<string, string | number | boolean>
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await FirebaseAnalytics.logEvent({ name, params });
  } catch {}
}

export async function recordAppError(message: string, stacktrace?: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await FirebaseCrashlytics.recordException({
      message: stacktrace ? `${message}\n${stacktrace.slice(0, 500)}` : message,
    });
  } catch {}
}
