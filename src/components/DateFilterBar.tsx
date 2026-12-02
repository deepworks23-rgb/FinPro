import { AppIcon } from './AppIcon';
import { getMonthDropdownOptions } from '../utils/finance';

interface DateFilterBarProps {
  selectedDay: number | 'all';
  selectedMonth: number | 'all';
  selectedYear: number | 'all';
  yearOptions: number[];
  onChangeDay: (day: number | 'all') => void;
  onChangeMonth: (month: number | 'all') => void;
  onChangeYear: (year: number | 'all') => void;
  onResetToday?: () => void;
  isCurrentPeriod?: boolean;
}

export function DateFilterBar({
  selectedDay,
  selectedMonth,
  selectedYear,
  yearOptions,
  onChangeDay,
  onChangeMonth,
  onChangeYear,
  onResetToday,
  isCurrentPeriod = true,
}: DateFilterBarProps) {
  const monthOptions = getMonthDropdownOptions();

  const maxDays =
    selectedMonth === 'all'
      ? 31
      : new Date(
          selectedYear === 'all' ? 2026 : selectedYear,
          selectedMonth + 1,
          0
        ).getDate();

  const days = Array.from({ length: maxDays }, (_, idx) => idx + 1);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Data (Dia) */}
      <div className="relative w-[108px] shrink-0">
        <label className="sr-only" htmlFor="filterDaySelect">
          Selecionar dia
        </label>
        <AppIcon
          name="calendar_today"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[14px] text-primary"
        />
        <select
          className="w-full h-9 pl-7 pr-6 rounded-[10px] bg-surface-container-low text-on-surface text-[12px] font-bold appearance-none focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer tabular-nums"
          id="filterDaySelect"
          onChange={(e) => {
            const val = e.target.value;
            onChangeDay(val === 'all' ? 'all' : Number(val));
          }}
          value={selectedDay}
        >
          <option value="all">Data: Todas</option>
          {days.map((d) => (
            <option key={d} value={d}>
              Dia {String(d).padStart(2, '0')}
            </option>
          ))}
        </select>
        <AppIcon
          name="expand_more"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant"
        />
      </div>

      {/* MÃªs */}
      <div className="relative flex-1 min-w-[120px]">
        <label className="sr-only" htmlFor="filterMonthSelect">
          Selecionar mÃªs
        </label>
        <AppIcon
          name="calendar_month"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[15px] text-primary"
        />
        <select
          className="w-full h-9 pl-8 pr-6 rounded-[10px] bg-surface-container-low text-on-surface text-[12px] font-bold appearance-none focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer"
          id="filterMonthSelect"
          onChange={(e) => {
            const val = e.target.value;
            onChangeMonth(val === 'all' ? 'all' : Number(val));
          }}
          value={selectedMonth}
        >
          <option value="all">Todos os meses</option>
          {monthOptions.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <AppIcon
          name="expand_more"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant"
        />
      </div>

      {/* Ano */}
      <div className="relative w-24 shrink-0">
        <label className="sr-only" htmlFor="filterYearSelect">
          Selecionar ano
        </label>
        <select
          className="w-full h-9 pl-3 pr-6 rounded-[10px] bg-surface-container-low text-on-surface text-[12px] font-bold appearance-none focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer tabular-nums"
          id="filterYearSelect"
          onChange={(e) => {
            const val = e.target.value;
            onChangeYear(val === 'all' ? 'all' : Number(val));
          }}
          value={selectedYear}
        >
          <option value="all">Todos</option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <AppIcon
          name="expand_more"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant"
        />
      </div>

      {!isCurrentPeriod && onResetToday && (
        <button
          className="h-9 px-2.5 rounded-[10px] bg-primary-fixed text-primary text-[11.5px] font-bold hover:opacity-85 cursor-pointer whitespace-nowrap shrink-0"
          onClick={onResetToday}
          type="button"
        >
          Hoje
        </button>
      )}
    </div>
  );
}
