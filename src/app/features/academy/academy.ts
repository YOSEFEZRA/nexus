import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AcademyService } from './academy.service';
import type { Flashcard, QuizAttempt, Rating } from './models';

type Tab = 'study' | 'quiz' | 'cards' | 'glossary';
const SESSION_SIZE = 10;

/** Academy שלב 2 — מסלול רשתות: חזרות חכמות, מבחן, CRUD ומילון. */
@Component({
  selector: 'app-academy',
  imports: [FormsModule],
  styleUrl: './academy.css',
  templateUrl: './academy.html',
})
export class Academy {
  readonly svc = inject(AcademyService);
  readonly tab = signal<Tab>('study');

  readonly sessionIds = signal<string[]>([]);
  readonly sessionIndex = signal(0);
  readonly flipped = signal(false);
  readonly sessionRated = signal(0);
  readonly sessionDone = signal(false);
  readonly currentCard = computed<Flashcard | null>(() => {
    const id = this.sessionIds()[this.sessionIndex()];
    return this.svc.cards().find((c) => c.id === id) ?? null;
  });
  readonly sessionTotal = computed(() => this.sessionIds().length);

  readonly quizStarted = signal(false);
  readonly quizIndex = signal(0);
  readonly quizAnswers = signal<(number | null)[]>([]);
  readonly quizPicked = signal<number | null>(null);
  readonly quizResult = signal<QuizAttempt | null>(null);
  readonly currentQuestion = computed(() => this.svc.quizQuestions[this.quizIndex()] ?? null);

  readonly cardSearch = signal('');
  readonly topicFilter = signal('');
  readonly editingId = signal<string | null>(null);
  readonly showForm = signal(false);
  formQuestion = '';
  formAnswer = '';
  formTopic = '';
  readonly filteredCards = computed(() => {
    const q = this.cardSearch().trim();
    const topic = this.topicFilter();
    return this.svc.cards()
      .filter((c) => !topic || c.topic === topic)
      .filter((c) => !q || c.question.includes(q) || c.answer.includes(q) || c.topic.includes(q));
  });

  readonly glossarySearch = signal('');
  readonly filteredConcepts = computed(() => {
    const q = this.glossarySearch().trim().toLowerCase();
    return this.svc.concepts.filter((c) => !q || c.term.toLowerCase().includes(q)
      || c.english.toLowerCase().includes(q) || c.definition.includes(q));
  });

  constructor() { this.startSession(false); }

  setTab(tab: Tab): void { this.tab.set(tab); }

  startSession(freePractice: boolean): void {
    const pool = freePractice ? this.svc.cards() : this.svc.dueToday();
    this.sessionIds.set(pool.slice(0, SESSION_SIZE).map((c) => c.id));
    this.sessionIndex.set(0);
    this.sessionRated.set(0);
    this.flipped.set(false);
    this.sessionDone.set(pool.length === 0);
  }

  flip(): void { this.flipped.update((v) => !v); }

  rate(rating: Rating): void {
    const card = this.currentCard();
    if (!card) return;
    this.svc.rateCard(card.id, rating);
    this.sessionRated.update((n) => n + 1);
    this.flipped.set(false);
    if (this.sessionIndex() + 1 >= this.sessionTotal()) this.sessionDone.set(true);
    else this.sessionIndex.update((i) => i + 1);
  }

  nextDueLabel(): string {
    const upcoming = this.svc.cards().map((c) => c.dueAt)
      .filter((d) => new Date(d).getTime() > Date.now()).sort()[0];
    if (!upcoming) return '';
    return new Date(upcoming).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
  }

  startQuiz(): void {
    this.quizStarted.set(true);
    this.quizIndex.set(0);
    this.quizAnswers.set(this.svc.quizQuestions.map(() => null));
    this.quizPicked.set(null);
    this.quizResult.set(null);
  }

  pickAnswer(index: number): void {
    if (this.quizPicked() !== null) return;
    this.quizPicked.set(index);
    const answers = [...this.quizAnswers()];
    answers[this.quizIndex()] = index;
    this.quizAnswers.set(answers);
  }

  nextQuestion(): void {
    this.quizPicked.set(null);
    if (this.quizIndex() + 1 >= this.svc.quizQuestions.length) {
      this.quizResult.set(this.svc.recordQuiz(this.quizAnswers()));
      this.quizStarted.set(false);
    } else {
      this.quizIndex.update((i) => i + 1);
    }
  }

  openAddForm(): void {
    this.editingId.set(null);
    this.formQuestion = ''; this.formAnswer = ''; this.formTopic = '';
    this.showForm.set(true);
  }

  openEditForm(card: Flashcard): void {
    this.editingId.set(card.id);
    this.formQuestion = card.question;
    this.formAnswer = card.answer;
    this.formTopic = card.topic;
    this.showForm.set(true);
  }

  saveCard(): void {
    const q = this.formQuestion.trim();
    const a = this.formAnswer.trim();
    if (!q || !a) return;
    const id = this.editingId();
    if (id) this.svc.updateCard(id, q, a, this.formTopic.trim());
    else this.svc.addCard(q, a, this.formTopic.trim());
    this.showForm.set(false);
  }

  deleteCard(card: Flashcard): void {
    if (confirm(`למחוק את הכרטיסייה "${card.question}"?`)) this.svc.deleteCard(card.id);
  }

  resetSeed(): void {
    if (confirm('לאפס את מסלול הרשתות לתוכן ההתחלתי? כרטיסיות אישיות והתקדמות יימחקו.')) {
      this.svc.resetToSeed();
      this.startSession(false);
    }
  }

  dueLabel(card: Flashcard): string {
    const due = new Date(card.dueAt);
    if (due.getTime() <= Date.now()) return 'לחזרה עכשיו';
    return `חזרה ב־${due.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}`;
  }
}
