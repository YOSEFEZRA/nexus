import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProgressService } from '../../core/progress.service';
import {
  COMMAND_CATEGORIES,
  filterCommands,
  osLabel,
  type CommandOs,
  type NetworkCommand,
} from './commands';
import { dnsSteps, normalizeDomain, type DnsStep } from './dns-sim';
import { NetlabService, type PortsAttempt } from './netlab.service';
import { generatePortsQuiz, type PortQuestion } from './ports';
import {
  checkSubnetPractice,
  explainSubnet,
  randomSubnetPractice,
  type SubnetExplanation,
  type SubnetPractice,
  type SubnetPracticeCheck,
} from './subnet';

type Tab = 'subnet' | 'ports' | 'dns' | 'commands';
const PORTS_QUIZ_SIZE = 10;

/**
 * NetLab — שלב 3 מלא:
 * מחשבון Subnetting עם הסבר בינארי ותרגול, חידון פורטים/פרוטוקולים,
 * סימולטור DNS ("מה קורה כשמקלידים כתובת") ומילון פקודות רשת.
 */
@Component({
  selector: 'app-netlab',
  imports: [FormsModule],
  styleUrl: './netlab.css',
  templateUrl: './netlab.html',
})
export class NetLab {
  readonly svc = inject(NetlabService);
  private readonly progress = inject(ProgressService);
  readonly tab = signal<Tab>('subnet');
  readonly osLabel = osLabel;
  readonly commandCategories = COMMAND_CATEGORIES;

  // --- Subnetting: מחשבון + הסבר ---
  ip = '192.168.1.10';
  cidr = 24;
  readonly explanation = signal<SubnetExplanation | null>(
    explainSubnet(this.ip, this.cidr),
  );
  readonly subnetError = signal('');

  calculate(): void {
    const explanation = explainSubnet(this.ip, Number(this.cidr));
    if (!explanation) {
      this.explanation.set(null);
      this.subnetError.set(
        'קלט לא תקין — בדוק שה־IP תקין (למשל 192.168.1.10) ושה־CIDR בין 0 ל־32.',
      );
      return;
    }
    this.subnetError.set('');
    this.explanation.set(explanation);
  }

  // --- Subnetting: תרגול ---
  readonly practice = signal<SubnetPractice>(randomSubnetPractice());
  practiceNetwork = '';
  practiceBroadcast = '';
  practiceHosts = '';
  readonly practiceCheck = signal<SubnetPracticeCheck | null>(null);
  /** האם השאלה הנוכחית כבר נבדקה (אירוע התקדמות נרשם רק בבדיקה ראשונה). */
  private practiceRecorded = false;
  readonly practiceExplanation = computed(() =>
    explainSubnet(this.practice().ip, this.practice().cidr),
  );

  newPractice(): void {
    this.practice.set(randomSubnetPractice());
    this.practiceNetwork = '';
    this.practiceBroadcast = '';
    this.practiceHosts = '';
    this.practiceCheck.set(null);
    this.practiceRecorded = false;
  }

  checkPractice(): void {
    const check = checkSubnetPractice(this.practice(), {
      network: this.practiceNetwork,
      broadcast: this.practiceBroadcast,
      usableHosts: this.practiceHosts,
    });
    this.practiceCheck.set(check);
    if (!this.practiceRecorded) {
      this.practiceRecorded = true;
      this.progress.record({
        type: 'subnet_practice',
        module: 'netlab',
        topic: 'Subnetting',
        correct: check.correctCount,
        total: check.total,
        scorePercent: Math.round((check.correctCount / check.total) * 100),
      });
    }
  }

  // --- חידון פורטים ---
  readonly quizStarted = signal(false);
  readonly quizQuestions = signal<PortQuestion[]>([]);
  readonly quizIndex = signal(0);
  readonly quizAnswers = signal<(number | null)[]>([]);
  readonly quizPicked = signal<number | null>(null);
  readonly quizResult = signal<PortsAttempt | null>(null);
  readonly currentPortQuestion = computed(
    () => this.quizQuestions()[this.quizIndex()] ?? null,
  );

  startPortsQuiz(): void {
    const questions = generatePortsQuiz(PORTS_QUIZ_SIZE);
    this.quizQuestions.set(questions);
    this.quizAnswers.set(questions.map(() => null));
    this.quizIndex.set(0);
    this.quizPicked.set(null);
    this.quizResult.set(null);
    this.quizStarted.set(true);
  }

  pickPortAnswer(index: number): void {
    if (this.quizPicked() !== null) return;
    this.quizPicked.set(index);
    const answers = [...this.quizAnswers()];
    answers[this.quizIndex()] = index;
    this.quizAnswers.set(answers);
  }

  nextPortQuestion(): void {
    this.quizPicked.set(null);
    if (this.quizIndex() + 1 >= this.quizQuestions().length) {
      this.quizResult.set(
        this.svc.recordPortsQuiz(this.quizQuestions(), this.quizAnswers()),
      );
      this.quizStarted.set(false);
    } else {
      this.quizIndex.update((i) => i + 1);
    }
  }

  // --- סימולטור DNS ---
  domain = 'example.com';
  readonly dnsDomain = signal<string | null>(null);
  readonly dnsStepIndex = signal(0);
  readonly dnsError = signal('');
  readonly steps = computed<DnsStep[]>(() => {
    const domain = this.dnsDomain();
    return domain ? dnsSteps(domain) : [];
  });
  readonly currentDnsStep = computed(
    () => this.steps()[this.dnsStepIndex()] ?? null,
  );

  startDnsSim(): void {
    const domain = normalizeDomain(this.domain);
    if (!domain) {
      this.dnsDomain.set(null);
      this.dnsError.set('דומיין לא תקין — נסה למשל example.com או example.co.il.');
      return;
    }
    this.dnsError.set('');
    this.domain = domain;
    this.dnsDomain.set(domain);
    this.dnsStepIndex.set(0);
  }

  nextDnsStep(): void {
    this.dnsStepIndex.update((i) => Math.min(i + 1, this.steps().length - 1));
  }

  prevDnsStep(): void {
    this.dnsStepIndex.update((i) => Math.max(i - 1, 0));
  }

  goToDnsStep(index: number): void {
    this.dnsStepIndex.set(index);
  }

  // --- מילון פקודות ---
  readonly commandSearch = signal('');
  readonly commandOs = signal<CommandOs | ''>('');
  readonly commandCategory = signal('');
  readonly filteredCommands = computed(() =>
    filterCommands(this.commandSearch(), this.commandOs(), this.commandCategory()),
  );
  /** הודעת העתקה לפי שם פקודה: 'copied' או 'manual'. */
  readonly copyState = signal<Record<string, 'copied' | 'manual'>>({});

  async copyExample(cmd: NetworkCommand): Promise<void> {
    let state: 'copied' | 'manual' = 'manual';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(cmd.example);
        state = 'copied';
      }
    } catch {
      state = 'manual';
    }
    this.copyState.update((s) => ({ ...s, [cmd.name]: state }));
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
  }
}
