import { HttpClient, HttpContext } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../../constants/api-routes';
import { ApiResponse } from '../../models/api-response.model';
import { SILENT_ERROR } from '../error/http-context';
import { SKIP_LOADING } from '../loading/loading-context';
import { unwrapData } from './unwrap';

/** GET /geo/cities — GeoAreaDto. Platform reference data: the same list for every company. */
export interface GeoArea {
  id: string;
  parentId: string | null;
  type: string;
  code: string;
  nameAr: string;
  nameEn: string;
}

/** Read-only geography lookups from the Lookup module. */
@Service()
export class GeoApi {
  private readonly http = inject(HttpClient);

  /**
   * Every active city. Callers show their own inline error and retry next to the field, so
   * this stays off the global loading bar and error toast.
   */
  cities(): Observable<GeoArea[]> {
    return this.http
      .get<ApiResponse<GeoArea[]>>(API_ROUTES.geoCities, {
        withCredentials: true,
        context: new HttpContext().set(SKIP_LOADING, true).set(SILENT_ERROR, true),
      })
      .pipe(unwrapData());
  }
}
