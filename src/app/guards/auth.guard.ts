import { inject } from '@angular/core';
import { Router, CanMatchFn, RedirectCommand } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanMatchFn = async (_route, segments) => {
  const auth=inject(AuthService);const router=inject(Router);
  if(!await auth.isLoggedIn()) return new RedirectCommand(router.createUrlTree(['/login']), {
    replaceUrl:true,state:{redirectUrl:'/'+segments.map(segment=>segment.path).join('/')},
  });
  const actor=await auth.getActorType();
  const first = segments[0]?.path;
  if (actor === 'coach') {
    return ['coach', 'timer'].includes(first) || router.parseUrl(await auth.getDefaultRoute());
  }
  if (actor !== 'client') return router.parseUrl('/login');
  if (first === 'coach') return router.parseUrl('/tabs');

  const personal = ['account', 'timer', 'tips', 'workout-builder', 'workout-recorder', 'workout-progress'];
  if (personal.includes(first)) return true;
  if (first === 'tabs' && segments[1]?.path !== 'tab3') return true;
  if (first === 'subscription-history' && auth.client()?.id) return true;
  return auth.hasCoachAccess() || router.parseUrl('/tabs');
};
