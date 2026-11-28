import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface NavItem {
  label: string;
  path: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly nav: NavItem[] = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Topics', path: '/topics' },
    { label: 'Projects', path: '/projects' },
    { label: 'Channel', path: '/channel' },
  ];

  /** Roadmap modules from PLAN.md, shown so the studio layout is visible early. */
  protected readonly upcoming = [
    'Research',
    'Script Editor',
    'Scene Editor',
    'Media Library',
    'Render Center',
  ];
}
