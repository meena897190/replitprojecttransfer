import { FormEvent, useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

const queryClient = new QueryClient();

type Role = "super_admin" | "admin" | "doctor" | "patient" | "pharmacist";
type User = { id: string; hospitalId?: string | null; name: string; email: string; role: Role; phone?: string | null; specialty?: string | null };
type Hospital = { id: string; name: string; address: string; phone: string; email: string; gst: string; logo?: string | null; currency: string };
type Patient = { id: string; hospitalId: string; name: string; email: string; phone: string; age?: number; gender?: string; address?: string };
type Appointment = { id: string; hospitalId: string; patientId: string; doctorId: string; scheduledAt: string; status: string; reason?: string };
type Medicine = { id: string; hospitalId: string; medicineName: string; category: string; batchNumber: string; expiryDate: string; quantityAvailable: number; unitPrice: number; gstPercentage: number; supplierDetails: string };
type Prescription = { id: string; hospitalId: string; patientId: string; doctorId: string; diagnosis: string; medicines: Array<{ name: string; quantity: number; dosage: string; duration: string; notes?: string }> };
type Bill = { id: string; hospitalId: string; receiptNumber: string; hospitalName: string; totalAmount: number; createdAt: string };
type ChatMessage = { id: string; hospitalId: string; senderId: string; recipientId: string; message: string; createdAt: string };
type Summary = { hasData: boolean; hospitals: number; users: number; patients: number; appointments: number; medicines: number; lowStock: number; expiringSoon: number; salesTotal: number; recentActivity: string[] };

type DataState = {
  hospitals: Hospital[];
  users: User[];
  patients: Patient[];
  appointments: Appointment[];
  medicines: Medicine[];
  prescriptions: Prescription[];
  bills: Bill[];
  chats: ChatMessage[];
  summary: Summary | null;
};

const emptyData: DataState = {
  hospitals: [],
  users: [],
  patients: [],
  appointments: [],
  medicines: [],
  prescriptions: [],
  bills: [],
  chats: [],
  summary: null,
};

async function api<T>(path: string, token?: string | null, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("content-type") && options.body) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers });
  const raw = await response.text();
  const body = raw ? JSON.parse(raw) : null;
  if (!response.ok) throw new Error(body?.message || "Request failed, try again");
  return body as T;
}

function Field({ label, value, setValue, type = "text", required = false }: { label: string; value: string; setValue: (value: string) => void; type?: string; required?: boolean }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      <input
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-950 outline-none transition focus:border-slate-950"
        type={type}
        value={value}
        required={required}
        onChange={(event) => setValue(event.target.value)}
      />
    </label>
  );
}

function SelectField({ label, value, setValue, options, required = false, placeholder = "Select an option" }: { label: string; value: string; setValue: (value: string) => void; options: Array<{ value: string; label: string }>; required?: boolean; placeholder?: string }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      <select
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-950 outline-none transition focus:border-slate-950"
        value={value}
        required={required}
        onChange={(event) => setValue(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">{children}</div>;
}

function Button({ children, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 ${className}`} {...props}>{children}</button>;
}

function AuthScreen({ onAuth }: { onAuth: (token: string, refreshToken: string, user: User) => void }) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = mode === "signup" ? { name, email, password, role: "super_admin" } : { email, password };
      const result = await api<{ token: string; refreshToken: string; user: User }>(`/api/auth/${mode === "signup" ? "signup" : "login"}`, null, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      onAuth(result.token, result.refreshToken, result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-950">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-10 lg:grid-cols-[1fr_430px]">
        <section className="space-y-6">
          <div className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Blank-start hospital SaaS</div>
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">Quantum Help Desk Systems</h1>
            <p className="max-w-2xl text-lg leading-8 text-slate-600">Start with an empty database. The first action is manual Super Admin signup, then hospitals, staff, patients, inventory, appointments, prescriptions and bills are created from real input.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 p-4 text-sm text-slate-600">Multiple hospitals with isolated records.</div>
            <div className="rounded-2xl border border-slate-200 p-4 text-sm text-slate-600">No demo hospitals, users, charts, medicines or chats.</div>
          </div>
        </section>
        <Card>
          <div className="mb-5">
            <h2 className="text-xl font-semibold">Access workspace</h2>
            <p className="mt-1 text-sm text-slate-500">Create the Super Admin first, or sign in after an account exists.</p>
          </div>
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
            <button className={`rounded-lg py-2 ${mode === "signup" ? "bg-white shadow-sm" : "text-slate-500"}`} onClick={() => setMode("signup")}>Super Admin signup</button>
            <button className={`rounded-lg py-2 ${mode === "login" ? "bg-white shadow-sm" : "text-slate-500"}`} onClick={() => setMode("login")}>Sign in</button>
          </div>
          {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <form className="space-y-4" onSubmit={submit}>
            {mode === "signup" && <Field label="Name" value={name} setValue={setName} required />}
            <Field label="Email" type="email" value={email} setValue={setEmail} required />
            <Field label="Password" type="password" value={password} setValue={setPassword} required />
            <Button className="w-full" disabled={loading}>{loading ? "Please wait" : mode === "signup" ? "Create Super Admin" : "Sign in"}</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return <Card><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></Card>;
}

function Layout({ user, section, setSection, logout, children }: { user: User; section: string; setSection: (section: string) => void; logout: () => void; children: React.ReactNode }) {
  const nav = ["Dashboard", "Hospitals", "Users", "Patients", "Appointments", "Pharmacy", "Prescriptions", "Billing", "AI Triage", "Chat", "Settings"];
  const visible = nav.filter((item) => item !== "Hospitals" || user.role === "super_admin");
  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 md:flex">
      <aside className="border-b border-slate-200 bg-white p-4 md:min-h-screen md:w-72 md:border-b-0 md:border-r">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 font-bold text-white">Q</div>
          <div><h1 className="font-semibold">Quantum Help Desk</h1><p className="text-xs text-slate-500">{user.role.replace("_", " ")}</p></div>
        </div>
        <nav className="grid gap-1">
          {visible.map((item) => <button key={item} onClick={() => setSection(item)} className={`rounded-xl px-3 py-2 text-left text-sm font-medium ${section === item ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{item}</button>)}
        </nav>
        <button onClick={logout} className="mt-5 w-full rounded-xl border border-slate-200 px-3 py-2 text-left text-sm font-medium text-red-700">Sign out</button>
      </aside>
      <main className="flex-1 p-5 md:p-8"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}

function DataTable({ rows, empty, columns, onDelete }: { rows: Record<string, unknown>[]; empty: string; columns: string[]; onDelete?: (row: Record<string, unknown>) => void }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-500"><tr>{columns.map((col) => <th key={col} className="px-4 py-3 font-medium">{col}</th>)}{onDelete && <th className="px-4 py-3 font-medium">Action</th>}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={String(row.id || index)} className="border-t border-slate-100">{columns.map((col) => <td key={col} className="px-4 py-3">{String(row[col] ?? "")}</td>)}{onDelete && <td className="px-4 py-3"><button className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-700" onClick={() => onDelete(row)}>Delete</button></td>}</tr>)}</tbody>
      </table>
    </div>
  );
}

function AppWorkspace() {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });
  const [section, setSection] = useState("Dashboard");
  const [data, setData] = useState<DataState>(emptyData);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const firstHospital = data.hospitals[0]?.id || user?.hospitalId || "";
  const doctors = useMemo(() => data.users.filter((item) => item.role === "doctor"), [data.users]);
  const hospitalLabel = (id?: string | null) => data.hospitals.find((item) => item.id === id)?.name || "Unassigned";
  const userLabel = (id: string) => data.users.find((item) => item.id === id)?.name || id.slice(0, 8);
  const patientLabel = (id: string) => data.patients.find((item) => item.id === id)?.name || id.slice(0, 8);

  async function loadAll(activeToken = token) {
    if (!activeToken) return;
    const [summary, hospitals, users, patients, appointments, medicines, prescriptions, bills, chats] = await Promise.all([
      api<Summary>("/api/analytics/summary", activeToken),
      api<Hospital[]>("/api/hospitals", activeToken),
      api<User[]>("/api/users", activeToken),
      api<Patient[]>("/api/patients", activeToken),
      api<Appointment[]>("/api/appointments", activeToken),
      api<Medicine[]>("/api/inventory", activeToken),
      api<Prescription[]>("/api/prescriptions", activeToken),
      api<Bill[]>("/api/bills", activeToken),
      api<ChatMessage[]>("/api/chat/messages", activeToken),
    ]);
    setData({ summary, hospitals, users, patients, appointments, medicines, prescriptions, bills, chats });
  }

  useEffect(() => {
    if (token && user) loadAll().catch((err) => setError(err instanceof Error ? err.message : "Could not load data"));
  }, [token, user]);

  function onAuth(nextToken: string, refreshToken: string, nextUser: User) {
    localStorage.setItem("token", nextToken);
    localStorage.setItem("refreshToken", refreshToken);
    localStorage.setItem("user", JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  function logout() {
    localStorage.clear();
    setToken(null);
    setUser(null);
    setData(emptyData);
  }

  async function submit(path: string, payload: Record<string, unknown>, success: string) {
    setError("");
    setMessage("");
    try {
      await api(path, token, { method: "POST", body: JSON.stringify(payload) });
      setMessage(success);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed, try again");
    }
  }

  async function remove(path: string, success: string) {
    if (user?.role !== "super_admin") return setError("Only Super Admin can delete data");
    if (!window.confirm("Delete this record permanently?")) return;
    setError("");
    setMessage("");
    try {
      await api(path, token, { method: "DELETE" });
      setMessage(success);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed, try again");
    }
  }

  if (!token || !user) return <AuthScreen onAuth={onAuth} />;

  const patientRows = data.patients.map((item) => ({ id: item.id, "Patient ID": item.id, Name: item.name, Email: item.email, Phone: item.phone, Hospital: hospitalLabel(item.hospitalId) }));
  const userRows = data.users.map((item) => ({ id: item.id, "User ID": item.id, Name: item.name, Email: item.email, Role: item.role, Hospital: item.hospitalId ? hospitalLabel(item.hospitalId) : "All hospitals" }));
  const medicineRows = data.medicines.map((item) => ({ id: item.id, "Medicine ID": item.id, Medicine: item.medicineName, Category: item.category, Stock: item.quantityAvailable, Expiry: new Date(item.expiryDate).toLocaleDateString(), Price: `₹${item.unitPrice}` }));
  const appointmentRows = data.appointments.map((item) => ({ id: item.id, "Appointment ID": item.id, Patient: patientLabel(item.patientId), Doctor: userLabel(item.doctorId), Status: item.status, Time: new Date(item.scheduledAt).toLocaleString() }));
  const billRows = data.bills.map((item) => ({ id: item.id, "Bill ID": item.id, Receipt: item.receiptNumber, Hospital: item.hospitalName, Total: `₹${item.totalAmount}`, Date: new Date(item.createdAt).toLocaleString() }));

  return (
    <Layout user={user} section={section} setSection={setSection} logout={logout}>
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 className="text-3xl font-semibold tracking-tight">{section}</h2><p className="mt-1 text-slate-500">All records come from your database. Empty modules show empty states.</p></div>
        <Button onClick={() => loadAll()}>Refresh</Button>
      </div>
      {message && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</div>}
      {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

      {section === "Dashboard" && (
        <div className="space-y-6">
          {!data.summary?.hasData || data.summary.hospitals === 0 ? <Empty>No data available. Start by creating a hospital.</Empty> : null}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Hospitals" value={data.summary?.hospitals ?? 0} />
            <Stat label="Users" value={data.summary?.users ?? 0} />
            <Stat label="Patients" value={data.summary?.patients ?? 0} />
            <Stat label="Sales" value={`₹${data.summary?.salesTotal ?? 0}`} />
          </div>
        </div>
      )}

      {section === "Hospitals" && <HospitalForm submit={submit} hospitals={data.hospitals} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Users" && <UserForm submit={submit} rows={userRows} firstHospital={firstHospital} hospitals={data.hospitals} currentUser={user} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Patients" && <PatientForm submit={submit} rows={patientRows} firstHospital={firstHospital} user={user} hospitals={data.hospitals} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Appointments" && <AppointmentForm submit={submit} rows={appointmentRows} patients={data.patients} doctors={doctors} hospitals={data.hospitals} firstHospital={firstHospital} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Pharmacy" && <MedicineForm submit={submit} rows={medicineRows} firstHospital={firstHospital} user={user} hospitals={data.hospitals} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Prescriptions" && <PrescriptionForm submit={submit} prescriptions={data.prescriptions} patients={data.patients} doctors={doctors} hospitals={data.hospitals} firstHospital={firstHospital} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Billing" && <BillingForm submit={submit} rows={billRows} prescriptions={data.prescriptions} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "AI Triage" && <AiForm token={token} patients={data.patients} prescriptions={data.prescriptions} />}
      {section === "Chat" && <ChatForm submit={submit} chats={data.chats} users={data.users} hospitals={data.hospitals} firstHospital={firstHospital} remove={remove} canDelete={user.role === "super_admin"} />}
      {section === "Settings" && <Settings hospitals={data.hospitals} user={user} />}
    </Layout>
  );
}

function HospitalForm({ submit, hospitals, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; hospitals: Hospital[]; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ name: "", address: "", phone: "", email: "", gst: "", logo: "", currency: "" });
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={hospitals.map((h) => ({ id: h.id, "Hospital ID": h.id, Name: h.name, Email: h.email, Phone: h.phone, GST: h.gst, Currency: h.currency }))} empty="No hospitals yet" columns={["Hospital ID", "Name", "Email", "Phone", "GST", "Currency"]} onDelete={canDelete ? (row) => remove(`/api/hospitals/${row.id}`, "Hospital and its data deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Create hospital</h3><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/hospitals", { ...form, currency: form.currency || "INR" }, "Hospital created"); }}><Field label="Hospital Name" value={form.name} setValue={(v) => setForm({ ...form, name: v })} required /><Field label="Address" value={form.address} setValue={(v) => setForm({ ...form, address: v })} required /><Field label="Phone" value={form.phone} setValue={(v) => setForm({ ...form, phone: v })} required /><Field label="Email" type="email" value={form.email} setValue={(v) => setForm({ ...form, email: v })} required /><Field label="GST" value={form.gst} setValue={(v) => setForm({ ...form, gst: v })} required /><Field label="Logo URL" value={form.logo} setValue={(v) => setForm({ ...form, logo: v })} /><Field label="Currency" value={form.currency} setValue={(v) => setForm({ ...form, currency: v })} /><Button className="w-full">Create</Button></form></Card></div>;
}

function UserForm({ submit, rows, firstHospital, hospitals, currentUser, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; rows: Record<string, unknown>[]; firstHospital: string; hospitals: Hospital[]; currentUser: User; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", name: "", email: "", password: "", role: "doctor", phone: "", specialty: "" });
  const hospitalOptions = currentUser.role === "super_admin" ? hospitals.map((h) => ({ value: h.id, label: h.name })) : hospitals.filter((h) => h.id === currentUser.hospitalId).map((h) => ({ value: h.id, label: h.name }));
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No users yet" columns={["User ID", "Name", "Email", "Role", "Hospital"]} onDelete={canDelete ? (row) => remove(`/api/users/${row.id}`, "User deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Add user</h3>{!hospitals.length && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Create a hospital first, then add users.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/users", { ...form, hospitalId: form.hospitalId || firstHospital }, "User created"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v })} options={hospitalOptions} required placeholder="Choose hospital" /><Field label="Name" value={form.name} setValue={(v) => setForm({ ...form, name: v })} required /><Field label="Email" type="email" value={form.email} setValue={(v) => setForm({ ...form, email: v })} required /><Field label="Password" type="password" value={form.password} setValue={(v) => setForm({ ...form, password: v })} required /><SelectField label="Role" value={form.role} setValue={(v) => setForm({ ...form, role: v })} required options={[{ value: "admin", label: "Admin" }, { value: "doctor", label: "Doctor" }, { value: "patient", label: "Patient" }, { value: "pharmacist", label: "Pharmacist" }]} /><Field label="Phone" value={form.phone} setValue={(v) => setForm({ ...form, phone: v })} /><Field label="Specialty" value={form.specialty} setValue={(v) => setForm({ ...form, specialty: v })} /><Button className="w-full" disabled={!hospitals.length}>Create</Button></form></Card></div>;
}

function PatientForm({ submit, rows, firstHospital, user, hospitals, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; rows: Record<string, unknown>[]; firstHospital: string; user: User; hospitals: Hospital[]; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", name: "", email: "", phone: "", age: "", gender: "", address: "" });
  const hospitalOptions = user.role === "super_admin" ? hospitals.map((h) => ({ value: h.id, label: h.name })) : hospitals.filter((h) => h.id === user.hospitalId).map((h) => ({ value: h.id, label: h.name }));
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No patients yet" columns={["Patient ID", "Name", "Email", "Phone", "Hospital"]} onDelete={canDelete ? (row) => remove(`/api/patients/${row.id}`, "Patient deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Add patient</h3>{!hospitals.length && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Create a hospital first, then add patients.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/patients", { ...form, age: form.age ? Number(form.age) : undefined, hospitalId: user.hospitalId || form.hospitalId || firstHospital }, "Patient created"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v })} options={hospitalOptions} required placeholder="Choose hospital" /><Field label="Name" value={form.name} setValue={(v) => setForm({ ...form, name: v })} required /><Field label="Email" type="email" value={form.email} setValue={(v) => setForm({ ...form, email: v })} required /><Field label="Phone" value={form.phone} setValue={(v) => setForm({ ...form, phone: v })} required /><Field label="Age" type="number" value={form.age} setValue={(v) => setForm({ ...form, age: v })} /><Field label="Gender" value={form.gender} setValue={(v) => setForm({ ...form, gender: v })} /><Field label="Address" value={form.address} setValue={(v) => setForm({ ...form, address: v })} /><Button className="w-full" disabled={!hospitals.length}>Create</Button></form></Card></div>;
}

function AppointmentForm({ submit, rows, patients, doctors, hospitals, firstHospital, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; rows: Record<string, unknown>[]; patients: Patient[]; doctors: User[]; hospitals: Hospital[]; firstHospital: string; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", patientId: "", doctorId: "", scheduledAt: "", reason: "" });
  const hospitalId = form.hospitalId || firstHospital;
  const hospitalPatients = patients.filter((patient) => patient.hospitalId === hospitalId);
  const hospitalDoctors = doctors.filter((doctor) => doctor.hospitalId === hospitalId);
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No appointments yet" columns={["Appointment ID", "Patient", "Doctor", "Status", "Time"]} onDelete={canDelete ? (row) => remove(`/api/appointments/${row.id}`, "Appointment deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Create appointment</h3>{(!hospitalPatients.length || !hospitalDoctors.length) && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Add at least one patient and one doctor for this hospital first.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/appointments", { ...form, hospitalId, patientId: form.patientId || hospitalPatients[0]?.id, doctorId: form.doctorId || hospitalDoctors[0]?.id }, "Appointment created"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v, patientId: "", doctorId: "" })} options={hospitals.map((h) => ({ value: h.id, label: `${h.name} · ${h.id.slice(0, 8)}` }))} required placeholder="Choose hospital" /><SelectField label="Patient" value={form.patientId} setValue={(v) => setForm({ ...form, patientId: v })} options={hospitalPatients.map((p) => ({ value: p.id, label: `${p.name} · ID ${p.id.slice(0, 8)}` }))} required placeholder="Choose patient" /><SelectField label="Doctor" value={form.doctorId} setValue={(v) => setForm({ ...form, doctorId: v })} options={hospitalDoctors.map((d) => ({ value: d.id, label: `${d.name}${d.specialty ? ` · ${d.specialty}` : ""}` }))} required placeholder="Choose doctor" /><Field label="Date and Time" type="datetime-local" value={form.scheduledAt} setValue={(v) => setForm({ ...form, scheduledAt: v })} required /><Field label="Reason" value={form.reason} setValue={(v) => setForm({ ...form, reason: v })} /><Button className="w-full" disabled={!hospitalPatients.length || !hospitalDoctors.length}>Create</Button></form></Card></div>;
}

function MedicineForm({ submit, rows, firstHospital, user, hospitals, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; rows: Record<string, unknown>[]; firstHospital: string; user: User; hospitals: Hospital[]; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", medicineName: "", category: "", batchNumber: "", expiryDate: "", quantityAvailable: "", unitPrice: "", gstPercentage: "", supplierDetails: "" });
  const hospitalOptions = user.role === "super_admin" ? hospitals.map((h) => ({ value: h.id, label: h.name })) : hospitals.filter((h) => h.id === user.hospitalId).map((h) => ({ value: h.id, label: h.name }));
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No medicines yet" columns={["Medicine ID", "Medicine", "Category", "Stock", "Expiry", "Price"]} onDelete={canDelete ? (row) => remove(`/api/inventory/${row.id}`, "Medicine deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Add medicine</h3><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/inventory", { ...form, hospitalId: user.hospitalId || form.hospitalId || firstHospital, quantityAvailable: Number(form.quantityAvailable), unitPrice: Number(form.unitPrice), gstPercentage: Number(form.gstPercentage) }, "Medicine added"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v })} options={hospitalOptions.map((h) => ({ ...h, label: `${h.label} · ${h.value.slice(0, 8)}` }))} required placeholder="Choose hospital" /><Field label="Medicine Name" value={form.medicineName} setValue={(v) => setForm({ ...form, medicineName: v })} required /><Field label="Category" value={form.category} setValue={(v) => setForm({ ...form, category: v })} required /><Field label="Batch Number" value={form.batchNumber} setValue={(v) => setForm({ ...form, batchNumber: v })} required /><Field label="Expiry Date" type="date" value={form.expiryDate} setValue={(v) => setForm({ ...form, expiryDate: v })} required /><Field label="Quantity" type="number" value={form.quantityAvailable} setValue={(v) => setForm({ ...form, quantityAvailable: v })} required /><Field label="Unit Price" type="number" value={form.unitPrice} setValue={(v) => setForm({ ...form, unitPrice: v })} required /><Field label="GST %" type="number" value={form.gstPercentage} setValue={(v) => setForm({ ...form, gstPercentage: v })} required /><Field label="Supplier Details" value={form.supplierDetails} setValue={(v) => setForm({ ...form, supplierDetails: v })} required /><Button className="w-full" disabled={!hospitals.length}>Add</Button></form></Card></div>;
}

function PrescriptionForm({ submit, prescriptions, patients, doctors, hospitals, firstHospital, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; prescriptions: Prescription[]; patients: Patient[]; doctors: User[]; hospitals: Hospital[]; firstHospital: string; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", patientId: "", doctorId: "", diagnosis: "", medicineName: "", quantity: "1", dosage: "", duration: "", notes: "" });
  const hospitalId = form.hospitalId || firstHospital;
  const hospitalPatients = patients.filter((patient) => patient.hospitalId === hospitalId);
  const hospitalDoctors = doctors.filter((doctor) => doctor.hospitalId === hospitalId);
  const patientName = (id: string) => patients.find((p) => p.id === id)?.name || id.slice(0, 8);
  const doctorName = (id: string) => doctors.find((d) => d.id === id)?.name || id.slice(0, 8);
  const rows = prescriptions.map((p) => ({ id: p.id, "Prescription ID": p.id, Diagnosis: p.diagnosis, Patient: patientName(p.patientId), Doctor: doctorName(p.doctorId), Medicines: p.medicines.length }));
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No prescriptions yet" columns={["Prescription ID", "Diagnosis", "Patient", "Doctor", "Medicines"]} onDelete={canDelete ? (row) => remove(`/api/prescriptions/${row.id}`, "Prescription deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Create prescription</h3>{(!hospitalPatients.length || !hospitalDoctors.length) && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Add a patient and doctor for this hospital before creating prescriptions.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/prescriptions", { hospitalId, patientId: form.patientId || hospitalPatients[0]?.id, doctorId: form.doctorId || hospitalDoctors[0]?.id, diagnosis: form.diagnosis, medicines: [{ name: form.medicineName, quantity: Number(form.quantity), dosage: form.dosage, duration: form.duration, notes: form.notes }] }, "Prescription created"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v, patientId: "", doctorId: "" })} options={hospitals.map((h) => ({ value: h.id, label: `${h.name} · ${h.id.slice(0, 8)}` }))} required placeholder="Choose hospital" /><SelectField label="Patient ID" value={form.patientId} setValue={(v) => setForm({ ...form, patientId: v })} options={hospitalPatients.map((p) => ({ value: p.id, label: `${p.name} · Patient ID ${p.id.slice(0, 8)}` }))} required placeholder="Choose patient" /><SelectField label="Doctor" value={form.doctorId} setValue={(v) => setForm({ ...form, doctorId: v })} options={hospitalDoctors.map((d) => ({ value: d.id, label: `${d.name}${d.specialty ? ` · ${d.specialty}` : ""}` }))} required placeholder="Choose doctor" /><Field label="Diagnosis" value={form.diagnosis} setValue={(v) => setForm({ ...form, diagnosis: v })} required /><Field label="Medicine Name" value={form.medicineName} setValue={(v) => setForm({ ...form, medicineName: v })} required /><Field label="Quantity" type="number" value={form.quantity} setValue={(v) => setForm({ ...form, quantity: v })} required /><Field label="Dosage" value={form.dosage} setValue={(v) => setForm({ ...form, dosage: v })} required /><Field label="Duration" value={form.duration} setValue={(v) => setForm({ ...form, duration: v })} required /><Field label="Notes" value={form.notes} setValue={(v) => setForm({ ...form, notes: v })} /><Button className="w-full" disabled={!hospitalPatients.length || !hospitalDoctors.length}>Create</Button></form></Card></div>;
}

function BillingForm({ submit, rows, prescriptions, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; rows: Record<string, unknown>[]; prescriptions: Prescription[]; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [prescriptionId, setPrescriptionId] = useState("");
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><DataTable rows={rows} empty="No bills yet" columns={["Bill ID", "Receipt", "Hospital", "Total", "Date"]} onDelete={canDelete ? (row) => remove(`/api/bills/${row.id}`, "Bill deleted") : undefined} /><Card><h3 className="mb-4 font-semibold">Generate bill</h3>{!prescriptions.length && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Create a prescription first, then generate a bill.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/bills/from-prescription", { prescriptionId: prescriptionId || prescriptions[0]?.id }, "Bill generated and inventory reduced"); }}><SelectField label="Prescription" value={prescriptionId} setValue={setPrescriptionId} options={prescriptions.map((p) => ({ value: p.id, label: `${p.diagnosis} · Prescription ID ${p.id.slice(0, 8)}` }))} required placeholder="Choose prescription" /><Button className="w-full" disabled={!prescriptions.length}>Generate</Button></form></Card></div>;
}

function AiForm({ token, patients, prescriptions }: { token: string; patients: Patient[]; prescriptions: Prescription[] }) {
  const [symptoms, setSymptoms] = useState("");
  const [patientId, setPatientId] = useState("");
  const [prescriptionId, setPrescriptionId] = useState("");
  const [result, setResult] = useState<{ recommendedSpecialty: string; questions: string[]; guidance: string } | null>(null);
  const [error, setError] = useState("");
  const selectedPatient = patients.find((patient) => patient.id === patientId);
  const selectedPrescription = prescriptions.find((prescription) => prescription.id === prescriptionId);
  return <Card><h3 className="mb-4 font-semibold">AI analysis and triage</h3>{error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}<div className="grid gap-3 md:grid-cols-2"><SelectField label="Patient ID" value={patientId} setValue={setPatientId} options={patients.map((p) => ({ value: p.id, label: `${p.name} · Patient ID ${p.id.slice(0, 8)}` }))} placeholder="Choose patient for analysis" /><SelectField label="Prescription ID" value={prescriptionId} setValue={setPrescriptionId} options={prescriptions.map((p) => ({ value: p.id, label: `${p.diagnosis} · Prescription ID ${p.id.slice(0, 8)}` }))} placeholder="Choose prescription for analysis" /></div><textarea className="mt-3 min-h-32 w-full rounded-xl border border-slate-200 p-3" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Describe symptoms or patient complaint" /><Button className="mt-3" onClick={async () => { setError(""); try { const prescriptionText = selectedPrescription ? ` Diagnosis: ${selectedPrescription.diagnosis}. Medicines: ${selectedPrescription.medicines.map((m) => `${m.name} ${m.dosage} ${m.duration}`).join(", ")}.` : ""; const patientText = selectedPatient ? ` Patient: ${selectedPatient.name}, age ${selectedPatient.age || "unknown"}, gender ${selectedPatient.gender || "unknown"}.` : ""; setResult(await api("/api/ai/triage", token, { method: "POST", body: JSON.stringify({ symptoms: `${patientText} ${symptoms} ${prescriptionText}`.trim() || "General patient triage" }) })); } catch (err) { setError(err instanceof Error ? err.message : "AI request failed"); } }}>Generate AI analysis</Button>{result ? <div className="mt-5 rounded-2xl border p-4"><p className="font-semibold">AI triage: {result.recommendedSpecialty}</p><p className="mt-2 text-sm text-slate-600">Patient ID: {patientId || "Not selected"} · Prescription ID: {prescriptionId || "Not selected"}</p><ul className="mt-3 list-disc pl-5 text-slate-600">{result.questions.map((q) => <li key={q}>{q}</li>)}</ul><p className="mt-3 text-sm text-slate-500">{result.guidance}</p></div> : <div className="mt-5"><Empty>No AI analysis generated yet</Empty></div>}</Card>;
}

function ChatForm({ submit, chats, users, hospitals, firstHospital, remove, canDelete }: { submit: (path: string, payload: Record<string, unknown>, success: string) => Promise<void>; chats: ChatMessage[]; users: User[]; hospitals: Hospital[]; firstHospital: string; remove: (path: string, success: string) => Promise<void>; canDelete: boolean }) {
  const [form, setForm] = useState({ hospitalId: "", recipientId: "", message: "" });
  const hospitalId = form.hospitalId || firstHospital;
  const recipients = users.filter((user) => user.hospitalId === hospitalId);
  const patientRecipients = recipients.filter((user) => user.role === "patient");
  const userName = (id: string) => users.find((item) => item.id === id)?.name || id.slice(0, 8);
  useEffect(() => { if (!form.hospitalId && firstHospital) setForm((current) => ({ ...current, hospitalId: firstHospital })); }, [firstHospital]);
  return <div className="grid gap-5 lg:grid-cols-[1fr_360px]"><div className="space-y-3">{chats.length ? chats.map((chat) => <Card key={chat.id}><p>{chat.message}</p><p className="mt-2 font-mono text-xs text-slate-500">{userName(chat.senderId)} to {userName(chat.recipientId)}</p>{canDelete && <button className="mt-3 rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-700" onClick={() => remove(`/api/chat/messages/${chat.id}`, "Chat message deleted")}>Delete</button>}</Card>) : <Empty>No chats yet</Empty>}</div><Card><h3 className="mb-4 font-semibold">Chat with patient</h3>{!recipients.length && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Add a patient user to this hospital before sending patient chat messages.</div>}<form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit("/api/chat/messages", { hospitalId, recipientId: form.recipientId || patientRecipients[0]?.id || recipients[0]?.id, message: form.message }, "Message sent"); }}><SelectField label="Hospital" value={form.hospitalId} setValue={(v) => setForm({ ...form, hospitalId: v, recipientId: "" })} options={hospitals.map((h) => ({ value: h.id, label: `${h.name} · ${h.id.slice(0, 8)}` }))} required placeholder="Choose hospital" /><SelectField label="Patient / recipient" value={form.recipientId} setValue={(v) => setForm({ ...form, recipientId: v })} options={recipients.map((user) => ({ value: user.id, label: `${user.role === "patient" ? "Patient" : user.role} · ${user.name} · ID ${user.id.slice(0, 8)}` }))} required placeholder="Choose patient or staff" /><Field label="Message" value={form.message} setValue={(v) => setForm({ ...form, message: v })} required /><Button className="w-full" disabled={!recipients.length}>Send</Button></form></Card></div>;
}

function Settings({ hospitals, user }: { hospitals: Hospital[]; user: User }) {
  const hospital = hospitals.find((item) => item.id === user.hospitalId) || hospitals[0];
  return hospital ? <Card><h3 className="font-semibold">Current hospital</h3><p className="mt-2 text-slate-600">{hospital.name} · {hospital.email} · {hospital.currency}</p><p className="mt-4 text-sm text-slate-500">Use the Hospitals page to replace saved details with new values.</p></Card> : <Empty>No hospital available to update</Empty>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppWorkspace />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
