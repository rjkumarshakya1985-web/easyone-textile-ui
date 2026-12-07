
import { Component, DestroyRef, HostListener, inject, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, formatDate } from '@angular/common';
import { Table, TableModule } from 'primeng/table';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { ToolbarModule } from 'primeng/toolbar';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounce, finalize, map, merge, of, Subject, Subscription, timer } from 'rxjs';
import { TableDataRequest } from '../../../../../model/request/table-datafilter-request.model';
import { PanelModule } from 'primeng/panel';
import { ButtonGroupModule } from 'primeng/buttongroup';
import { TooltipModule } from 'primeng/tooltip';
import { FloatLabelModule } from 'primeng/floatlabel';
import { MenubarModule } from 'primeng/menubar';
import { BadgeModule } from 'primeng/badge';
import { Menu, MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SaleVoucherMobileProductResponse, SaleVoucherMobileResponse, SaleVoucherTableResponse } from '../../../../../model/response/salevouchers/salevoucher-table-response.model';
import { SaleVoucherService } from '../../../../../core/services/salevoucher.service';
import { ParcelStatus } from '../../../../../core/enums/enum';
import { Helper } from '../../../../../core/helpers/helper';
import { TagModule } from 'primeng/tag';
import { PAGE_PAGE } from '../../../../../config/api.config';
import { SelectModule } from 'primeng/select';
import { DatePicker, DatePickerModule } from 'primeng/datepicker';
import { LoaderService } from '../../../../../core/services/loader.service';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ListExport, ListExportConfig } from '../../../../../components/list-export/list-export';

@Component({
  selector: 'app-supplier-salevoucher-list',
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    ListExport,
   CommonModule,FormsModule,
    PanelModule,
    ButtonGroupModule,
    TableModule,
    CardModule,
    ButtonModule,
    BreadcrumbModule,
    ToolbarModule,
    TooltipModule,
    FloatLabelModule,
    ReactiveFormsModule,
    InputTextModule,
    MenubarModule, 
    BadgeModule,
    SelectModule,
    DatePickerModule,
    DatePicker,
    ConfirmDialogModule,
    MenuModule,TagModule,
    CheckboxModule,
    DialogModule    
  ],
 templateUrl: './supplier-salevoucher-list.html',
  styleUrl: './supplier-salevoucher-list.css',
})
export class SupplierSalevoucherList {
  readonly listExport: ListExportConfig<SaleVoucherTableResponse> = {
    title: 'Supplier Sale Vouchers',
    fileName: 'supplier-sale-vouchers',
    query: () => this.tableRequest(undefined, this.isMobileView()),
    load: request => this.saleVoucherService.getTableData(request),
    columns: [
      { label: 'Voucher No.', value: row => row.id },
      { label: 'Date', value: row => formatDate(row.date, 'dd/MM/yyyy', 'en-US') },
      { label: 'Department', value: row => row.departmentName },
      { label: 'Supplier Name', value: row => row.supplierName },
      { label: 'Bill No.', value: row => row.billNumber },
      { label: 'Products', value: row => row.productDetails },
      { label: 'Transport', value: row => row.tranportName },
      { label: 'Status', value: row => Helper.getParcelStatusText(row.parcelStatus) },
      { label: 'Status Date', value: row => row.statusDate ? formatDate(row.statusDate, 'dd/MM/yyyy', 'en-US') : '' },
      { label: 'LR No.', value: row => row.lrNumber },
      { label: 'LR Date', value: row => row.lrDate ? formatDate(row.lrDate, 'dd/MM/yyyy', 'en-US') : '' },
      { label: 'Exported', value: row => row.isExported ? 'Yes' : 'No' },
    ],
  };

  lrForm!: FormGroup;
  statusForm!: FormGroup;
  dialogHeader:string="Add LR"
  visible:boolean=false;
  statusDialogVisible = false;
  selectedStatusRow: SaleVoucherTableResponse | null = null;
  tempDateRange: Date[] = [];
  pageSizeItems: MenuItem[] | undefined;
  sortField: string = '';
  sortOrder: number = 1; // 1 = ASC, -1 = DESC
  @ViewChild('menu') menu!: Menu;
  items: MenuItem[] = [];
  ParcelStatusHelper = Helper;
  filters: { [key: string]: string | null } = {};
  tableFilters: { [key: string]: any } = {};
  supplierInput: string = '';
  statusInput: number | null = null;
  transportInput:string=''
  supplierNumber:string=''
  saleVoucherNumber: number | null = null;
  saleVoucherId?:number;

  @HostListener('document:keydown.enter', ['$event'])
  applyColumnFilterOnEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    const target = keyboardEvent.target as HTMLElement | null;

    if (!target?.matches('input') || target.closest('.p-datepicker')) {
      return;
    }

    const filterOverlay = target.closest('.p-datatable-filter-overlay');
    const applyButton = filterOverlay?.querySelector<HTMLButtonElement>('button[aria-label="Apply"]');

    if (!applyButton) {
      return;
    }

    keyboardEvent.preventDefault();
    keyboardEvent.stopPropagation();
    applyButton.click();

    setTimeout(() => {
      const openFilterButton = document.querySelector<HTMLButtonElement>(
        '.p-datatable-column-filter-button[aria-expanded="true"]'
      );
      openFilterButton?.click();
    });
  }

  @HostListener('window:resize')
  onViewportResize(): void {
    const isMobile = this.isMobileView();
    if (isMobile && !this.mobileViewActive) {
      this.resetMobileList();
    }
    this.mobileViewActive = isMobile;
  }

  applyStatusFilter(value: number, filterCallback: (value: number) => void): void {
    filterCallback(value);

    setTimeout(() => {
      const openFilterButton = document.querySelector<HTMLButtonElement>(
        '.p-datatable-column-filter-button[aria-expanded="true"]'
      );
      openFilterButton?.click();
    });
  }
  // -----------------------------
  // Signals
  // -----------------------------
 
  tblResult = signal({ totalRows: 0, result: [] as SaleVoucherTableResponse[] });
  mobileResult = signal({ totalRows: 0, result: [] as SaleVoucherMobileResponse[] });
  expandedMobileIds = signal<Set<number>>(new Set<number>());
  mobileProductLoadingIds = signal<Set<number>>(new Set<number>());
  mobileProductCache = signal<Record<number, SaleVoucherMobileProductResponse[]>>({});
  mobilePageIndex = 0;
  mobilePageSize = 10;
  readonly mobileLoading = signal(false);
  readonly pageSizes = [5, 10, 30, 50, 100, 200];
  private readonly destroyRef = inject(DestroyRef);
  private mobileRequest?: Subscription;
  private mobileViewActive = false;
  private mobileSearch = '';
  private readonly submittedSearch = new Subject<void>();

  pageSize = PAGE_PAGE;
  pageindex = signal(0);

  searchControl = new FormControl('');

  parcelStatusList = [
  { label: 'In Transit', value: 3 },
  { label: 'Transport', value: 4 },
  { label: 'Packed At Location', value: 5 },
  { label: 'Opened', value: 6 },
  { label: 'Cancelled', value: 9 },
  { label: 'Tally Synched', value: 11 }
];

  changeStatusOptions = [
    { label: 'In Transit', value: ParcelStatus.InTransit },
    { label: 'Transport', value: ParcelStatus.Transport },
    { label: 'Packed At Location', value: ParcelStatus.PackedAtLocation },
    { label: 'Opened', value: ParcelStatus.Opened },
    { label: 'Cancelled', value: ParcelStatus.Cancelled }
  ];

  breadcrumbItems: MenuItem[] = [
    { label: 'Dashboard', routerLink: '/supplier' },
    { label: 'SaleVoucher' }
  ];



clear(table: any) {
  this.filters = {};
  this.tableFilters = {};
  this.tempDateRange = [];
  this.searchControl.setValue('');  
  this.pageindex.set(0);
  table.clear();
}

onLazyLoad(event: any) {
  
 
  this.sortField = event.sortField ?? '';
  this.sortOrder = event.sortOrder ?? 1;

  const filters = event.filters;
 
  const dateRange = filters?.['date']?.[0]?.value;

  let fromDate: string | null = null;
  let toDate: string | null = null;

  // ✅ Clean logic
  if (dateRange!=null && dateRange.length > 0) {

    if ( dateRange[0]) {
      fromDate = this.formatDate(dateRange[0]);
      toDate = fromDate; // default same day
    }

    if (dateRange.length > 1 && dateRange[1]) {
      toDate = this.formatDate(dateRange[1]);
    }
  }

  
  this.pageindex.set(0);
  this.filters = {
    saleVoucherNumber: this.getFilterValue(filters, 'saleVoucherNumber'),
    supplierName: this.getFilterValue(filters, 'supplierName'),
    tranportName: this.getFilterValue(filters, 'tranportName'),
    parcelStatus: this.getFilterValue(filters, 'parcelStatus'),
    billNumber: this.getFilterValue(filters, 'billNumber'),
    department: this.getFilterValue(filters, 'department'),
    product: this.getFilterValue(filters, 'product'),
    export: this.getFilterValue(filters, 'export'),
    fromDate,
    toDate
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

  this.saleVoucherService.getTableData(req).subscribe({
    next: res => this.tblResult.set(res),
    complete: () => {
      this.loader.hide();
    }
  });
}

  private resetMobileList(search = this.searchControl.value || ''): void {
    this.mobileSearch = search;
    this.mobilePageIndex = 0;
    this.mobileResult.set({ totalRows: 0, result: [] });
    this.expandedMobileIds.set(new Set<number>());
    this.mobileProductCache.set({});
    this.loadMobilePage(0);
  }

  private loadMobilePage(pageIndex: number): void {
    this.mobileRequest?.unsubscribe();
    this.mobileLoading.set(true);

    const request: TableDataRequest = {
      ...this.tableRequest(this.mobileSearch, true),
      pageIndex,
      pageSize: this.mobilePageSize,
    };

    this.mobileRequest = this.saleVoucherService.getMobileList(request).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.mobileLoading.set(false)),
    ).subscribe({
      next: result => {
        this.mobilePageIndex = pageIndex;
        this.expandedMobileIds.set(new Set<number>());
        this.mobileResult.set(result);
      },
      error: () => {}, // The HTTP interceptor displays the error.
    });
  }


  constructor(private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
     private loader: LoaderService,
    private saleVoucherService: SaleVoucherService,
  ) {}

  ngOnInit() {
    this.mobileViewActive = this.isMobileView();
    this.applyDashboardStatusFilter();
    this.setupSearch();
    this.loadTableData();
    this.pageSizeItems = [{
      items: this.pageSizes.map(size => ({ label: size.toString(), command: () => this.onPageSizeChange(size) })),
    }];

    this.lrForm = this.fb.group({
     id:[null,Validators.required],
     lrNumber: ['', Validators.required],
     lrDate: [null, Validators.required]
    });

    this.statusForm = this.fb.group({
      status: [null, Validators.required],
      reason: ['']
    });
  }

  private applyDashboardStatusFilter(): void {
    const status = Number(this.route.snapshot.queryParamMap.get('status'));
    const isValidStatus = this.parcelStatusList.some(item => item.value === status);

    if (!isValidStatus) {
      return;
    }

    this.filters = { parcelStatus: status.toString() };
    this.tableFilters = {
      parcelStatus: [{ value: status, matchMode: 'equals', operator: 'and' }]
    };
  }
onPageSizeChange(size: number) {
  this.pageindex.set(0);      // reset to first page
  this.pageSize = size;
  this.loadTableData(this.searchControl.value || '');
}
  // -----------------------------
  // SEARCH
  // -----------------------------
  setupSearch() {
    merge(
      this.searchControl.valueChanges.pipe(map(() => false)),
      this.submittedSearch.pipe(map(() => true)),
    ).pipe(
      debounce(immediate => immediate ? of(null) : timer(500)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
        this.pageindex.set(0);
        this.loadTableData(this.searchControl.value || '');
    });
  }

  // -----------------------------
  // LOAD TABLE
  // -----------------------------
  loadTableData(search: string = '') {
    this.fetchTableData(this.tableRequest(search));
    if (this.isMobileView()) {
      this.resetMobileList(search);
    }
  }

  private tableRequest(search = this.searchControl.value || '', mobile = false): TableDataRequest {
    return {
      pageIndex: this.pageindex(),
      pageSize: this.pageSize,
      search,
      sortField: mobile ? '' : this.sortField,
      sortOrder: mobile ? -1 : this.sortOrder,
      filters: Object.keys(this.filters).length ? this.filters : undefined,
    };
  }

  applySearch(): void {
    this.submittedSearch.next();
  }

  isMobileView(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= 768;
  }

  get mobileStatus(): number | null {
    return this.filters['parcelStatus'] ? Number(this.filters['parcelStatus']) : null;
  }

  onMobileStatusChange(status: number | null): void {
    this.filters = { ...this.filters, parcelStatus: status?.toString() ?? null };
    this.tableFilters = {
      ...this.tableFilters,
      parcelStatus: [{ value: status, matchMode: 'equals', operator: 'and' }],
    };
    this.applySearch();
  }

  onMobilePageSizeChange(size: number): void {
    this.mobilePageSize = size;
    this.resetMobileList(this.mobileSearch);
  }

  mobilePageCount(): number {
    return Math.max(1, Math.ceil(this.mobileResult().totalRows / this.mobilePageSize));
  }

  onMobilePageChange(pageIndex: number): void {
    if (!this.mobileLoading() && pageIndex >= 0 && pageIndex < this.mobilePageCount()) {
      this.loadMobilePage(pageIndex);
    }
  }

  isMobileExpanded(row: SaleVoucherMobileResponse): boolean {
    return this.expandedMobileIds().has(row.id);
  }

  toggleMobileVoucher(row: SaleVoucherMobileResponse): void {
    const next = new Set(this.expandedMobileIds());

    if (next.has(row.id)) {
      next.delete(row.id);
    } else {
      next.add(row.id);
      this.loadMobileProducts(row.id);
    }

    this.expandedMobileIds.set(next);
  }

  mobileProducts(rowId: number): SaleVoucherMobileProductResponse[] {
    return this.mobileProductCache()[rowId] || [];
  }

  isMobileProductLoading(rowId: number): boolean {
    return this.mobileProductLoadingIds().has(rowId);
  }

  private loadMobileProducts(rowId: number): void {
    if (this.mobileProductCache()[rowId] || this.isMobileProductLoading(rowId)) {
      return;
    }

    const loading = new Set(this.mobileProductLoadingIds());
    loading.add(rowId);
    this.mobileProductLoadingIds.set(loading);

    this.saleVoucherService.getMobileProducts(rowId).subscribe({
      next: products => {
        this.mobileProductCache.set({
          ...this.mobileProductCache(),
          [rowId]: products
        });
      },
      complete: () => this.clearMobileProductLoading(rowId),
      error: () => this.clearMobileProductLoading(rowId)
    });
  }

  private clearMobileProductLoading(rowId: number): void {
    const loading = new Set(this.mobileProductLoadingIds());
    loading.delete(rowId);
    this.mobileProductLoadingIds.set(loading);
  }

  mobileStatusText(status: ParcelStatus): string {
    return Helper.getParcelStatusText(status);
  }

  mobileStatusClass(status: ParcelStatus): string {
    switch (status) {
      case ParcelStatus.InTransit:
        return 'status-in-transit';
      case ParcelStatus.Transport:
        return 'status-transport';
      case ParcelStatus.PackedAtLocation:
        return 'status-packed-location';
      case ParcelStatus.Opened:
        return 'status-opened';
      case ParcelStatus.TallySynced:
        return 'status-tally';
      case ParcelStatus.Returned:
      case ParcelStatus.Cancelled:
        return 'status-danger';
      default:
        return 'status-default';
    }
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
  add() {
    this.router.navigate(['admin/add-supplier-salevoucher/add']);
  }

  edit(id: number) {
    this.router.navigate(['admin/add-supplier-salevoucher/', id]);
  }
  
  getStatusText(status: ParcelStatus): string {
  return ParcelStatus[status];
  }

  gotoEditSaleVoucher(id:number)
   {
    this.router.navigate(['admin/supplier-salevoucher-detail', id]);
   }

  goToPrint(id:number)
  {
    this.router.navigate(['admin/print',id]);
  }

   
  openMenu(event: Event, row: SaleVoucherTableResponse) {

  this.items = [
    {
      label: 'Detail',
      icon: 'pi pi-eye',
      command: () => this.gotoEditSaleVoucher(row.id)
    }
  ];

  if (this.canChangeStatus(row.parcelStatus)) {
    this.items.push({
      label: 'Change Status',
      icon: 'pi pi-sync',
      command: () => this.openChangeStatusDialog(row)
    });
  }

  this.items.push({
    label: 'Edit',
    icon: 'pi pi-pencil',
    command: () => this.edit(row.id)
  },
  {
    label: 'Print',
    icon: 'pi pi-print',
    command: () => this.goToPrint(row.id)
  });

  
 
  this.menu.toggle(event);
  }

  canChangeStatus(status: ParcelStatus): boolean {
    return status === ParcelStatus.InTransit ||
      status === ParcelStatus.Transport ||
      status === ParcelStatus.PackedAtLocation;
  }

  openChangeStatusDialog(row: SaleVoucherTableResponse): void {
    this.selectedStatusRow = row;
    this.statusForm.reset({
      status: row.parcelStatus,
      reason: ''
    });
    this.statusDialogVisible = true;
  }

  currentStatusText(): string {
    return this.selectedStatusRow
      ? Helper.getParcelStatusText(this.selectedStatusRow.parcelStatus)
      : '';
  }

  saveStatusChange(): void {
    if (this.statusForm.invalid || !this.selectedStatusRow) {
      this.statusForm.markAllAsTouched();
      return;
    }

    const value = this.statusForm.value;
    this.loader.show();

    this.saleVoucherService.changeStatus({
      saleVoucherId: this.selectedStatusRow.id,
      status: value.status,
      reason: value.reason
    }).subscribe({
      next: () => {
        this.statusDialogVisible = false;
        this.selectedStatusRow = null;
        this.loadTableData(this.searchControl.value || '');
      },
      complete: () => this.loader.hide(),
      error: () => this.loader.hide()
    });
  }


  /// Date

  applyDateFilter(filterCallback: any) {
  filterCallback(this.tempDateRange); // 🔥 THIS LINE FIXES EVERYTHING
}


clearDateFilter(filterCallback: any) {
  this.tempDateRange = [];
  filterCallback(null);
}
  
formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = ('0' + (date.getMonth() + 1)).slice(-2);
  const day = ('0' + date.getDate()).slice(-2);

  return `${year}-${month}-${day}`; // ✅ LOCAL yyyy-MM-dd
}
 /// Export checked unchecked
 onExportChange(row: SaleVoucherTableResponse) {

 
  this.saleVoucherService.markAsExported(row.id).subscribe({
    next: () => {
      console.log('Status updated');
    },
    error: () => {
     
    }
  });
 }

 /// LR
 showDialog(value: SaleVoucherTableResponse) {

   this.lrForm.patchValue({
     id: value.id,
     lrNumber: value.lrNumber,
     lrDate: value.lrDate ? new Date(value.lrDate) : null
   });
   this.visible = true;

}

 saveLrDetails() {
  if (this.lrForm.invalid) {
    this.lrForm.markAllAsTouched();
    return;
  }

  const formValue = this.lrForm.value;

  // ✅ Fix timezone issue
  const localDate = formValue.lrDate;

  if (localDate) {
    formValue.lrDate = new Date(
      localDate.getFullYear(),
      localDate.getMonth(),
      localDate.getDate(),
      12, 0, 0
    );
  }
  // lrDate issue I choose 8 show 7
   this.saleVoucherService.saveLr(formValue).subscribe(result=>{
    
     this.visible=false;
     this.loadTableData();
   })
}
}
