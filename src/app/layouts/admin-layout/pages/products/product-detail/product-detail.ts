import { CurrencyPipe, DatePipe } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { catchError, map, of, startWith, Subject, switchMap } from 'rxjs';
import { SupplierProductService } from '../../../../../core/services/supplier-product-service';
import { ProductBarcodeLookup } from '../../../../../model/response/product-barcode-lookup.model';

type LookupState =
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'missing'; barcode: string }
  | { status: 'ready'; product: ProductBarcodeLookup };

type BarcodeDetectorConstructor = new (options: { formats: string[] }) => {
  detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]>;
};

@Component({
  selector: 'app-product-detail',
  imports: [ButtonModule, CardModule, CurrencyPipe, DatePipe, InputTextModule, RouterLink],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetail implements AfterViewInit {
  private readonly productService = inject(SupplierProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly barcodeInput = viewChild.required<ElementRef<HTMLInputElement>>('barcodeInput');
  private readonly scans = new Subject<string>();
  private readonly detector = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  private camera?: AbortController;

  protected readonly state = signal<LookupState>({ status: 'idle' });
  protected readonly canScanWithCamera = Boolean(this.detector && globalThis.navigator?.mediaDevices?.getUserMedia);
  protected readonly cameraStatus = signal('');

  constructor() {
    this.scans.pipe(
      switchMap(barcode => this.productService.getByBarcode(barcode).pipe(
        map((product): LookupState => product ? { status: 'ready', product } : { status: 'missing', barcode }),
        catchError(() => of<LookupState>({ status: 'error' })),
        startWith<LookupState>({ status: 'loading' }),
      )),
      takeUntilDestroyed(),
    ).subscribe(state => this.state.set(state));

    this.destroyRef.onDestroy(() => this.stopCamera());
  }

  ngAfterViewInit(): void {
    if (!matchMedia('(pointer: coarse)').matches) {
      this.barcodeInput().nativeElement.focus();
    }
  }

  protected lookup(value: string): void {
    const barcode = value.trim();
    if (!barcode) return;

    const input = this.barcodeInput().nativeElement;
    input.value = '';
    if (matchMedia('(pointer: coarse)').matches) {
      input.blur();
    } else {
      input.focus();
    }
    this.scans.next(barcode);
  }

  protected async openCamera(dialog: HTMLDialogElement, video: HTMLVideoElement): Promise<void> {
    if (!this.detector || dialog.open) return;

    const camera = this.camera = new AbortController();
    const { signal } = camera;
    this.cameraStatus.set('Starting camera…');
    dialog.showModal();

    try {
      const detector = new this.detector({ formats: ['code_128'] });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      const stopStream = () => stream.getTracks().forEach(track => track.stop());
      if (signal.aborted) {
        stopStream();
        return;
      }

      signal.addEventListener('abort', () => {
        stopStream();
        video.srcObject = null;
      }, { once: true });
      video.srcObject = stream;
      await video.play();
      if (signal.aborted) return;

      this.cameraStatus.set('Align the product barcode in the preview.');
      const scan = async () => {
        if (signal.aborted) return;

        const [result] = await detector.detect(video).catch(() => []);
        if (signal.aborted) return;
        if (result?.rawValue.trim()) {
          this.closeCamera(dialog);
          this.lookup(result.rawValue);
          return;
        }
        requestAnimationFrame(scan);
      };
      requestAnimationFrame(scan);
    } catch {
      if (signal.aborted) return;
      this.stopCamera();
      this.cameraStatus.set('Camera unavailable. Enter the barcode or use a handheld scanner.');
    }
  }

  protected closeCamera(dialog: HTMLDialogElement): void {
    this.stopCamera();
    dialog.close();
  }

  protected stopCamera(): void {
    this.camera?.abort();
    this.camera = undefined;
  }
}
