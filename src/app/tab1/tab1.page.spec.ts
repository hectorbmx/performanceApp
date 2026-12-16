import { AuthService } from '../services/auth.service';
import { TrainingApiService } from '../services/training-api.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AppearanceService } from '../services/appearance.service';

import { Tab1Page } from './tab1.page';

describe('Tab1Page', () => {
  let component: Tab1Page;
  let fixture: ComponentFixture<Tab1Page>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(Tab1Page);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows GYM without requesting private workouts for a personal account', async () => {
    const api = TestBed.inject(TrainingApiService);
    spyOn(api, 'index');
    expect(TestBed.inject(AuthService).hasCoachAccess()).toBeFalse();
    await component.load();
    expect(api.index).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Abrir GYM');
    expect(fixture.nativeElement.querySelector('.calendar-strip')).toBeNull();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('switches the home card and greeting colors back and forth', () => {
    spyOnProperty(component, 'hasCoachAccess').and.returnValue(true);
    fixture.detectChanges();
    const appearance = TestBed.inject(AppearanceService);
    const previous = appearance.preference();
    appearance.setRoute('/tabs/tab1');
    const button = fixture.nativeElement.querySelector('app-appearance-toggle button');
    const card = fixture.nativeElement.querySelector('.streak-chip');
    const name = fixture.nativeElement.querySelector('.user-name');
    try {
      appearance.setPreference('light');
      expect(getComputedStyle(card).backgroundColor).toBe('rgb(255, 255, 255)');
      button.click();
      fixture.detectChanges();
      expect(getComputedStyle(card).backgroundColor).toBe('rgb(28, 28, 30)');
      expect(getComputedStyle(name).color).toBe('rgb(242, 242, 247)');
      button.click();
      expect(getComputedStyle(name).color).toBe('rgb(28, 28, 30)');
    } finally {
      appearance.setPreference(previous);
      appearance.setRoute('/login');
    }
  });
});
