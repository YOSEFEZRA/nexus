import { computed, inject, Injectable, signal } from '@angular/core';
import { ProgressService } from '../../core/progress.service';
import { StorageService } from '../../core/storage.service';
import { scorePortsQuiz, type PortQuestion, type PortsQuizResult } from './ports';

export interface PortsAttempt extends PortsQuizResult {
  id: string;
  at: string;
}

interface NetlabData {
  version: 1;
  portsAttempts: PortsAttempt[];
}

const DATA_KEY = 'netlab.ports.v1';

/**
 * NetLab — סטטיסטיקת חידון הפורטים.
 * נשמר דרך StorageService (SQLite במכשיר, localStorage בדפדפן),
 * ולכן גיבוי ה־JSON מהבית כולל אותו אוטומטית, כמו Academy.
 */
@Injectable({ providedIn: 'root' })
export class NetlabService {
  private readonly storage = inject(StorageService);
  private readonly progress = inject(ProgressService);

  private readonly data = signal<NetlabData>(this.load());

  readonly portsAttempts = computed(() => this.data().portsAttempts);
  readonly portsAttemptsCount = computed(() => this.portsAttempts().length);
  readonly bestPortsPercent = computed(() => {
    const percents = this.portsAttempts().map((a) => a.percent);
    return percents.length === 0 ? null : Math.max(...percents);
  });
  readonly lastPortsAttempt = computed(() => this.portsAttempts().at(-1) ?? null);

  private load(): NetlabData {
    const saved = this.storage.get<NetlabData | null>(DATA_KEY, null);
    if (saved && Array.isArray(saved.portsAttempts)) return saved;
    return { version: 1, portsAttempts: [] };
  }

  recordPortsQuiz(
    questions: PortQuestion[],
    answers: (number | null)[],
  ): PortsAttempt {
    const attempt: PortsAttempt = {
      id: `ports-attempt-${Date.now()}`,
      at: new Date().toISOString(),
      ...scorePortsQuiz(questions, answers),
    };
    const next: NetlabData = {
      ...this.data(),
      portsAttempts: [...this.portsAttempts(), attempt],
    };
    this.data.set(next);
    this.storage.set(DATA_KEY, next);
    this.progress.record({
      type: 'ports_quiz',
      module: 'netlab',
      scorePercent: attempt.percent,
      correct: attempt.score,
      total: attempt.total,
      at: attempt.at,
    });
    return attempt;
  }
}
