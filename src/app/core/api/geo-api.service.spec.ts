import { HttpClient, HttpContext } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of } from 'rxjs';
import { API_ROUTES } from '../../constants/api-routes';
import { SILENT_ERROR } from '../error/http-context';
import { SKIP_LOADING } from '../loading/loading-context';
import { GeoApi, GeoArea } from './geo-api.service';

describe('GeoApi', () => {
  const riyadh: GeoArea = {
    id: 'c1',
    parentId: null,
    type: 'City',
    code: 'RUH',
    nameAr: 'الرياض',
    nameEn: 'Riyadh',
  };

  it('reads the cities quietly and unwraps the envelope', async () => {
    let url = '';
    let context: HttpContext | undefined;
    const http = {
      get: (target: string, options: { context?: HttpContext }): Observable<unknown> => {
        url = target;
        context = options.context;
        return of({ statusCode: 200, message: 'ok', data: [riyadh] });
      },
    } as unknown as HttpClient;

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        GeoApi,
        { provide: HttpClient, useValue: http },
      ],
    });

    expect(await firstValueFrom(TestBed.inject(GeoApi).cities())).toEqual([riyadh]);
    expect(url).toBe(API_ROUTES.geoCities);
    expect(context?.get(SILENT_ERROR)).toBe(true);
    expect(context?.get(SKIP_LOADING)).toBe(true);
  });
});
