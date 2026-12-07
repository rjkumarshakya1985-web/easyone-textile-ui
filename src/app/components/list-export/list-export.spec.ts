import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { TableDataRequest } from '../../model/request/table-datafilter-request.model';
import { ListExport, ListExportConfig } from './list-export';

describe('ListExport', () => {
  let fixture: ComponentFixture<ListExport<{ name: string }>>;
  const query: TableDataRequest = {
    pageIndex: 4,
    pageSize: 30,
    search: 'cotton',
    sortField: 'name',
    sortOrder: -1,
    filters: { isActive: 'true' },
  };
  const load = jasmine.createSpy('load').and.returnValue(of({ result: [], totalRows: 0 }));
  const config: ListExportConfig<{ name: string }> = {
    title: 'Supplier Products',
    fileName: 'supplier-products',
    query: () => query,
    load,
    columns: [{ label: 'Product', value: row => row.name }],
  };

  beforeEach(() => {
    load.calls.reset();
    TestBed.configureTestingModule({
      imports: [ListExport],
      providers: [provideZonelessChangeDetection(), provideNoopAnimations()],
    });
    fixture = TestBed.createComponent(ListExport<{ name: string }>);
    fixture.componentRef.setInput('config', config);
    fixture.detectChanges();
  });

  async function clickButton(label: string, root: ParentNode): Promise<void> {
    const button = Array.from(root.querySelectorAll('button'))
      .find(candidate => candidate.textContent?.trim() === label);
    expect(button).withContext(label).toBeDefined();
    button?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('asks for confirmation and leaves the list untouched when canceled', async () => {
    await clickButton('Export', fixture.nativeElement);
    const dialog = document.querySelector('[role="dialog"]')!;
    const heading = document.getElementById(dialog.getAttribute('aria-labelledby')!);
    expect(heading?.textContent?.trim()).toBe('Export Supplier Products');
    const excel = dialog.querySelector<HTMLInputElement>('input[value="xlsx"]')!;
    const pdf = dialog.querySelector<HTMLInputElement>('input[value="pdf"]')!;
    expect(excel.labels?.[0].textContent).toContain('Excel');
    expect(pdf.labels?.[0].textContent).toContain('PDF');
    expect(excel.checked).toBeTrue();
    pdf.labels?.[0].click();
    expect(pdf.checked).toBeTrue();
    expect(excel.checked).toBeFalse();
    expect(load).not.toHaveBeenCalled();

    await clickButton('Cancel', dialog);
    expect(load).not.toHaveBeenCalled();
  });

  it('requests the first 1000 matching records with the current list query', async () => {
    await clickButton('Export', fixture.nativeElement);
    const dialog = document.querySelector('[role="dialog"]')!;
    await clickButton('Confirm Export', dialog);

    expect(load).toHaveBeenCalledOnceWith({ ...query, pageIndex: 0, pageSize: 1000 });
    expect(query.pageIndex).toBe(4);
    expect(dialog.textContent).toContain('No records match');
  });
});
