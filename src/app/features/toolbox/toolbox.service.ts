import { computed, inject, Injectable, signal } from '@angular/core';
import { ProgressService } from '../../core/progress.service';
import { StorageService } from '../../core/storage.service';
import {
  seedIssues,
  type IssueEntry,
  type IssueInput,
} from './issues';
import {
  seedSnippets,
  type Snippet,
  type SnippetInput,
} from './snippets';

const SNIPPETS_KEY = 'toolbox.snippets.v1';
const ISSUES_KEY = 'toolbox.issues.v1';

interface SnippetsData {
  version: 1;
  snippets: Snippet[];
}

interface IssuesData {
  version: 1;
  issues: IssueEntry[];
}

/**
 * Toolbox — קטעי קוד ויומן תקלות.
 * הכול עובר דרך StorageService (SQLite במכשיר, localStorage בדפדפן),
 * ולכן גיבוי ה־JSON מהבית כולל אותם אוטומטית.
 * שים לב: סיסמאות שנוצרות במחולל לא נשמרות כאן ולא בשום מקום אחר.
 */
@Injectable({ providedIn: 'root' })
export class ToolboxService {
  private readonly storage = inject(StorageService);
  private readonly progress = inject(ProgressService);

  private readonly snippetsData = signal<SnippetsData>(this.loadSnippets());
  private readonly issuesData = signal<IssuesData>(this.loadIssues());

  readonly snippets = computed(() => this.snippetsData().snippets);
  readonly issues = computed(() => this.issuesData().issues);
  readonly snippetCategories = computed(() =>
    [...new Set(this.snippets().map((s) => s.category))].sort(),
  );
  readonly issueTags = computed(() =>
    [...new Set(this.issues().flatMap((i) => i.tags))].sort(),
  );

  private loadSnippets(): SnippetsData {
    const saved = this.storage.get<SnippetsData | null>(SNIPPETS_KEY, null);
    if (saved && Array.isArray(saved.snippets)) return saved;
    const fresh: SnippetsData = { version: 1, snippets: seedSnippets() };
    this.storage.set(SNIPPETS_KEY, fresh);
    return fresh;
  }

  private loadIssues(): IssuesData {
    const saved = this.storage.get<IssuesData | null>(ISSUES_KEY, null);
    if (saved && Array.isArray(saved.issues)) return saved;
    const fresh: IssuesData = { version: 1, issues: seedIssues(new Date()) };
    this.storage.set(ISSUES_KEY, fresh);
    return fresh;
  }

  private persistSnippets(snippets: Snippet[]): void {
    const next: SnippetsData = { version: 1, snippets };
    this.snippetsData.set(next);
    this.storage.set(SNIPPETS_KEY, next);
  }

  private persistIssues(issues: IssueEntry[]): void {
    const next: IssuesData = { version: 1, issues };
    this.issuesData.set(next);
    this.storage.set(ISSUES_KEY, next);
  }

  // --- קטעי קוד ---

  addSnippet(input: SnippetInput): void {
    const snippet: Snippet = {
      id: `snippet-${Date.now()}-${this.snippets().length}`,
      title: input.title.trim(),
      language: input.language.trim() || 'טקסט',
      category: input.category.trim() || 'כללי',
      code: input.code,
      explanation: input.explanation.trim(),
      favorite: false,
      seeded: false,
    };
    this.persistSnippets([snippet, ...this.snippets()]);
  }

  updateSnippet(id: string, input: SnippetInput): void {
    this.persistSnippets(
      this.snippets().map((s) =>
        s.id === id
          ? {
              ...s,
              title: input.title.trim(),
              language: input.language.trim() || 'טקסט',
              category: input.category.trim() || 'כללי',
              code: input.code,
              explanation: input.explanation.trim(),
            }
          : s,
      ),
    );
  }

  deleteSnippet(id: string): void {
    this.persistSnippets(this.snippets().filter((s) => s.id !== id));
  }

  toggleSnippetFavorite(id: string): void {
    this.persistSnippets(
      this.snippets().map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)),
    );
  }

  // --- יומן תקלות ---

  addIssue(input: IssueInput): void {
    const now = new Date().toISOString();
    const issue: IssueEntry = {
      id: `issue-${Date.now()}-${this.issues().length}`,
      title: input.title.trim(),
      symptom: input.symptom.trim(),
      cause: input.cause.trim(),
      solution: input.solution.trim(),
      tags: input.tags,
      status: input.status,
      createdAt: now,
      updatedAt: now,
      seeded: false,
    };
    this.persistIssues([issue, ...this.issues()]);
    if (issue.status === 'resolved') this.recordResolved(issue);
  }

  private recordResolved(issue: IssueEntry): void {
    this.progress.record({
      type: 'issue_resolved',
      module: 'toolbox',
      topic: issue.tags[0],
    });
  }

  updateIssue(id: string, input: IssueInput): void {
    const before = this.issues().find((i) => i.id === id);
    const now = new Date().toISOString();
    this.persistIssues(
      this.issues().map((i) =>
        i.id === id
          ? {
              ...i,
              title: input.title.trim(),
              symptom: input.symptom.trim(),
              cause: input.cause.trim(),
              solution: input.solution.trim(),
              tags: input.tags,
              status: input.status,
              updatedAt: now,
            }
          : i,
      ),
    );
    if (before && before.status === 'open' && input.status === 'resolved') {
      this.recordResolved(before);
    }
  }

  deleteIssue(id: string): void {
    this.persistIssues(this.issues().filter((i) => i.id !== id));
  }

  toggleIssueStatus(id: string): void {
    const before = this.issues().find((i) => i.id === id);
    const now = new Date().toISOString();
    this.persistIssues(
      this.issues().map((i) =>
        i.id === id
          ? { ...i, status: i.status === 'open' ? 'resolved' : 'open', updatedAt: now }
          : i,
      ),
    );
    if (before && before.status === 'open') this.recordResolved(before);
  }
}
