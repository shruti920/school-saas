"use client";

import * as React from "react";
import { Calendar, Clock, MapPin, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTimetable } from "@/features/school-admin/hooks";
import { useSchoolAdmin } from "@/features/school-admin/contexts/SchoolAdminContext";
import { toast } from "sonner";

export default function CalendarTimetable() {
  const { schoolId } = useSchoolAdmin();
  const { data: timetableSlots, loading, error, refetch } = useTimetable();

  // Static configuration for working days, periods, holidays (could be made dynamic later)
  const workingDays = [
    { id: 1, day: "Monday", status: "Working" },
    { id: 2, day: "Tuesday", status: "Working" },
    { id: 3, day: "Wednesday", status: "Working" },
    { id: 4, day: "Thursday", status: "Working" },
    { id: 5, day: "Friday", status: "Working" },
    { id: 6, day: "Saturday", status: "Half Day" },
    { id: 7, day: "Sunday", status: "Holiday" },
  ];

  const periods = [
    { id: 1, time: "8:30 AM - 9:15 AM", label: "Period 1" },
    { id: 2, time: "9:15 AM - 10:00 AM", label: "Period 2" },
    { id: 3, time: "10:00 AM - 10:45 AM", label: "Period 3" },
    { id: 4, time: "10:45 AM - 11:00 AM", label: "Short Break" },
    { id: 5, time: "11:00 AM - 11:45 AM", label: "Period 4" },
    { id: 6, time: "11:45 AM - 12:30 PM", label: "Period 5" },
    { id: 7, time: "12:30 PM - 1:15 PM", label: "Lunch Break" },
    { id: 8, time: "1:15 PM - 2:00 PM", label: "Period 6" },
    { id: 9, time: "2:00 PM - 2:45 PM", label: "Period 7" },
    { id: 10, time: "2:45 PM - 3:00 PM", label: "Short Break" },
    { id: 11, time: "3:00 PM - 3:45 PM", label: "Period 8" },
    { id: 12, time: "3:45 PM - 4:30 PM", label: "Period 9" },
  ];

  const holidays = [
    { id: 1, name: "Republic Day", date: "Jan 26, 2025", type: "National" },
    { id: 2, name: "Holi", date: "Mar 14, 2025", type: "Religious" },
    { id: 3, name: "Independence Day", date: "Aug 15, 2025", type: "National" },
    { id: 4, name: "Diwali", date: "Nov 01, 2025", type: "Religious" },
    { id: 5, name: "Christmas", date: "Dec 25, 2025", type: "Religious" },
  ];

  // Process timetable slots into a lookup map: dayOfWeek -> periodNumber -> slot
  const timetableMap = React.useMemo(() => {
    const map = {};
    if (timetableSlots) {
      timetableSlots.forEach((slot) => {
        const day = parseInt(slot.day_of_week);
        const period = slot.period_number;
        if (!map[day]) map[day] = {};
        map[day][period] = slot;
      });
    }
    return map;
  }, [timetableSlots]);

  // Get current day of week (1=Monday, 7=Sunday) for highlighting
  const getDayName = (dayNum) => {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return days[dayNum] || "";
  };

  if (loading) {
    return <div className="text-center py-12">Loading timetable...</div>;
  }
  if (error) {
    return <div className="text-center text-destructive p-6">Error loading timetable: {error.message}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Calendar & Timetable Management</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={refetch}
            className="px-4 py-2 bg-primary/10 text-primary rounded-hover hover:bg-primary/20 transition-colors"
          >
            Refresh
          </button>
          <button
            className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Export Calendar
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Working Days */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-4">
            <div className="flex items-center space-x-3 mb-3">
              <Calendar className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="font-semibold">
                  Working Days
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Configure school working days and holidays
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {workingDays.map((day) => (
                <div key={day.id} className="flex items-start space-x-3 p-2 bg-primary/5 rounded-lg">
                  <div className="h-6 w-6 bg-primary/20 rounded-lg flex items-center justify-center shrink-0">
                    {day.status === "Working" ? (
                      <CheckCircle className="h-3 w-3 text-primary" />
                    ) : day.status === "Holiday" ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-3 w-3 text-destructive"
                        >
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      ) : (
                        <Clock className="h-3 w-3 text-warning" />
                      )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">{day.day}</p>
                    <p className="text-xs text-muted-foreground capitalize">{day.status}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Periods & Timings */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-4">
            <div className="flex items-center space-x-3 mb-3">
              <Clock className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="font-semibold">
                  Periods & Timings
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Set up daily schedule and periods
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {periods.map((period) => (
                <div key={period.id} className="flex items-start space-x-3 p-2 bg-primary/5 rounded-lg">
                  <div className="h-6 w-6 bg-primary/20 rounded-lg flex items-center justify-center shrink-0">
                    <Clock className="h-3 w-3 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">{period.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {period.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Holidays */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-4">
            <div className="flex items-center space-x-3 mb-3">
              <MapPin className="h-5 w-5 text-primary" />
              <div className="space-y-1">
                <CardTitle variant="h3" className="font-semibold">
                  Holidays & Events
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Academic holidays and special events
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {holidays.map((holiday) => (
                <div key={holiday.id} className="p-3 bg-primary/10 rounded-lg border-l-4 border-primary">
                  <div className="flex items-start space-x-3">
                    <div className="h-8 w-8 bg-primary/20 rounded-lg flex items-center justify-center">
                      <Calendar className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="font-medium">{holiday.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {holiday.date} • {holiday.type} Holiday
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <div className="flex justify-between mb-4">
          <h2 className="text-lg font-semibold">Weekly Timetable</h2>
          <button
            onClick={refetch}
            className="px-4 py-2 bg-primary/10 text-primary rounded-hover hover:bg-primary/20 transition-colors"
          >
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-border">
            <thead>
              <tr className="bg-muted/50">
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Time / Day</th>
                {/* Days Monday to Saturday (we skip Sunday as it's holiday) */}
                {[1, 2, 3, 4, 5, 6].map((dayNum) => (
                  <th key={dayNum} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                    {getDayName(dayNum)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.slice(0, 8).map((period, index) => (
                <tr key={index} className="border-t border-border">
                  <td className="px-4 py-3 text-sm font-mono">{period.time}</td>
                  {[1, 2, 3, 4, 5, 6].map((dayNum) => (
                    <td key={dayNum} className="px-4 py-3">
                      {timetableMap[dayNum] && timetableMap[dayNum][period.id] ? (
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <div className="font-medium text-primary">
                            {timetableMap[dayNum][period.id].subject?.name || "N/A"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {timetableMap[dayNum][period.id].teacher?.full_name || "N/A"}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground italic">Free</div>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="text-lg font-semibold">Academic Calendar</h2>
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="p-4 bg-primary/10 rounded-lg">
              <h3 className="font-semibold mb-3">Upcoming Exams</h3>
              <div className="space-y-2">
                <div className="flex items-start space-x-3 p-3 bg-secondary/5 rounded-lg">
                  <div className="h-8 w-8 bg-primary/10 rounded-lg flex items-center justify-center">
                    <TrendingUp className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Mid Term Exams</p>
                    <p className="text-xs text-muted-foreground">
                      Jan 15-22, 2025 • Classes 1-12
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 bg-secondary/5 rounded-lg">
                  <div className="h-8 w-8 bg-primary/10 rounded-lg flex items-center justify-center">
                    <TrendingUp className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Annual Exams</p>
                    <p className="text-xs text-muted-foreground">
                      Mar 10-25, 2025 • Classes 1-12
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="p-4 bg-primary/10 rounded-lg">
              <h3 className="font-semibold mb-3">School Events</h3>
              <div className="space-y-2">
                <div className="flex items-start space-x-3 p-3 bg-secondary/5 rounded-lg">
                  <div className="h-8 w-8 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Zap className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Sports Day</p>
                    <p className="text-xs text-muted-foreground">
                      Feb 15, 2025 • All Classes
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 bg-secondary/5 rounded-lg">
                  <div className="h-8 w-8 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Zap className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Annual Day</p>
                    <p className="text-xs text-muted-foreground">
                      Mar 30, 2025 • All Classes
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 bg-secondary/5 rounded-lg">
                  <div className="h-8 w-8 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Zap className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Science Exhibition</p>
                    <p className="text-xs text-muted-foreground">
                      Apr 20, 2025 • Classes 6-12
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Helper icons (same as before) */
function X({ className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function Zap({ className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polygon points="13 2 3 14 12 14 3 22 13 10 23 22" />
    </svg>
  );
}

function Activity({ className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M2 12h2l4 6-4 6 2 2l4-6 4 6 2 2l4-6" />
    </svg>
  );
}

function TrendingUp({ className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 12 12 16 8 12" />
    </svg>
  );
}