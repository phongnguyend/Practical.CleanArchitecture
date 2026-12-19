import { AfterViewInit, Component, ElementRef, OnDestroy, inject } from "@angular/core";
import { mountMedia } from "../../mediaCapture";

@Component({
  selector: "app-media-playground",
  standalone: true,
  templateUrl: "./media-playground.component.html",
})
export class MediaPlaygroundComponent implements AfterViewInit, OnDestroy {
  private readonly root = inject(ElementRef<HTMLElement>);
  private dispose?: () => void;

  ngAfterViewInit() {
    this.dispose = mountMedia(this.root.nativeElement);
  }

  ngOnDestroy() {
    this.dispose?.();
  }
}
