import { AppearanceToggleComponent } from '../components/appearance-toggle.component';
import { Component, ElementRef, OnDestroy, ViewChild, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router'; // Importar Router
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonList,
  IonItem,IonModal,
  IonLabel,
  IonSpinner,IonButtons,
  IonRefresher,IonButton,
  IonRefresherContent,
  IonIcon,IonText,
} from '@ionic/angular/standalone';
import { Health } from '@capgo/capacitor-health';
import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  timeOutline,
  barbellOutline,
  play, walkOutline, flameOutline, flashOutline, calendarOutline, notificationsOffOutline } from 'ionicons/icons';

import { TrainingApiService, TrainingFeedItemDTO } from '../services/training-api.service';
import { ApiService } from '../services/api.service';
import { AppWorkout, DailyWorkoutResponse } from '../services/daily-workout.types';
import { AuthService } from '../services/auth.service';
import { HealthMetricsService, type HealthMetricKey } from '../services/health-metrics.service';
import { NotificationNavigationService } from '../services/notification-navigation.service';
import { AthleteTipCardDTO, AthleteTipsService, AthleteTipType } from '../services/athlete-tips.service';
import { CoachDirectoryCard, CoachDirectoryService } from '../services/coach-directory.service';
import { CoachDirectoryCardComponent } from '../components/coach-directory-card/coach-directory-card.component';
import type { AppNotificationDTO } from 'src/app/services/auth.service'; // ajusta ruta si aplica
import { useWorkoutCoverOnError, workoutCoverForSession } from 'src/app/workout-covers';

/* =========================
   Tipos locales
========================= */
type CalendarDay = {
  date: string;
  dow: string;
  dom: string;
  isToday: boolean;
};

@Component({
  selector: 'app-tab1',
  standalone: true,
  imports: [
    AppearanceToggleComponent,
    CoachDirectoryCardComponent,
    CommonModule,IonText,
    IonContent,IonButton,
    IonHeader,IonButtons,
    IonTitle,
    IonToolbar,
    IonList,IonModal,
    IonItem,
    IonLabel,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    IonIcon,
  ],
  templateUrl: 'tab1.page.html',
  styleUrls: ['./tab1.page.scss', './home-performance.scss', './home-theme.scss'],
})
export class Tab1Page implements OnDestroy {
  isNotifOpen = false;
  notifCount = computed(() => this.auth.notifications().length);
  notifications = computed(() => this.auth.notifications());
  streak = {
    current: 0,
    best: 0,
    today: {
      assigned: 0,
      completed: 0,
      is_complete: false,
    },
  };

  loading = false;
  errorMsg: string | null = null;
  fallbackCover = 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&q=80';
  readonly workoutCoverForSession = workoutCoverForSession;
  readonly useWorkoutCoverOnError = useWorkoutCoverOnError;

  items: TrainingFeedItemDTO[] = [];
  today: TrainingFeedItemDTO | null = null;
  todayItems: TrainingFeedItemDTO[] = [];
  upcoming: TrainingFeedItemDTO[] = [];
  mode: 'assigned' | 'free' = 'assigned';
  sessionId: number | null = null;
  days: CalendarDay[] = [];
  selectedDate: string | null = null;
  coachSelectedDate: string | null = null;
  appTodayDate: string | null = null;
  activeFeed: 'coach' | 'app' = 'coach';
  appWorkouts: AppWorkout[] = [];
  appWorkoutsLoading = false;
  appWorkoutsError: string | null = null;

  clientName = '';
  clientAvatarUrl: string = '';

  healthToday = {
    steps: 0,
    kcal: 0,
    activeMin: 0,
  };
goals = {
  steps: 10000,
  kcal: 600,
  activeMin: 45,
};

readonly CIRC = 2 * Math.PI * 40; // r=40

  healthLoading = false;
notifEvent: any;
tipsPreview: AthleteTipCardDTO[] = [];
tipsPreviewImageUrls: Record<number, string> = {};
tipsLoading = false;
tipsErrorMsg: string | null = null;
private readonly tipsApi = inject(AthleteTipsService);
private readonly coachesApi = inject(CoachDirectoryService);
coachesPreview: CoachDirectoryCard[] = [];
coachesLoading = false;
coachesError: string | null = null;
currentCoachSlide = 0;
@ViewChild('coachesCarousel') private coachesCarousel?: ElementRef<HTMLDivElement>;

  constructor(
    private trainingApi: TrainingApiService,
    private api: ApiService,
    private auth: AuthService,
    private healthMetrics: HealthMetricsService,
    private notificationNavigation: NotificationNavigationService,
    private router: Router, // Inyectar Router
  ) {
    addIcons({notificationsOffOutline,timeOutline,play,barbellOutline,walkOutline,flameOutline,flashOutline,calendarOutline,notificationsOutline,});

    this.buildDays();
  }

  ngOnDestroy() {
    this.clearTipsPreviewImageUrls();
  }
  openNotifications() {
    
    this.isNotifOpen = true;
  }

  get hasCoachAccess() { return this.auth.hasCoachAccess(); }
  get hasCoachLink() { return !!this.auth.client()?.coach_id; }

  calendarCanSelect(date: string): boolean {
    return this.activeFeed === 'coach' ? this.hasCoachAccess : date === this.appTodayDate;
  }

  selectFeed(feed: 'coach' | 'app'): void {
    if (feed === 'coach' && !this.hasCoachLink) return;
    this.activeFeed = feed;
    this.selectedDate = feed === 'app' ? this.appTodayDate : this.coachSelectedDate;
    if (feed === 'coach') this.computeTodayUpcoming();
  }

  openAppWorkout(workout: AppWorkout): void {
    void this.router.navigate(['/master-workout', workout.version_id]);
  }

  openGym() { void this.router.navigate(['/tabs/gym']); }

  openProfile() {
    this.router.navigate([this.hasCoachAccess ? '/user-profile' : '/account']);
  }

  async openNotification(notification: AppNotificationDTO) {
    this.isNotifOpen = false;
    await this.notificationNavigation.navigateFromAppNotification(notification);
  }

    iconFor(type: AppNotificationDTO['type']) {
    switch (type) {
      case 'danger': return 'alert-circle';
      case 'warning': return 'warning';
      default: return 'information-circle';
    }
  }
    colorFor(type: AppNotificationDTO['type']) {
    switch (type) {
      case 'danger': return 'danger';
      case 'warning': return 'warning';
      default: return 'primary';
    }
  }
  private homeRequest = 0;

  async refreshHome(event: CustomEvent) {
    try { await this.ionViewWillEnter(); }
    finally { await (event.target as HTMLIonRefresherElement).complete(); }
  }

  async ionViewWillEnter() {
    const request = ++this.homeRequest;
    this.streak = { current: 0, best: 0, today: { assigned: 0, completed: 0, is_complete: false } };
    this.today = null;
    this.errorMsg = null;
    this.items = [];
    this.todayItems = [];
    this.upcoming = [];
    this.tipsPreview = [];
    this.coachesPreview = [];
    this.currentCoachSlide = 0;
    this.clearTipsPreviewImageUrls();
    await this.auth.hydrateFromStorage();
    this.clientName = this.auth.getClientDisplayName();
    this.clientAvatarUrl = this.auth.getClientAvatarUrl();


    // 2) refrescar datos "fuente de verdad"
    try {
      await this.auth.me();
      this.clientName = this.auth.getClientDisplayName();
      this.clientAvatarUrl = this.auth.getClientAvatarUrl();

    } catch {
      // aquí puedes decidir: ignorar o forzar logout/redirect
    }

    if (request !== this.homeRequest) return;
    if (!this.hasCoachLink) this.activeFeed = 'app';
    await Promise.all([
      this.load(), this.loadAppWorkouts(), this.loadTipsPreview(), this.loadCoachesPreview(),
      this.hasCoachAccess ? this.loadHealthToday() : undefined,
    ]);
  }

  private async loadStreak(request: number) {
    try {
      const res = await this.trainingApi.streak();
      if (request === this.homeRequest && res?.ok && res.data) {
        this.streak = {
          current: res.data.current ?? 0,
          best: res.data.best ?? 0,
          today: res.data.today ?? this.streak.today,
        };
      }
    } catch (err) {
      console.warn('No se pudo cargar la racha', err);
    }
  }
  private async loadHealthToday() {
    this.healthLoading = true;

    try {
      const today = await this.healthMetrics.getToday();
      this.healthToday = {
        steps: today.steps,
        kcal: today.calories,
        activeMin: today.active_minutes,
      };
      await this.healthMetrics.sync([today]);
    } catch (err) {
      console.warn('No se pudieron cargar metricas de salud', err);
    } finally {
      this.healthLoading = false;
    }
  }

  openMetric(metric: HealthMetricKey) {
    this.router.navigate(['/health-history', metric]);
  }

  private async testHealthToday() {
  console.log('🧪 Health test: START');

  try {
    const availability = await Health.isAvailable();
    console.log('🧪 Health isAvailable ->', availability);

    if (!availability.available) {
      console.log('🧪 Health NOT available: STOP');
      return;
    }

    console.log('🧪 Requesting authorization...');
    const authRes = await Health.requestAuthorization({
      read: ['steps', 'calories'],
      write: [],
    });
    console.log('🧪 Authorization result ->', authRes);

    const startDate = this.startOfTodayISO();
    const endDate = this.endOfTodayISO();
    console.log('🧪 Range ->', { startDate, endDate });

    const stepsAgg = await Health.queryAggregated({
      dataType: 'steps',
      startDate,
      endDate,
      bucket: 'day',
      aggregation: 'sum',
    });
    console.log('🧪 Steps aggregated ->', stepsAgg);

    const caloriesAgg = await Health.queryAggregated({
      dataType: 'calories',
      startDate,
      endDate,
      bucket: 'day',
      aggregation: 'sum',
    });
    console.log('🧪 Calories aggregated ->', caloriesAgg);

    const stepsToday = stepsAgg.samples?.[0]?.value ?? 0;
    const caloriesToday = caloriesAgg.samples?.[0]?.value ?? 0;

    console.log('✅ Health TODAY -> steps:', stepsToday);
    console.log('✅ Health TODAY -> kcal:', caloriesToday);

    this.healthToday.steps = Math.round(stepsToday);
    this.healthToday.kcal = Math.round(caloriesToday);

    // Stage 1 “ACTIVE”: como hoy no estamos leyendo appleExerciseTime (aún),
    // lo dejamos en 0 por ahora o lo calculamos con workouts cuando lo activemos.
    this.healthToday.activeMin = 0;

  } catch (err) {
    console.error('❌ Health test ERROR:', err);
  } finally {
    console.log('🧪 Health test: END');
  }
}

 private startOfTodayISO(): string {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }

  private endOfTodayISO(): string {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.toISOString();
  }

  private buildDays(todayIso?: string) {
    const now = todayIso ? new Date(`${todayIso}T12:00:00`) : new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - 2);

    const list: CalendarDay[] = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');

      const iso = `${yyyy}-${mm}-${dd}`;
      const isToday =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();

      list.push({
        date: iso,
        dow: d.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''),
        dom: String(d.getDate()),
        isToday,
      });
    }

    this.days = list;
    this.selectedDate = list.find(d => d.isToday)?.date ?? null;
    if (!todayIso) {
      this.coachSelectedDate = this.selectedDate;
      this.appTodayDate = this.selectedDate;
    }
  }

  selectDay(date: string) {
    if (!this.calendarCanSelect(date)) return;
    this.selectedDate = date;
    if (this.activeFeed === 'coach') {
      this.coachSelectedDate = date;
      this.computeTodayUpcoming();
    }
  }

// private computeTodayUpcoming() {
//   const sorted = [...this.items].sort((a, b) => {
//     const ad = a.scheduled_for ?? '9999-12-31';
//     const bd = b.scheduled_for ?? '9999-12-31';
//     return ad.localeCompare(bd);
//   });

//   const baseDate = this.selectedDate; // YYYY-MM-DD

//   // 1) TODAY: SOLO match exacto del día seleccionado
//   this.today = baseDate
//     ? (sorted.find(x => x.scheduled_for === baseDate) ?? null)
//     : null;

//   // 2) UPCOMING: SOLO días futuros respecto a la fecha seleccionada
//   // (si baseDate no existe, upcoming vacío)
//   this.upcoming = baseDate
//     ? sorted
//         .filter(x => !!x.scheduled_for && x.scheduled_for > baseDate)
//         .slice(0, 2)
//     : [];
// }

private computeTodayUpcoming() {
  const sorted = [...this.items].sort((a, b) => {
    const ad = a.scheduled_for ?? '9999-12-31';
    const bd = b.scheduled_for ?? '9999-12-31';
    return ad.localeCompare(bd);
  });

  const baseDate = this.selectedDate; // YYYY-MM-DD

  // 1) TODAY: Filtramos TODOS los que coincidan con la fecha, no solo el primero
  this.todayItems = baseDate
    ? sorted.filter(x => x.scheduled_for === baseDate)
    : [];

  // 2) UPCOMING: Días futuros
  this.upcoming = baseDate
    ? sorted
        .filter(x => !!x.scheduled_for && x.scheduled_for > baseDate)
        .slice(0, 2)
    : [];
}

// Actualiza también el método startToday para que acepte un item específico
async startWorkout(item: TrainingFeedItemDTO) {
  const assignmentId = item?.assignment_id ?? null;
  const sessionId = item?.training_session?.id ?? null;

  if (assignmentId) {
    await this.router.navigate(['/training-details', assignmentId]);
    return;
  }
  if (sessionId) {
    await this.router.navigate(['/training-details/free', sessionId]);
    return;
  }
}

  async loadAppWorkouts(): Promise<void> {
    const request = this.homeRequest;
    this.appWorkoutsLoading = true;
    this.appWorkoutsError = null;
    try {
      const response = await this.api.get<DailyWorkoutResponse>('app/daily-workout');
      if (request !== this.homeRequest) return;
      this.appWorkouts = response.data ?? [];
      this.appTodayDate = response.date;
      this.buildDays(response.date);
      this.selectedDate = this.activeFeed === 'app' ? response.date : this.coachSelectedDate;
      if (this.activeFeed === 'coach') this.computeTodayUpcoming();
    } catch (error: any) {
      if (request !== this.homeRequest) return;
      this.appWorkouts = [];
      this.appWorkoutsError = error?.message ?? 'No pudimos cargar los entrenamientos de la app.';
    } finally {
      if (request === this.homeRequest) this.appWorkoutsLoading = false;
    }
  }

  async load() {
    const request = this.homeRequest;
    this.loading = this.hasCoachAccess;
    if (!this.hasCoachAccess) return;
    try {
      const res = await this.trainingApi.index(undefined, { suppressMembershipRedirect: true });
      if (request !== this.homeRequest || !this.hasCoachAccess) return;
      this.items = res.data ?? [];
      this.computeTodayUpcoming();
      await this.loadStreak(request);
    } catch (e: any) {
      if (request !== this.homeRequest) return;
      if (e?.code === 'membership_expired') this.auth.coachServiceAllowed.set(false);
      else this.errorMsg = e?.message ?? 'Error cargando entrenamientos';
    } finally {
      if (request === this.homeRequest) this.loading = false;
    }
  }

async loadTipsPreview() {
  const request = this.homeRequest;
  this.tipsLoading = true;
  this.tipsErrorMsg = null;

  try {
    const res = await this.tipsApi.index({ per_page: 3 });
    if (request !== this.homeRequest) return;
    this.clearTipsPreviewImageUrls();
    this.tipsPreview = res.data ?? [];
    await this.loadTipsPreviewImages();
  } catch (e: any) {
    if (request !== this.homeRequest) return;
    this.clearTipsPreviewImageUrls();
    this.tipsPreview = [];
    this.tipsErrorMsg = e?.message ?? 'No se pudieron cargar los tips';
  } finally {
    this.tipsLoading = false;
  }
}

async openTips() {
  await this.router.navigate(['/tabs/tips']);
}

async loadCoachesPreview(): Promise<void> {
  const request = this.homeRequest;
  this.coachesLoading = true;
  this.coachesError = null;
  try {
    const result = await this.coachesApi.index({ per_page: 3 });
    if (request === this.homeRequest) {
      this.coachesPreview = result.data;
      this.currentCoachSlide = 0;
    }
  } catch (error: any) {
    if (request === this.homeRequest) {
      this.coachesPreview = [];
      this.coachesError = error?.message ?? 'No pudimos cargar los coaches.';
    }
  } finally {
    if (request === this.homeRequest) this.coachesLoading = false;
  }
}

openCoachesDirectory(): void {
  void this.router.navigate(['/tabs/coaches']);
}

onCoachesScroll(event: Event): void {
  const viewport = event.target as HTMLDivElement;
  const slides = Array.from(viewport.querySelectorAll<HTMLElement>('app-coach-directory-card'));
  if (!slides.length) return;
  const origin = slides[0].offsetLeft;
  this.currentCoachSlide = slides.reduce((closest, slide, index) =>
    Math.abs(slide.offsetLeft - origin - viewport.scrollLeft) < Math.abs(slides[closest].offsetLeft - origin - viewport.scrollLeft)
      ? index : closest, 0);
}

selectCoachSlide(index: number): void {
  const viewport = this.coachesCarousel?.nativeElement;
  const slide = viewport?.querySelectorAll<HTMLElement>('app-coach-directory-card')[index];
  if (!viewport || !slide) return;
  const firstSlide = viewport.querySelector<HTMLElement>('app-coach-directory-card');
  viewport.scrollTo({ left: slide.offsetLeft - (firstSlide?.offsetLeft ?? 0), behavior: 'smooth' });
  this.currentCoachSlide = index;
}

async openTip(tip: AthleteTipCardDTO) {
  await this.router.navigate(['/tips', tip.id]);
}

async openActivityCalendar() {
  await this.router.navigate(['/activity-calendar']);
}

tipTypeLabel(type: AthleteTipType): string {
  switch (type) {
    case 'news':
      return 'Noticia';
    case 'note':
      return 'Nota';
    default:
      return 'Consejo';
  }
}

tipScopeLabel(tip: AthleteTipCardDTO): string {
  return tip.scope === 'global' ? 'General' : 'De tu coach';
}

tipExpirationLabel(tip: AthleteTipCardDTO): string | null {
  if (!tip.expires_at) {
    return null;
  }

  const date = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(tip.expires_at));

  return `Expira ${date}`;
}

tipPreviewBackground(tip: AthleteTipCardDTO): string | null {
  const url = this.tipsPreviewImageUrls[tip.id];
  return url ? `url("${url}")` : null;
}

private async loadTipsPreviewImages() {
  await Promise.all(this.tipsPreview.map(async tip => {
    if (!tip.image_url || this.tipsPreviewImageUrls[tip.id]) {
      return;
    }

    try {
      const blob = await this.tipsApi.imageBlob(tip.id);
      if (!this.tipsPreview.includes(tip)) return;
      this.tipsPreviewImageUrls[tip.id] = this.tipsApi.objectUrlFor(blob);
    } catch (err) {
      console.warn('No se pudo cargar imagen de tip en home', tip.id, err);
    }
  }));
}

private clearTipsPreviewImageUrls() {
  Object.values(this.tipsPreviewImageUrls).forEach(url => this.tipsApi.revokeObjectUrl(url));
  this.tipsPreviewImageUrls = {};
}


async startToday() {
  const assignmentId = this.today?.assignment_id ?? null;
  const sessionId = this.today?.training_session?.id ?? null;

  if (assignmentId) {
    await this.router.navigate(['/training-details', assignmentId]);
    return;
  }

  if (sessionId) {
    await this.router.navigate(['/training-details/free', sessionId]);
    return;
  }

  console.warn('No hay assignment_id ni training_session.id disponible');
}


  async goToWorkout(item: TrainingFeedItemDTO) {
  const assignmentId = item?.assignment_id ?? null;
  const sessionId = item?.training_session?.id ?? null;

  if (assignmentId) {
    await this.router.navigate(['/training-details', assignmentId]);
    return;
  }

  if (sessionId) {
    await this.router.navigate(['/training-details/free', sessionId]);
    return;
  }

  console.warn('No hay assignment_id ni training_session.id disponible');
}

  onImgError(ev: Event) {
  (ev.target as HTMLImageElement).src = this.fallbackCover;
}
progressPct(value: number, goal: number) {
  if (!goal) return 0;
  return Math.max(0, Math.min(1, value / goal));
}

dashOffset(value: number, goal: number) {
  const pct = this.progressPct(value, goal);
  return this.CIRC * (1 - pct);
}


}

