import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { calculateSubnet, SubnetResult } from './subnet';

/**
 * NetLab — שלד שלב 1 עם מחשבון Subnetting עובד.
 * שלב 3 יוסיף: הסבר צעדים, חידון פורטים/פרוטוקולים,
 * סימולטור DNS ומילון פקודות.
 */
@Component({
  selector: 'app-netlab',
  imports: [FormsModule],
  styleUrl: './netlab.css',
  templateUrl: './netlab.html',
})
export class NetLab {
  ip = '192.168.1.10';
  cidr = 24;
  readonly result = signal<SubnetResult | null>(calculateSubnet(this.ip, this.cidr));
  readonly error = signal('');

  calculate(): void {
    const result = calculateSubnet(this.ip, Number(this.cidr));
    if (!result) {
      this.result.set(null);
      this.error.set('קלט לא תקין — בדוק שה־IP תקין (למשל 192.168.1.10) ושה־CIDR בין 0 ל־32.');
      return;
    }
    this.error.set('');
    this.result.set(result);
  }
}
