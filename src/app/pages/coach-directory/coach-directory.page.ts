import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonRefresher, IonRefresherContent, IonSearchbar, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, searchOutline } from 'ionicons/icons';
import { CoachDirectoryCardComponent } from '../../components/coach-directory-card/coach-directory-card.component';
import { CoachDirectoryCard, CoachDirectoryService } from '../../services/coach-directory.service';

@Component({
  selector: 'app-coach-directory',
  standalone: true,
  imports: [CommonModule, CoachDirectoryCardComponent, IonContent, IonIcon, IonRefresher, IonRefresherContent, IonSearchbar, IonSpinner],
  templateUrl: './coach-directory.page.html',
  styleUrls: ['./coach-directory.page.scss'],
})
export class CoachDirectoryPage {
  private readonly directory = inject(CoachDirectoryService);
  private readonly router = inject(Router);
  private request = 0;
  coaches: CoachDirectoryCard[] = [];
  searchTerm = '';
  loading = false;
  loadingMore = false;
  error: string | null = null;
  page = 1;
  lastPage = 1;
  total = 0;

  constructor() {
    addIcons({ arrowBackOutline, searchOutline });
  }

  ionViewWillEnter(): void {
    void this.load(true);
  }

  back(): void {
    void this.router.navigate(['/tabs/tab1']);
  }

  search(event: CustomEvent): void {
    this.searchTerm = String(event.detail?.value ?? '');
    void this.load(true);
  }

  async refresh(event: CustomEvent): Promise<void> {
    try { await this.load(true); }
    finally { await (event.target as HTMLIonRefresherElement).complete(); }
  }

  async load(reset = false): Promise<void> {
    if (!reset && (this.loadingMore || this.page >= this.lastPage)) return;
    const request = reset ? ++this.request : this.request;
    const nextPage = reset ? 1 : this.page + 1;
    if (reset) this.loading = true;
    else this.loadingMore = true;
    this.error = null;
    try {
      const result = await this.directory.index({ q: this.searchTerm.trim(), page: nextPage, per_page: 12 });
      if (request !== this.request) return;
      this.coaches = reset ? result.data : [...this.coaches, ...result.data];
      this.page = result.meta.current_page;
      this.lastPage = result.meta.last_page;
      this.total = result.meta.total;
    } catch (error: any) {
      if (request === this.request) this.error = error?.message ?? 'No pudimos cargar los coaches.';
    } finally {
      if (request === this.request) {
        this.loading = false;
        this.loadingMore = false;
      }
    }
  }
}
