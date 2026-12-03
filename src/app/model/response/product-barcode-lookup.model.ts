export interface ProductBarcodeLookup {
  supplierName: string;
  stockGroupName: string;
  name: string;
  hsnCode: string | null;
  barcode: string;
  purchaseRate: number;
  wholeSaleRate: number;
  retailPrice: number | null;
  mrpRate: number | null;
  saleVouchers: ProductSaleVoucher[];
}

export interface ProductSaleVoucher {
  id: number;
  date: string;
  quantity: number;
}
