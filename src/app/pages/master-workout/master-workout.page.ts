import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { barbellOutline, flashOutline, fitnessOutline, timeOutline } from 'ionicons/icons';
import { ApiService } from '../../services/api.service';
import { AppWorkout, AppWorkoutResult, AppWorkoutScore, DailyWorkoutDetailResponse } from '../../services/daily-workout.types';
import { useWorkoutCoverOnError, workoutCoverForSession } from '../../workout-covers';

@Component({
  selector: 'app-master-workout',
  standalone: true,
  imports: [CommonModule, FormsModule, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar],
  templateUrl: './master-workout.page.html',
  styleUrls: [
    '../training-details/training-details.page.scss',
    '../training-details/training-controls.scss',
    '../training-details/training-theme.scss',
    './master-workout.page.scss',
  ],
})
export class MasterWorkoutPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  readonly fallbackCover = workoutCoverForSession;
  readonly coverError = useWorkoutCoverOnError;
  workout: AppWorkout | null = null;
  date = '';
  loading = false;
  error: string | null = null;
  results: AppWorkoutResult[] = [];
  selected: { kind: 'section' | 'exercise'; index: number; name: string; score: AppWorkoutScore } | null = null;
  editingValue = '';
  editingNotes = '';
  resultError: string | null = null;
  saving = false;

  constructor() {
    addIcons({ timeOutline, barbellOutline, flashOutline, fitnessOutline });
  }

  async ionViewWillEnter(): Promise<void> {
    const versionId = Number(this.route.snapshot.paramMap.get('versionId'));
    if (!Number.isSafeInteger(versionId) || versionId <= 0) {
      this.error = 'Entrenamiento no válido.';
      return;
    }
    this.loading = true;
    this.error = null;
    this.selected = null;
    try {
      const response = await this.api.get<DailyWorkoutDetailResponse>(`app/daily-workout/${versionId}`);
      this.workout = response.workout;
      this.results = response.results ?? [];
      this.date = response.date;
    } catch (error: any) {
      this.workout = null;
      this.results = [];
      this.error = error?.message ?? 'No pudimos cargar el entrenamiento.';
    } finally {
      this.loading = false;
    }
  }

  get sectionCount(): number {
    return this.workout?.format === 'training'
      ? this.workout.sections?.length ?? 0
      : this.workout?.exercises?.length ?? 0;
  }

  get scoredCount(): number {
    const items = this.workout?.format === 'training' ? this.workout.sections : this.workout?.exercises;
    return items?.filter(item => item.score?.enabled).length ?? 0;
  }

  get completedCount(): number {
    return this.results.length;
  }

  resultFor(kind: 'section' | 'exercise', index: number): AppWorkoutResult | undefined {
    return this.results.find(result => result.item_kind === kind && result.item_index === index);
  }

  openResult(kind: 'section' | 'exercise', index: number, name: string, score?: AppWorkoutScore): void {
    if (!score?.enabled) return;
    const result = this.resultFor(kind, index);
    this.selected = { kind, index, name, score };
    this.editingValue = result ? (score.result_type === 'time' ? this.formatTime(result.value) : String(result.value)) : '';
    this.editingNotes = result?.notes ?? '';
    this.resultError = null;
  }

  closeResult(): void {
    if (this.saving) return;
    this.selected = null;
    this.resultError = null;
  }

  private formatTime(value: string | number): string {
    if (typeof value === 'string' && value.includes(':')) return value;
    const seconds = Number(value);
    if (!Number.isFinite(seconds) || seconds < 0) return String(value);
    const two = (part: number) => String(part).padStart(2, '0');
    const minutes = Math.floor(seconds / 60);
    return minutes >= 60
      ? `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`
      : `${two(minutes)}:${two(seconds % 60)}`;
  }

  resultValue(result: AppWorkoutResult): string {
    return result.result_type === 'time' ? this.formatTime(result.value) : String(result.value);
  }

  inputType(score: AppWorkoutScore): 'number' | 'text' {
    return ['reps', 'rounds', 'sets', 'weight', 'distance', 'calories', 'points'].includes(score.result_type ?? '') ? 'number' : 'text';
  }

  inputStep(score: AppWorkoutScore): string | null {
    if (['reps', 'rounds', 'sets'].includes(score.result_type ?? '')) return '1';
    return this.inputType(score) === 'number' ? 'any' : null;
  }

  inputMode(score: AppWorkoutScore): string {
    if (['time', 'reps', 'rounds', 'sets'].includes(score.result_type ?? '')) return 'numeric';
    return this.inputType(score) === 'number' ? 'decimal' : 'text';
  }

  inputHint(score: AppWorkoutScore): string {
    return score.result_type === 'time' ? '(mm:ss o hh:mm:ss)' : score.unit ? `(${score.unit})` : '';
  }

  async saveResult(): Promise<void> {
    const selected = this.selected;
    if (!selected || !this.workout || this.saving) return;
    const value = String(this.editingValue ?? '').trim().replace(',', '.');
    const type = selected.score.result_type;
    if (!value) { this.resultError = 'Captura un resultado.'; return; }
    if (type === 'time' && !/^\d+:[0-5]\d(?::[0-5]\d)?$/.test(value)) {
      this.resultError = 'Escribe el tiempo como mm:ss o hh:mm:ss.'; return;
    }
    if (['reps', 'rounds', 'sets'].includes(type ?? '') && !/^(0|[1-9]\d*)$/.test(value)) {
      this.resultError = 'Escribe un número entero.'; return;
    }
    if (['weight', 'distance', 'calories', 'points'].includes(type ?? '') && !/^\d+(?:\.\d{1,3})?$/.test(value)) {
      this.resultError = 'Escribe un número con hasta tres decimales.'; return;
    }
    this.saving = true;
    this.resultError = null;
    try {
      const response = await this.api.post<{ result: AppWorkoutResult }>(`app/daily-workout/${this.workout.version_id}/results`, {
        item_kind: selected.kind, item_index: selected.index, value,
        notes: this.editingNotes.trim() || null,
      });
      this.results = this.results.filter(result => result.item_kind !== selected.kind || result.item_index !== selected.index);
      this.results.push(response.result);
      this.selected = null;
    } catch (error: any) {
      this.resultError = error?.message ?? 'No pudimos guardar el resultado.';
    } finally {
      this.saving = false;
    }
  }

  get levelLabel(): string {
    return ({ beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' } as Record<string, string>)[this.workout?.level ?? ''] ?? this.workout?.level ?? '';
  }

  get formatLabel(): string {
    return this.workout?.format === 'training' ? 'CrossFit' : 'Gym';
  }

  get modeLabel(): string | null {
    const mode = this.workout?.training_mode;
    return mode ? ({ amrap: 'AMRAP', emom: 'EMOM', for_time: 'For time', rft: 'Rondas por tiempo', custom: 'Personalizado' } as Record<string, string>)[mode] ?? mode : null;
  }
}
