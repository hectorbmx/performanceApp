import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logoFacebook, logoInstagram, logoWhatsapp, logoYoutube, locationOutline } from 'ionicons/icons';
import { CoachDirectoryCard, CoachDirectoryService } from '../../services/coach-directory.service';

@Component({
  selector: 'app-coach-directory-card',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './coach-directory-card.component.html',
  styleUrl: './coach-directory-card.component.scss',
  host: { '[class.compact]': 'compact' },
})
export class CoachDirectoryCardComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) coach!: CoachDirectoryCard;
  @Input() compact = false;
  private readonly directory = inject(CoachDirectoryService);
  private request = 0;
  photoUrl: string | null = null;

  readonly labels: Record<string, string> = {
    crossfit: 'CrossFit', strength: 'Fuerza', weightlifting: 'Halterofilia',
    conditioning: 'Acondicionamiento', mobility: 'Movilidad',
  };

  constructor() {
    addIcons({ logoFacebook, logoInstagram, logoWhatsapp, logoYoutube, locationOutline });
  }

  get initial(): string {
    return this.coach?.display_name?.trim().charAt(0).toUpperCase() || 'C';
  }

  get location(): string {
    return [this.coach.city, this.coach.state].filter(Boolean).join(', ');
  }

  ngOnChanges(): void {
    const request = ++this.request;
    if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
    this.photoUrl = null;
    if (!this.coach?.has_photo) return;
    void this.directory.photo(this.coach.id).then(blob => {
      if (request === this.request) this.photoUrl = URL.createObjectURL(blob);
    }).catch(() => undefined);
  }

  ngOnDestroy(): void {
    this.request++;
    if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
  }
}
