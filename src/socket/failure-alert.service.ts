import { Injectable, Logger } from '@nestjs/common';

export interface ProviderFailure {
  provider: string;
  code: string;
  extensionVersion?: string;
  configVersion?: number;
}

const ALERT_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Logs breakages and posts them to ALERT_WEBHOOK_URL when it is set.
 * The same failure is announced at most once every 10 minutes.
 */
@Injectable()
export class FailureAlertService {
  private readonly logger = new Logger(FailureAlertService.name);
  private lastAlertAt = new Map<string, number>();

  async report(failure: ProviderFailure) {
    const key = `${failure.provider}:${failure.code}`;
    const now = Date.now();
    if (now - (this.lastAlertAt.get(key) ?? -Infinity) < ALERT_INTERVAL_MS) {
      return;
    }
    this.lastAlertAt.set(key, now);

    const text =
      `ApiBeam: ${failure.provider} failed with ${failure.code} ` +
      `(extension ${failure.extensionVersion ?? 'unknown'}, ` +
      `config ${failure.configVersion ?? 'built-in'})`;
    this.logger.warn(text);

    const url = process.env.ALERT_WEBHOOK_URL;
    if (!url) return;
    try {
      // Slack reads "text", Discord reads "content".
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, content: text }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        this.logger.error(`Alert webhook answered ${response.status}`);
      }
    } catch (error) {
      this.logger.error(`Alert webhook failed: ${error.message}`);
    }
  }
}
