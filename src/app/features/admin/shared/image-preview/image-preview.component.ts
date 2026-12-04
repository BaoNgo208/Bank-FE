import { CommonModule } from '@angular/common';
import { Component, HostListener, input, output } from '@angular/core';

/** Shows images in a popup over the current page. */
@Component({
  selector: 'app-image-preview',
  imports: [CommonModule],
  templateUrl: './image-preview.component.html',
})
export class ImagePreviewComponent {
  images = input.required<string[]>();
  closed = output<void>();

  @HostListener('document:keydown.escape')
  close() {
    this.closed.emit();
  }
}
