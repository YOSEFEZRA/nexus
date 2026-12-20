import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

/**
 * Toolbox — שלד שלב 1 עם ממיר בסיסים עובד (עשרוני/בינארי/הקסדצימלי).
 * שלב 4 יוסיף: בודק Regex, מחולל סיסמאות מקומי, קטעי קוד,
 * מאגר פקודות ויומן תקלות.
 */
@Component({
  selector: 'app-toolbox',
  imports: [FormsModule],
  styleUrl: './toolbox.css',
  templateUrl: './toolbox.html',
})
export class Toolbox {
  decimal = '255';
  readonly binary = signal('11111111');
  readonly hex = signal('FF');
  readonly error = signal('');

  convert(): void {
    const raw = this.decimal.trim();
    if (!/^\d+$/.test(raw)) {
      this.error.set('הזן מספר שלם אי־שלילי בעשרוני, למשל 255.');
      this.binary.set('');
      this.hex.set('');
      return;
    }
    const value = BigInt(raw);
    this.error.set('');
    this.binary.set(value.toString(2));
    this.hex.set(value.toString(16).toUpperCase());
  }
}
