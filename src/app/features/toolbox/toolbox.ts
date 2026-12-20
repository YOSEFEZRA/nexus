import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BASES,
  BIT_OPS,
  DATA_UNITS,
  bitwise,
  convertBase,
  convertDataUnits,
  formatAmount,
  parseInBase,
  type Base,
  type BitOp,
  type DataUnit,
  type UnitSystem,
} from './converters';
import {
  filterIssues,
  issueCounts,
  parseTags,
  validateIssue,
  type IssueEntry,
  type IssueStatus,
} from './issues';
import {
  generatePassphrase,
  generatePassword,
  type GeneratedSecret,
} from './password';
import {
  REGEX_CHEAT_SHEET,
  REGEX_EXAMPLES,
  runRegex,
  type RegexExample,
} from './regex-tool';
import {
  SNIPPET_CATEGORIES,
  filterSnippets,
  validateSnippet,
  type Snippet,
} from './snippets';
import { ToolboxService } from './toolbox.service';

type Tab = 'converters' | 'regex' | 'password' | 'snippets' | 'issues';

/**
 * Toolbox — שלב 4 מלא:
 * ממירים (בסיסים/ביטים/יחידות), בודק Regex, מחולל סיסמאות מקומי,
 * קטעי קוד ויומן תקלות. הכול Offline, שום דבר לא נשלח לשרת.
 */
@Component({
  selector: 'app-toolbox',
  imports: [FormsModule],
  styleUrl: './toolbox.css',
  templateUrl: './toolbox.html',
})
export class Toolbox {
  readonly svc = inject(ToolboxService);
  readonly tab = signal<Tab>('converters');
  readonly bases = BASES;
  readonly bitOps = BIT_OPS;
  readonly dataUnits = DATA_UNITS;
  readonly formatAmount = formatAmount;
  readonly regexExamples = REGEX_EXAMPLES;
  readonly regexCheatSheet = REGEX_CHEAT_SHEET;
  readonly snippetCategoryOptions = SNIPPET_CATEGORIES;

  /** הודעת העתקה לפי מפתח: 'copied' או 'manual'. */
  readonly copyState = signal<Record<string, 'copied' | 'manual'>>({});

  async copyText(key: string, text: string): Promise<void> {
    let state: 'copied' | 'manual' = 'manual';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        state = 'copied';
      }
    } catch {
      state = 'manual';
    }
    this.copyState.update((s) => ({ ...s, [key]: state }));
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
  }

  // --- ממיר בסיסים ---
  baseInput = '255';
  baseFrom: Base = 10;
  readonly baseResult = signal(convertBase(this.baseInput, this.baseFrom));
  readonly baseError = signal('');

  convertBases(): void {
    const result = convertBase(this.baseInput, Number(this.baseFrom) as Base);
    this.baseResult.set(result);
    this.baseError.set(
      result
        ? ''
        : 'קלט לא תקין לבסיס שנבחר — בדוק את הספרות (למשל בבינארי רק 0 ו־1).',
    );
  }

  // --- פעולות ביטים ---
  bitA = '12';
  bitB = '10';
  bitOp: BitOp = 'AND';
  bitWidth = 8;
  readonly bitResult = signal(bitwise(12n, 10n, 'AND', 8));
  readonly bitError = signal('');
  bitNeedsSecond(): boolean {
    return BIT_OPS.find((o) => o.op === this.bitOp)?.needsSecond ?? true;
  }

  bitSymbol(): string {
    return BIT_OPS.find((o) => o.op === this.bitOp)?.symbol ?? '';
  }

  calculateBits(): void {
    const a = parseInBase(this.bitA, 10);
    const b = parseInBase(this.bitB, 10);
    if (a === null || a < 0n || (this.bitNeedsSecond() && (b === null || b < 0n))) {
      this.bitResult.set(null);
      this.bitError.set('הזן מספרים שלמים אי־שליליים בעשרוני.');
      return;
    }
    const result = bitwise(a, b ?? 0n, this.bitOp, Number(this.bitWidth));
    this.bitResult.set(result);
    this.bitError.set(
      result ? '' : 'קלט לא תקין — כמות הזזה חייבת להיות בין 0 ל־63.',
    );
  }

  onBitOpChange(): void {
    this.calculateBits();
  }

  // --- יחידות נתונים ---
  unitValue = '1';
  unitFrom: DataUnit = 'GB';
  unitSystem: UnitSystem = 'decimal';
  readonly unitRows = signal(convertDataUnits(1, 'GB', 'decimal'));
  readonly unitError = signal('');

  convertUnits(): void {
    const value = Number(this.unitValue);
    const rows = this.unitValue.trim() === '' ? null : convertDataUnits(value, this.unitFrom, this.unitSystem);
    this.unitRows.set(rows);
    this.unitError.set(rows ? '' : 'הזן כמות אי־שלילית, למשל 1.5.');
  }

  // --- Regex ---
  regexPattern = REGEX_EXAMPLES[0].pattern;
  regexText = REGEX_EXAMPLES[0].sample;
  flagG = true;
  flagI = false;
  flagM = false;
  flagS = false;
  readonly regexResult = signal(runRegex(this.regexPattern, 'g', this.regexText));

  runRegexTool(): void {
    const flags =
      (this.flagG ? 'g' : '') + (this.flagI ? 'i' : '') +
      (this.flagM ? 'm' : '') + (this.flagS ? 's' : '');
    this.regexResult.set(runRegex(this.regexPattern, flags, this.regexText));
  }

  loadRegexExample(example: RegexExample): void {
    this.regexPattern = example.pattern;
    this.regexText = example.sample;
    this.flagG = example.flags.includes('g');
    this.flagI = example.flags.includes('i');
    this.flagM = example.flags.includes('m');
    this.flagS = example.flags.includes('s');
    this.runRegexTool();
  }

  // --- מחולל סיסמאות ---
  passwordMode: 'password' | 'passphrase' = 'password';
  pwLength = 16;
  pwLower = true;
  pwUpper = true;
  pwDigits = true;
  pwSymbols = true;
  pwExcludeAmbiguous = false;
  phraseWords = 5;
  phraseSeparator = '-';
  readonly secret = signal<GeneratedSecret | null>(null);
  readonly passwordError = signal('');

  generateSecret(): void {
    try {
      const secret =
        this.passwordMode === 'password'
          ? generatePassword({
              length: Number(this.pwLength),
              lower: this.pwLower,
              upper: this.pwUpper,
              digits: this.pwDigits,
              symbols: this.pwSymbols,
              excludeAmbiguous: this.pwExcludeAmbiguous,
            })
          : generatePassphrase(Number(this.phraseWords), this.phraseSeparator);
      this.secret.set(secret);
      this.passwordError.set('');
      this.copyState.update((s) => {
        const { secret: _removed, ...rest } = s;
        return rest;
      });
    } catch (e) {
      this.secret.set(null);
      this.passwordError.set(e instanceof Error ? e.message : 'יצירה נכשלה.');
    }
  }

  // --- קטעי קוד ---
  readonly snippetSearch = signal('');
  readonly snippetCategory = signal('');
  readonly favoritesOnly = signal(false);
  readonly filteredSnippets = computed(() =>
    filterSnippets(
      this.svc.snippets(),
      this.snippetSearch(),
      this.snippetCategory(),
      this.favoritesOnly(),
    ),
  );
  readonly snippetFormOpen = signal(false);
  readonly editingSnippetId = signal<string | null>(null);
  readonly snippetFormError = signal('');
  readonly pendingDeleteSnippet = signal<string | null>(null);
  snipTitle = '';
  snipLanguage = '';
  snipCategory = 'כללי';
  snipCode = '';
  snipExplanation = '';

  openSnippetForm(snippet?: Snippet): void {
    this.editingSnippetId.set(snippet?.id ?? null);
    this.snipTitle = snippet?.title ?? '';
    this.snipLanguage = snippet?.language ?? '';
    this.snipCategory = snippet?.category ?? 'כללי';
    this.snipCode = snippet?.code ?? '';
    this.snipExplanation = snippet?.explanation ?? '';
    this.snippetFormError.set('');
    this.snippetFormOpen.set(true);
  }

  saveSnippet(): void {
    const input = {
      title: this.snipTitle,
      language: this.snipLanguage,
      category: this.snipCategory,
      code: this.snipCode,
      explanation: this.snipExplanation,
    };
    const error = validateSnippet(input);
    if (error) {
      this.snippetFormError.set(error);
      return;
    }
    const editingId = this.editingSnippetId();
    if (editingId) this.svc.updateSnippet(editingId, input);
    else this.svc.addSnippet(input);
    this.snippetFormOpen.set(false);
  }

  deleteSnippet(id: string): void {
    this.svc.deleteSnippet(id);
    this.pendingDeleteSnippet.set(null);
  }

  // --- יומן תקלות ---
  readonly issueSearch = signal('');
  readonly issueStatusFilter = signal<IssueStatus | ''>('');
  readonly issueTagFilter = signal('');
  readonly filteredIssues = computed(() =>
    filterIssues(
      this.svc.issues(),
      this.issueSearch(),
      this.issueStatusFilter(),
      this.issueTagFilter(),
    ),
  );
  readonly counts = computed(() => issueCounts(this.svc.issues()));
  readonly issueFormOpen = signal(false);
  readonly editingIssueId = signal<string | null>(null);
  readonly issueFormError = signal('');
  readonly pendingDeleteIssue = signal<string | null>(null);
  issueTitle = '';
  issueSymptom = '';
  issueCause = '';
  issueSolution = '';
  issueTags = '';
  issueStatus: IssueStatus = 'open';

  openIssueForm(issue?: IssueEntry): void {
    this.editingIssueId.set(issue?.id ?? null);
    this.issueTitle = issue?.title ?? '';
    this.issueSymptom = issue?.symptom ?? '';
    this.issueCause = issue?.cause ?? '';
    this.issueSolution = issue?.solution ?? '';
    this.issueTags = issue?.tags.join(', ') ?? '';
    this.issueStatus = issue?.status ?? 'open';
    this.issueFormError.set('');
    this.issueFormOpen.set(true);
  }

  saveIssue(): void {
    const input = {
      title: this.issueTitle,
      symptom: this.issueSymptom,
      cause: this.issueCause,
      solution: this.issueSolution,
      tags: parseTags(this.issueTags),
      status: this.issueStatus,
    };
    const error = validateIssue(input);
    if (error) {
      this.issueFormError.set(error);
      return;
    }
    const editingId = this.editingIssueId();
    if (editingId) this.svc.updateIssue(editingId, input);
    else this.svc.addIssue(input);
    this.issueFormOpen.set(false);
  }

  deleteIssue(id: string): void {
    this.svc.deleteIssue(id);
    this.pendingDeleteIssue.set(null);
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('he-IL', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  }
}
