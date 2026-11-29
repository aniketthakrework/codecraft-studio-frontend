import { Injectable, inject, signal } from '@angular/core';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Project } from '../../../core/api/models';
import { ProjectApi } from '../../../core/api/project-api';

/**
 * The project shown in the workspace, shared by the header and every tab. Provided by
 * {@link ProjectWorkspace}, so each open workspace has its own instance.
 */
@Injectable()
export class ProjectContext {
  private readonly api = inject(ProjectApi);
  private id: string | null = null;

  readonly project = signal<Project | null>(null);
  readonly loading = signal(true);
  readonly error = signal<ApiError | null>(null);

  load(id: string): void {
    this.id = id;
    this.loading.set(true);
    this.error.set(null);
    this.fetch();
  }

  /** Refresh after a tab changed the project (e.g. research moved its status). */
  reload(): void {
    if (this.id) {
      this.fetch();
    }
  }

  private fetch(): void {
    this.api.get(this.id!).subscribe({
      next: (project) => {
        this.project.set(project);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }
}
