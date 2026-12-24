import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorageService } from '../../core/storage.service';
import { ProgressService } from '../../core/progress.service';
import { AcademyService } from '../academy/academy.service';
import { PwaService } from '../../core/pwa.service';
import { computeStreaks } from '../analytics/analytics';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly storage = inject(StorageService);
  readonly academy = inject(AcademyService);
  private readonly progress = inject(ProgressService);
  readonly pwa = inject(PwaService);

  /** רצף ימי הלמידה הנוכחי, לכרטיס Analytics. */
  readonly streak = computed(() => computeStreaks(this.progress.events()).current);

  /** הודעת סטטוס לייצוא/ייבוא גיבוי. */
  readonly backupStatus = signal('');

  /** באיזה backend האחסון רץ (SQLite במכשיר / localStorage בדפדפן). */
  readonly storageBackend = this.storage.backend;
  readonly storageError = this.storage.lastError;

  exportBackup(): void {
    const blob = new Blob([JSON.stringify(this.storage.exportAll(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.backupStatus.set('הגיבוי יוצא לקובץ JSON ✔');
  }

  async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const count = this.storage.importAll(JSON.parse(await file.text()));
      // ממתינים שכל הכתיבות יגיעו ל־SQLite/localStorage לפני הטעינה מחדש.
      await this.storage.flush();
      this.backupStatus.set(`הגיבוי שוחזר: ${count} פריטי נתונים ✔ טוען מחדש…`);
      // טעינה מחדש כדי שכל השירותים יקראו את הנתונים המשוחזרים.
      setTimeout(() => location.reload(), 700);
    } catch {
      this.backupStatus.set('הייבוא נכשל — הקובץ אינו גיבוי תקין של NEXUS.');
    } finally {
      input.value = '';
    }
  }
}
