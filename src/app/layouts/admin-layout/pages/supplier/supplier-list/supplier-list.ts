import { Component, signal, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ToolbarModule } from 'primeng/toolbar';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { SupplierService } from '../../../../../core/services/supplier-service';
import { TableDataRequest } from '../../../../../model/request/table-datafilter-request.model';
import { PanelModule } from 'primeng/panel';
import { ButtonGroupModule } from 'primeng/buttongroup';
import { TooltipModule } from 'primeng/tooltip';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { SupplierTableResponse } from '../../../../../model/response/supplier/supplier-table-response.model';
import { MenubarModule } from 'primeng/menubar';
import { BadgeModule } from 'primeng/badge';
import { Menu } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { PAGE_PAGE } from '../../../../../config/api.config';
import { LoaderService } from '../../../../../core/services/loader.service';
import { ListExport, ListExportConfig } from '../../../../../components/list-export/list-export';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  providers: [ConfirmationService],  
  imports: [
    ListExport,
    CommonModule,
    PanelModule,
    ButtonGroupModule,
    TableModule,
    CardModule,
    ButtonModule,
    BreadcrumbModule,
    ToolbarModule,
    TooltipModule,
    FloatLabelModule,
    InputTextModule,
    ReactiveFormsModule,
    MenubarModule, 
    BadgeModule,
    Menu,
    ConfirmDialogModule
  ],
  templateUrl: './supplier-list.html',
  styleUrl: './supplier-list.css',
})
export class SupplierList {
  readonly listExport: ListExportConfig<SupplierTableResponse> = {
    title: 'Suppliers',
    fileName: 'suppliers',
    query: () => this.tableRequest(),
    load: request => this.supplierService.getSupplierTableData(request),
    columns: [
      { label: 'Code', value: row => row.code },
      { label: 'Supplier Name', value: row => row.name },
      { label: 'Agent', value: row => row.agentName },
      { label: 'GSTIN', value: row => row.gstIn },
      { label: 'User Name', value: row => row.userName },
      { label: 'State', value: row => row.state },
      { label: 'City', value: row => row.city },
      { label: 'Address', value: row => row.address },
      { label: 'Status', value: row => row.isActive ? 'Active' : 'Inactive' },
    ],
  };

  pageSizeItems: MenuItem[] | undefined;
  sortField: string = '';
  sortOrder: number = 1; // 1 = ASC, -1 = DESC
  @ViewChild('menu') menu!: Menu;
  items: MenuItem[] = [];
  filters: { [key: string]: string | null } = {};
  tblResult = signal({ totalRows: 0, result: [] as SupplierTableResponse[] });

  pageSize = PAGE_PAGE;
  pageindex = signal(0);
  
  searchControl = new FormControl('');

  breadcrumbItems: MenuItem[] = [
    { label: 'Dashboard', routerLink: '/admin' },
    { label: 'Suppliers' }
  ];

  constructor(
    private router: Router,
    private supplierService: SupplierService,
    private confirmationService: ConfirmationService,
    private messageService: MessageService,
    private loader: LoaderService
  ) { }

  ngOnInit() {
    this.setupSearch();
    this.loadTableData();
    this.pageSizeItems = [
            {
                 items: [
                         { label: '5',  command: () => this.onPageSizeChange(5) },
                         { label: '10', command: () => this.onPageSizeChange(10) },
                         { label: '30', command: () => this.onPageSizeChange(30) },
                         { label: '50', command: () => this.onPageSizeChange(50) },
                         
                        ]
            }
        ];
  }
onPageSizeChange(size: number) {
  this.pageindex.set(0);      // reset to first page
  this.pageSize = size;
  this.loadTableData(this.searchControl.value || '');
}
  // -----------------------------
  // SEARCH WITH DEBOUNCE
  // -----------------------------
  setupSearch() {
    this.searchControl.valueChanges
      .pipe(debounceTime(500), distinctUntilChanged())
      .subscribe(value => {
        this.pageindex.set(0);
        this.loadTableData(value || '');
      });
  }

  // -----------------------------
  // LOAD DATA
  // -----------------------------
  loadTableData(search: string = '') {
    this.fetchTableData(this.tableRequest(search));
  }

  private tableRequest(search = this.searchControl.value || ''): TableDataRequest {
    return {
      pageIndex: this.pageindex(),
      pageSize: this.pageSize,
      search,
      sortField: this.sortField,
      sortOrder: this.sortOrder,
      filters: Object.keys(this.filters).length ? this.filters : undefined,
    };
  }

  // -----------------------------
  // PAGINATION
  // -----------------------------
  numberofPage(): number {
    return Math.ceil(this.tblResult().totalRows / this.pageSize);
  }

    onNext() {
      if (this.pageindex() < this.numberofPage() - 1) {
        this.pageindex.set(this.pageindex() + 1);
        this.loadTableData(this.searchControl.value || '');
      }
    }

    onPrevious() {
      if (this.pageindex() > 0) {
        this.pageindex.set(this.pageindex() - 1);
        this.loadTableData(this.searchControl.value || '');
      }
    }

  // -----------------------------
  // ROUTING
  // -----------------------------
  goToAddSupplier() {
    this.router.navigate(['admin/supplier/add']);
  }

  goToEditSupplier(id: string) {
    this.router.navigate(['admin/supplier/edit', id]);
  }

  deleteSupplier(id: string) {
  this.confirmationService.confirm({
    header: 'Delete Supplier',
    message: 'Are you sure you want to delete this supplier?',
    icon: 'pi pi-trash',
    acceptLabel: 'Yes',
    rejectLabel: 'No',
    acceptButtonStyleClass: 'p-button-danger',
    rejectButtonStyleClass: 'p-button-secondary',
    accept: () => {
      this.supplierService.updateStatusSupplier(id, 0).subscribe(status => {
        if (status) {
          this.loadTableData();

          this.messageService.add({
            severity: 'success',
            summary: 'Deleted',
            detail: 'Supplier deleted successfully'
          });
        }
      });
    }
  });
 }

  toggleActive(response: SupplierTableResponse) {
   this.confirmationService.confirm({
    header: 'Change Status',
    message: 'Are you sure you want to change active status?',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Yes',
    rejectLabel: 'No',
    acceptButtonStyleClass: 'p-button-warning',
    rejectButtonStyleClass: 'p-button-secondary',
    accept: () => {
      this.supplierService.updateStatusSupplier(response.id, response.isActive ? 2 : 1)
        .subscribe(status => {
          if (status) {
            this.loadTableData();

            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: response.isActive
                ? 'Supplier deactivated successfully'
                : 'Supplier activated successfully'
            });
          }
        });
    }
  });
  }


  /////
  openMenu(event: Event, row: SupplierTableResponse) {
   this.items = [
     ...(row.isActive ? [{
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => this.goToEditSupplier(row.id)
    }] : []),
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      command: () => this.deleteSupplier(row.id)
    },
    {
      label: row.isActive ? 'Deactivate' : 'Activate',
      icon: row.isActive ? 'pi pi-times-circle' : 'pi pi-check-circle',
      command: () => this.toggleActive(row)
    }
  ];

  this.menu.toggle(event);

  }
  
   /// Filter
     
  onLazyLoad(event: any) {
  
 
  this.sortField = event.sortField ?? '';
  this.sortOrder = event.sortOrder ?? 1;

  const filters = event.filters;

  this.pageindex.set(0);
  this.filters = {
    code: this.getFilterValue(filters, 'code'),
    name: this.getFilterValue(filters, 'name'),
    agent: this.getFilterValue(filters, 'agent'),
    gstIn: this.getFilterValue(filters, 'gstIn')
  };
  this.loadTableData(this.searchControl.value || '');
  }

  getFilterValue(filters: any, field: string): string {
  const val = filters?.[field]?.[0]?.value;

  if (val === null || val === undefined || val === '') {
    return '';
  }

  return val.toString(); // 🔥 convert to string
}

private fetchTableData(req: TableDataRequest) {
  this.loader.show();

  this.supplierService.getSupplierTableData(req).subscribe({
    next: res => this.tblResult.set(res),
    complete: () => {
      this.loader.hide();
    }
  });
}

clear(table: any) {
  table.clear();              // ✅ PrimeNG filters clear
  this.searchControl.setValue('');  // ✅ search textbox clear
}
}
