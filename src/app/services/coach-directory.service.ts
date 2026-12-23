import { inject, Injectable } from '@angular/core';
import { ApiService } from './api.service';

export interface CoachDirectoryCard {
  id: number;
  display_name: string;
  headline: string | null;
  bio: string;
  specialties: string[];
  city: string | null;
  state: string | null;
  service_mode: 'online' | 'in_person' | 'both' | null;
  years_experience: number | null;
  has_photo: boolean;
  facebook_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  whatsapp_url: string | null;
  is_demo: boolean;
}

export interface CoachDirectoryPage {
  data: CoachDirectoryCard[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

@Injectable({ providedIn: 'root' })
export class CoachDirectoryService {
  private readonly api = inject(ApiService);

  index(params: { q?: string; page?: number; per_page?: number } = {}): Promise<CoachDirectoryPage> {
    return this.api.get<CoachDirectoryPage>('app/coaches', params);
  }

  photo(id: number): Promise<Blob> {
    return this.api.getBlob(`app/coaches/${id}/photo`);
  }
}
