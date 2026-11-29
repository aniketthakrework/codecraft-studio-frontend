import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { estimateSpokenWords, formatDuration, humanize } from '../../../shared/format';
import { ProjectContext } from './project-context';

interface NextStep {
  title: string;
  text: string;
  link?: string;
  action?: string;
}

/** Project details and what to do next in the production pipeline. */
@Component({
  selector: 'app-project-overview',
  imports: [RouterLink, DatePipe],
  template: `
    @if (ctx.project(); as p) {
      <div class="grid">
        <div class="card next">
          <span class="eyebrow">Next step</span>
          <h2>{{ next().title }}</h2>
          <p class="muted">{{ next().text }}</p>
          @if (next().link) {
            <a [routerLink]="next().link" class="btn btn-primary btn-sm">{{ next().action }}</a>
          }
        </div>

        <dl class="card details">
          <div>
            <dt>Format</dt>
            <dd>{{ humanize(p.videoFormat) }}</dd>
          </div>
          <div>
            <dt>Target duration</dt>
            <dd>
              {{ formatDuration(p.targetDurationSeconds) }}
              <span class="faint">≈ {{ words() }} words</span>
            </dd>
          </div>
          <div>
            <dt>Audience</dt>
            <dd>{{ humanize(p.audienceLevel) }}</dd>
          </div>
          <div>
            <dt>Visual style</dt>
            <dd>{{ humanize(p.visualStyle) }}</dd>
          </div>
          <div>
            <dt>Language</dt>
            <dd class="mono">{{ p.language }}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{{ p.createdAt | date: 'MMM d, y' }}</dd>
          </div>
          <div>
            <dt>Updated</dt>
            <dd>{{ p.updatedAt | date: 'MMM d, y HH:mm' }}</dd>
          </div>
        </dl>
      </div>
    }
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
      gap: 20px;
    }
    @media (max-width: 900px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    .next {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
    .next p {
      margin: 0;
    }
    .details {
      margin: 0;
      display: grid;
      gap: 12px;
    }
    .details div {
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    dt {
      color: var(--text-muted);
    }
    dd {
      margin: 0;
      text-align: right;
    }
  `,
})
export class ProjectOverview {
  protected readonly ctx = inject(ProjectContext);
  protected readonly humanize = humanize;
  protected readonly formatDuration = formatDuration;

  protected readonly words = computed(() =>
    estimateSpokenWords(this.ctx.project()?.targetDurationSeconds ?? 0),
  );

  protected readonly next = computed<NextStep>(() => {
    switch (this.ctx.project()?.status) {
      case 'DRAFT':
        return {
          title: 'Research the topic',
          text: 'Collect authoritative sources and a fact-checked brief before writing the script.',
          link: '../research',
          action: 'Start research',
        };
      case 'RESEARCHING':
        return {
          title: 'Research in progress',
          text: 'Sources are being read and the brief written. You can follow progress on the Research tab.',
          link: '../research',
          action: 'View progress',
        };
      case 'RESEARCH_READY':
        return {
          title: 'Review the research',
          text: 'Verify or reject each fact, then generate the script from the verified ones.',
          link: '../script',
          action: 'Write the script',
        };
      case 'SCRIPT_GENERATING':
        return {
          title: 'Script being written',
          text: 'The AI is writing from your verified facts. Follow progress on the Script tab.',
          link: '../script',
          action: 'View progress',
        };
      case 'SCRIPT_REVIEW':
        return {
          title: 'Review the script',
          text: 'Read it aloud, edit or rewrite sections, check the length, then approve it.',
          link: '../script',
          action: 'Open script',
        };
      case 'SCRIPT_APPROVED':
        return {
          title: 'Plan the scenes',
          text: 'Split the approved script into scenes and decide what is on screen for each.',
          link: '../scenes',
          action: 'Plan scenes',
        };
      case 'EXPORTED':
        return {
          title: 'Ready to upload',
          text: 'The export package is ready. Upload it in YouTube Studio.',
          link: '../publish',
          action: 'Open package',
        };
      case 'RENDERING':
        return {
          title: 'Rendering the video',
          text: 'FFmpeg is assembling the scenes. Follow progress on the Render tab.',
          link: '../render',
          action: 'View progress',
        };
      case 'VIDEO_REVIEW':
        return {
          title: 'Review the video',
          text: 'Watch the render with subtitles, fix any scene, then approve it.',
          link: '../render',
          action: 'Watch video',
        };
      case 'APPROVED':
        return {
          title: 'Video approved',
          text: 'Make the thumbnail, write the YouTube details and export the package on the Publish tab.',
          link: '../publish',
          action: 'Open Publish',
        };
      default:
        return {
          title: 'More stages coming',
          text: 'Export and YouTube metadata arrive in the next milestone.',
        };
    }
  });
}
