import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { RoleFormDialog } from './role-form-dialog';
import { RolesService } from '../../services/roles.service';

/** #3214: typing in the role code kept the generated code and appended the typed text. */
describe('RoleFormDialog role code', () => {
  let fixture: ComponentFixture<RoleFormDialog>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [RoleFormDialog],
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        {
          provide: RolesService,
          useValue: {
            offeredKeys: () => new Set<string>(),
            grantableKeys: () => new Set<string>(),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(RoleFormDialog);
    fixture.componentRef.setInput('mode', 'create');
    await fixture.whenStable();
  });

  const el = (id: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`#${id}`);

  async function type(input: HTMLInputElement, value: string): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('suggests the code from the English name', async () => {
    await type(el('role-form-name-en')!, 'Sales Rep');
    expect(el('role-form-code')!.value).toBe('SALES_REP');
  });

  it('clearing the code and typing keeps only what was typed', async () => {
    await type(el('role-form-name-en')!, 'Sales Rep');
    const code = el('role-form-code')!;
    await type(code, '');
    await type(code, 'QA_REG_DUP_TEST');
    expect(code.value).toBe('QA_REG_DUP_TEST');
  });

  it('focusing the suggested code selects it, so typing replaces it', async () => {
    await type(el('role-form-name-en')!, 'Sales Rep');
    const code = el('role-form-code')!;
    code.dispatchEvent(new FocusEvent('focus'));
    expect([code.selectionStart, code.selectionEnd]).toEqual([0, 'SALES_REP'.length]);
  });
});
