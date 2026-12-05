import React, { useEffect, useState } from "react";
import { Building2, CalendarCheck, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Appointment } from "@/lib/types";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldLabel,
  KpiCard,
  inputBaseClass,
} from "@/components/ui";

const todayIso = () => new Date().toISOString().slice(0, 10);

const INITIAL_APPT_FORM = {
  customer_name: "",
  phone: "",
  visit_type: "site_visit",
  location: "",
  service_needed: "",
  scheduled_date: todayIso(),
  scheduled_time: "",
  notes: "",
};

const APPOINTMENT_STATUSES = ["pending", "confirmed", "completed", "cancelled"];

export function AppointmentsTab({
  appointments,
  onRefresh,
  notify,
}: {
  appointments: Appointment[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [apptFilter, setApptFilter] = useState("all");
  const [apptForm, setApptForm] = useState(INITIAL_APPT_FORM);
  const [slots, setSlots] = useState<{ available: string[]; booked: string[] }>({
    available: ["10:00 AM", "12:00 PM", "02:30 PM", "04:30 PM", "06:00 PM"],
    booked: [],
  });

  useEffect(() => {
    const target = apptForm.scheduled_date || todayIso();
    api
      .getAppointmentSlots(target)
      .then((res) => setSlots({ available: res.available, booked: res.booked }))
      .catch(() => {});
  }, [apptForm.scheduled_date, appointments.length]);

  const handleAddAppointment = async () => {
    if (!apptForm.customer_name.trim() || !apptForm.phone.trim()) {
      notify("Please enter customer name and phone");
      return;
    }
    try {
      await api.createAppointment({
        ...apptForm,
        scheduled_date: apptForm.scheduled_date || todayIso(),
      });
      setApptForm({ ...INITIAL_APPT_FORM, scheduled_date: todayIso() });
      await onRefresh();
      notify("Appointment scheduled");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to schedule appointment");
    }
  };

  const handleAppointmentStatus = async (id: number, status: string) => {
    try {
      await api.updateAppointmentStatus(id, status);
      await onRefresh();
      notify(`Appointment marked ${status}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to update appointment");
    }
  };

  const handleDeleteAppointment = async (id: number) => {
    try {
      await api.deleteAppointment(id);
      await onRefresh();
      notify("Appointment removed");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to delete appointment");
    }
  };

  const filteredAppointments = appointments.filter(
    (a) => apptFilter === "all" || a.status === apptFilter
  );

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <KpiCard
          label="Pending Confirmation"
          value={appointments.filter((a) => a.status === "pending").length}
          subtext="Waiting for showroom confirmation"
          icon={CalendarCheck}
          accentTone="brass"
        />
        <KpiCard
          label="Confirmed Visits"
          value={appointments.filter((a) => a.status === "confirmed").length}
          subtext="On the schedule"
          icon={CheckCircle2}
          accentTone="emerald"
        />
        <KpiCard
          label="Completed Visits"
          value={appointments.filter((a) => a.status === "completed").length}
          subtext="Site measurements finished"
          icon={Building2}
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[var(--accent-brass)]" />
            <CardTitle>Schedule Site Measurement or Showroom Visit</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <FieldLabel htmlFor="appt-name">Customer Name</FieldLabel>
            <input
              id="appt-name"
              value={apptForm.customer_name}
              onChange={(e) => setApptForm({ ...apptForm, customer_name: e.target.value })}
              placeholder="e.g., Srinivas Rao"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-phone">Phone Number</FieldLabel>
            <input
              id="appt-phone"
              value={apptForm.phone}
              onChange={(e) => setApptForm({ ...apptForm, phone: e.target.value })}
              placeholder="+91 98..."
              className={`${inputBaseClass} font-mono`}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-type">Visit Type</FieldLabel>
            <select
              id="appt-type"
              value={apptForm.visit_type}
              onChange={(e) => setApptForm({ ...apptForm, visit_type: e.target.value })}
              className={inputBaseClass}
            >
              <option value="site_visit">Site Measurement Visit</option>
              <option value="showroom_visit">Showroom Visit</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="appt-location">Location / Area</FieldLabel>
            <input
              id="appt-location"
              value={apptForm.location}
              onChange={(e) => setApptForm({ ...apptForm, location: e.target.value })}
              placeholder="Downtown, Main Street..."
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-service">Service Needed</FieldLabel>
            <input
              id="appt-service"
              value={apptForm.service_needed}
              onChange={(e) => setApptForm({ ...apptForm, service_needed: e.target.value })}
              placeholder="Roller Blinds, Kitchen..."
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-date">Scheduled Date</FieldLabel>
            <input
              id="appt-date"
              type="date"
              value={apptForm.scheduled_date}
              onChange={(e) => setApptForm({ ...apptForm, scheduled_date: e.target.value })}
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-time">Preferred Time</FieldLabel>
            <input
              id="appt-time"
              value={apptForm.scheduled_time}
              onChange={(e) => setApptForm({ ...apptForm, scheduled_time: e.target.value })}
              placeholder="11:00 AM"
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="appt-notes">Notes</FieldLabel>
            <input
              id="appt-notes"
              value={apptForm.notes}
              onChange={(e) => setApptForm({ ...apptForm, notes: e.target.value })}
              placeholder="Optional site notes..."
              className={inputBaseClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-[var(--text-secondary)] mr-1">
              Open Slots ({apptForm.scheduled_date || "Today"}):
            </span>
            {slots.available.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setApptForm({ ...apptForm, scheduled_time: s })}
                className={`cursor-pointer px-3 py-1 rounded-full text-xs font-mono border transition ${
                  apptForm.scheduled_time === s
                    ? "bg-[var(--bg-ink)] text-white border-[var(--bg-ink)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                }`}
              >
                {s}
              </button>
            ))}
            {slots.booked.map((b) => (
              <span
                key={b}
                className="px-3 py-1 rounded-full text-xs font-mono bg-rose-50 text-rose-700 border border-rose-200 line-through"
                title="Already booked"
              >
                {b}
              </span>
            ))}
          </div>
          <div className="flex items-end">
            <Button variant="primary" onClick={handleAddAppointment} className="w-full">
              <Plus className="w-4 h-4" />
              <span>Add Appointment</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {["all", ...APPOINTMENT_STATUSES].map((st) => (
          <button
            key={st}
            onClick={() => setApptFilter(st)}
            className={`cursor-pointer min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] ${
              apptFilter === st
                ? "bg-[var(--bg-ink)] text-white"
                : "bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            <tr>
              <th className="p-4">Customer</th>
              <th className="p-4">Type</th>
              <th className="p-4">Area &amp; Service</th>
              <th className="p-4">Date &amp; Time</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filteredAppointments.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={CalendarCheck}
                    title="No Appointments Scheduled"
                    description="WhatsApp bookings and manual site visits appear here."
                  />
                </td>
              </tr>
            )}
            {filteredAppointments.map((a) => (
              <tr key={a.id} className="hover:bg-[var(--bg-subtle)]/50 transition">
                <td className="p-4 font-medium">
                  {a.customer_name || a.phone}
                  <div className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">
                    {a.phone}
                  </div>
                </td>
                <td className="p-4 text-xs font-mono uppercase text-[var(--accent-brass)]">
                  {(a.visit_type || "site_visit").replace("_", " ")}
                </td>
                <td className="p-4">
                  <div className="text-sm font-medium">{a.location || "Local Area"}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {a.service_needed || a.notes || "—"}
                  </div>
                </td>
                <td className="p-4 font-mono text-xs tabular-nums">
                  {a.scheduled_date || "TBD"} {a.scheduled_time ? `· ${a.scheduled_time}` : ""}
                </td>
                <td className="p-4">
                  <select
                    aria-label={`Status for ${a.customer_name || a.phone}`}
                    value={a.status}
                    onChange={(e) => handleAppointmentStatus(a.id, e.target.value)}
                    className="cursor-pointer border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs bg-white font-medium min-h-[36px]"
                  >
                    {APPOINTMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-4 text-right">
                  <Button
                    variant="ghost"
                    onClick={() => handleDeleteAppointment(a.id)}
                    className="min-h-[36px] px-2 text-[var(--text-secondary)] hover:text-rose-700"
                    title="Delete appointment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
