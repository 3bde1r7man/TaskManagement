import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UserPicker } from './user-picker';

const body = {
  isSuccess: true,
  message: 'ok',
  errors: [],
  data: [
    { id: 1, name: 'Ada Admin', email: 'ada@example.com', role: 'Admin' },
    { id: 2, name: 'Bo User', email: 'bo@example.com', role: 'User' },
    { id: 3, name: 'Cy User', email: 'cy@example.com', role: 'User' },
  ],
};

describe('UserPicker', () => {
  function setup(exclude: number[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(UserPicker);
    fixture.componentRef.setInput('exclude', exclude);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/User').flush(body);
    fixture.detectChanges();
    return fixture;
  }

  it('lists people from GET /api/User, minus the excluded ones', () => {
    const el = setup([2]).nativeElement as HTMLElement;
    const options = Array.from(el.querySelectorAll('option')).map((o) => o.textContent?.trim());
    expect(options).toEqual(['Choose a person…', 'Ada Admin (ada@example.com)', 'Cy User (cy@example.com)']);
  });

  it('emits the chosen id', () => {
    const fixture = setup([]);
    const el = fixture.nativeElement as HTMLElement;
    const picked: number[] = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));

    const select = el.querySelector('select') as HTMLSelectElement;
    select.value = '3';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (el.querySelector('button') as HTMLButtonElement).click();

    expect(picked).toEqual([3]);
  });

  it('says so when nobody is left to add', () => {
    const el = setup([1, 2, 3]).nativeElement as HTMLElement;
    expect(el.querySelector('select')).toBeNull();
    expect(el.textContent).toContain('Everyone is already added.');
  });
});
