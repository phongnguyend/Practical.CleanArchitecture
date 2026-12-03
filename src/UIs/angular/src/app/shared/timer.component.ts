import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
} from "@angular/core";

@Component({
  selector: "app-timer",
  templateUrl: "./timer.component.html",
  styleUrls: [],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [],
})
export class TimerComponent implements OnInit, OnDestroy {
  interval: ReturnType<typeof setInterval>;
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  getTime = () => {
    const currentDateTime = new Date();
    this.years = currentDateTime.getFullYear();
    this.months = currentDateTime.getMonth() + 1;
    this.days = currentDateTime.getDate();
    this.hours = currentDateTime.getHours();
    this.minutes = currentDateTime.getMinutes();
    this.seconds = currentDateTime.getSeconds();
  };

  ngOnInit() {
    this.interval = setInterval(() => {
      this.getTime();
    }, 1000);
  }

  ngOnDestroy() {
    clearInterval(this.interval);
  }
}
