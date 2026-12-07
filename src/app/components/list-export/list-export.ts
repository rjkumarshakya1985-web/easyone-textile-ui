import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { firstValueFrom, Observable } from 'rxjs';
import { TableDataRequest } from '../../model/request/table-datafilter-request.model';
import { TableResult } from '../../model/table-result';
import { downloadListExport, ExportCell, ExportFormat } from './list-export-file';

export interface ListExportConfig<Row> {
  title: string;
  fileName: string;
  query: () => TableDataRequest;
  load: (request: TableDataRequest) => Observable<TableResult<Row>>;
  columns: readonly { label: string; value: (row: Row) => ExportCell }[];
}

@Component({
  selector: 'app-list-export',
  imports: [ButtonModule, DecimalPipe, DialogModule],
  templateUrl: './list-export.html',
  styleUrl: './list-export.css',
})
export class ListExport<Row> {
  readonly config = input.required<ListExportConfig<Row>>();
  protected readonly limit = 1000;
  protected readonly formats = [
    { value: 'xlsx', label: 'Excel', icon: 'pi-file-excel' },
    { value: 'pdf', label: 'PDF', icon: 'pi-file-pdf' },
  ] as const;
  protected readonly visible = signal(false);
  protected readonly exporting = signal(false);
  protected readonly format = signal<ExportFormat>('xlsx');
  protected readonly feedback = signal('');
  private readonly destroyRef = inject(DestroyRef);

  protected open(): void {
    this.format.set('xlsx');
    this.feedback.set('');
    this.visible.set(true);
  }

  protected async confirm(): Promise<void> {
    if (this.exporting()) return;

    const { title, fileName, query, load, columns } = this.config();
    const format = this.format();
    this.exporting.set(true);
    this.feedback.set('');

    try {
      const request = { ...query(), pageIndex: 0, pageSize: this.limit };
      const { result } = await firstValueFrom(load(request).pipe(takeUntilDestroyed(this.destroyRef)));
      if (!result.length) {
        this.feedback.set('No records match the current search and filters.');
        return;
      }

      const headers = columns.map(column => column.label);
      const rows = result.slice(0, this.limit).map(row => columns.map(column => column.value(row)));
      await downloadListExport(format, title, fileName, headers, rows, () => !this.destroyRef.destroyed);
      this.visible.set(false);
    } catch {
      if (!this.destroyRef.destroyed) {
        this.feedback.set('The export could not be completed. Please try again.');
      }
    } finally {
      this.exporting.set(false);
    }
  }
}
