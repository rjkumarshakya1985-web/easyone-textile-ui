
import { afterRenderEffect, Component, ElementRef, signal, viewChildren } from '@angular/core';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { CommonModule } from '@angular/common';
import { DividerModule } from 'primeng/divider';
import { AdminDashboardResponse } from '../../../../model/response/dashboard/admin-dashboard';
import { DashboardService } from '../../../../core/services/dashboard-service';
import { LoaderService } from '../../../../core/services/loader.service';
import { finalize } from 'rxjs';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, CardModule, TableModule,
     ButtonModule, TagModule,DividerModule,RouterModule],
templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private readonly parcelTables = viewChildren('parcelTable', { read: ElementRef<HTMLElement> });

  data = signal<AdminDashboardResponse | null>(null);
  date = new Date();
  
  cards = signal([
    { icon: 'pi pi-box', title: 'Active Supplier',url:'/admin/suppliers', queryParams: {}, value: 22, color: '#03A9F4' },
    { icon: 'pi pi-truck', title: 'Customer',url:'/admin/customers', queryParams: {}, value: 2, color: '#F44336' },
    { icon: 'pi pi-pencil', title: 'InTransit Parcel',url:'/admin/supplier-salevoucher', queryParams: { status: 3 }, value: 0, color: '#FF9800' },
    { icon: 'pi pi-truck', title: 'Transport Parcel',url:'/admin/supplier-salevoucher', queryParams: { status: 4 }, value: 0, color: '#7C3AED' },
    { icon: 'pi pi-pencil', title: 'Open Parcel',url:'/admin/supplier-salevoucher', queryParams: { status: 6 }, value: 0, color: '#FF9800' }
  ]);

  parcelGraphItems() {
    const dashboard = this.data();
    const items = [
      { label: 'InTransit Parcel', value: dashboard?.inParcel ?? 0, color: '#f59e0b' },
      { label: 'Transport Parcel', value: dashboard?.transport ?? 0, color: '#7c3aed' },
      { label: 'Open Parcel', value: dashboard?.openParcel ?? 0, color: '#14b8a6' },
    ];
    const maxValue = Math.max(...items.map(item => item.value), 1);

    return items.map(item => ({
      ...item,
      width: Math.max((item.value / maxValue) * 100, item.value > 0 ? 8 : 0),
    }));
  }

  constructor(private dashboardService:DashboardService,
      private loaderService:LoaderService)
    {
      afterRenderEffect((onCleanup) => {
        const dashboard = this.data();
        const parcelTables = this.parcelTables();
        if (!dashboard) return;

        const stopWatching = parcelTables.map(({ nativeElement }) => this.limitVisibleParcelRows(nativeElement));
        onCleanup(() => stopWatching.forEach(stop => stop?.()));
      });

      this.loadDashboard();
    }

  private limitVisibleParcelRows(host: HTMLElement): (() => void) | undefined {
    const container = host.querySelector<HTMLElement>('.p-datatable-table-container');
    const table = container?.querySelector('table');
    const rows = table?.tBodies[0]?.rows;
    const lastVisibleRow = rows?.[4];

    if (!container || !table || !lastVisibleRow || !rows?.[5]) {
      container?.style.removeProperty('max-height');
      return;
    }

    const updateHeight = () => {
      const visibleHeight =
        lastVisibleRow.getBoundingClientRect().bottom - table.getBoundingClientRect().top;
      // Keep the fifth row visible when narrow screens also need a horizontal scrollbar.
      const horizontalScrollbarHeight = container.offsetHeight - container.clientHeight;
      container.style.maxHeight = `${visibleHeight + horizontalScrollbarHeight}px`;
    };

    updateHeight();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateHeight);
    });
    observer.observe(container);
    observer.observe(table);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }

    loadDashboard()
    {
      this.loaderService.show();
      
          this.dashboardService
            .getAdminDashboard()
            .pipe(finalize(() => this.loaderService.hide()))
            .subscribe({
              next: result => {
                this.data.set(result);
            
                this.cards.set([
                    { ...this.cards()[0], value: result.supplierCount },
                    { ...this.cards()[1], value: 0 },
                    { ...this.cards()[2], value: result.inParcel },
                    { ...this.cards()[3], value: result.transport },
                    { ...this.cards()[4], value: result.openParcel }
                ]);
                console.log(this.data());
              },
              error: err => console.error('Dashboard load failed', err),
            });
    }
    
  readyParcels = [
    { no: 9910, date: 'Sep 16, 2025', transport: 'MAA ANNAPURNA TRANSPORT AGENCY PVT. LTD.', qty: 22 },
    { no: 9893, date: 'Sep 15, 2025', transport: 'PATEL FLEET SERVICE PVT. LTD.', qty: 77 },
  ];

 
}
