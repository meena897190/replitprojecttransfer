import { FormEvent, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAiTriage,
  useCreateAppointment,
  useCreateHospital,
  useCreateMedicine,
  useCreatePatient,
  useCreatePrescription,
  useCreateUser,
  useGenerateBillFromPrescription,
  useListAppointments,
  useListBills,
  useListChatMessages,
  useListHospitals,
  useListMedicines,
  useListPatients,
  useListPrescriptions,
  useListUsers,
  useSendChatMessage,
  useUpdateAppointment,
  useUpdateHospital,
  useUpdateMedicine,
} from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";

function useNotice() {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const showError = (err: unknown) => setError(err instanceof Error ? err.message.replace(/^HTTP \d+[^:]*: /, "") : "Request failed, try again");
  const clear = () => { setNotice(""); setError(""); };
  return { notice, error, setNotice, showError, clear };
}

function Shell({ title, description, children, aside }: { title: string; description: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return <div className="space-y-6"><div><h1 className="text-3xl font-semibold tracking-tight">{title}</h1><p className="mt-2 text-slate-600">{description}</p></div><div className="grid gap-6 xl:grid-cols-[1fr_360px]"><div>{children}</div>{aside}</div></div>;
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">{text}</div>;
}

function Message({ notice, error }: { notice: string; error: string }) {
  if (!notice && !error) return null;
  return <Alert className={error ? "border-red-200 bg-red-50 text-red-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}><AlertDescription>{error || notice}</AlertDescription></Alert>;
}

function Field({ label, value, onChange, type = "text", required = false, placeholder = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string }) {
  return <div className="space-y-2"><Label>{label}</Label><Input type={type} value={value} placeholder={placeholder} required={required} onChange={(e) => onChange(e.target.value)} /></div>;
}

function firstHospitalId(hospitals: Array<{ id: string }>, userHospital?: string | null) {
  return userHospital || hospitals[0]?.id || "";
}

export function HospitalsPage() {
  const qc = useQueryClient();
  const { notice, error, setNotice, showError, clear } = useNotice();
  const { data = [] } = useListHospitals();
  const [form, setForm] = useState({ name: "", address: "", phone: "", email: "", gst: "", logo: "", currency: "" });
  const create = useCreateHospital({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Hospital created"); setForm({ name: "", address: "", phone: "", email: "", gst: "", logo: "", currency: "" }); }, onError: showError } });
  const update = useUpdateHospital({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Hospital updated"); }, onError: showError } });
  const submit = (event: FormEvent) => { event.preventDefault(); clear(); create.mutate({ data: { ...form, currency: form.currency || "INR" } }); };
  return <Shell title="Hospitals" description="Create hospitals manually before assigning admins." aside={<Card><CardHeader><CardTitle>Add hospital</CardTitle><CardDescription>No default hospital is created.</CardDescription></CardHeader><CardContent><form className="space-y-4" onSubmit={submit}><Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required /><Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} required /><Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} required /><Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required /><Field label="GST" value={form.gst} onChange={(v) => setForm({ ...form, gst: v })} required /><Field label="Logo URL" value={form.logo} onChange={(v) => setForm({ ...form, logo: v })} /><Field label="Currency" value={form.currency} placeholder="INR" onChange={(v) => setForm({ ...form, currency: v })} /><Button className="w-full" disabled={create.isPending}>Create hospital</Button></form></CardContent></Card>}><div className="space-y-4"><Message notice={notice} error={error} />{data.length === 0 ? <Empty text="No hospitals yet" /> : data.map((h) => <Card key={h.id}><CardHeader><CardTitle>{h.name}</CardTitle><CardDescription>{h.address}</CardDescription></CardHeader><CardContent className="grid gap-3 md:grid-cols-3"><span>{h.phone}</span><span>{h.email}</span><span>{h.gst}</span><Button variant="outline" onClick={() => update.mutate({ id: h.id, data: { name: h.name, address: h.address, phone: h.phone, email: h.email, gst: h.gst, logo: h.logo || "", currency: h.currency || "INR" } })}>Refresh details</Button></CardContent></Card>)}</div></Shell>;
}

export function UsersPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { notice, error, setNotice, showError, clear } = useNotice();
  const { data: hospitals = [] } = useListHospitals();
  const { data: users = [] } = useListUsers();
  const [form, setForm] = useState({ hospitalId: "", name: "", email: "", password: "", role: "doctor", phone: "", specialty: "" });
  const create = useCreateUser({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("User created"); setForm({ hospitalId: "", name: "", email: "", password: "", role: "doctor", phone: "", specialty: "" }); }, onError: showError } });
  return <Shell title="Staff & Users" description="Assign admins, doctors, patients, and pharmacists after hospitals exist." aside={<Card><CardHeader><CardTitle>Add user</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: { ...form, hospitalId: form.hospitalId || firstHospitalId(hospitals, user?.hospitalId), role: form.role as any } }); }}><Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required /><Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required /><Field label="Password" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} required /><Field label="Role" value={form.role} onChange={(v) => setForm({ ...form, role: v })} required placeholder="admin, doctor, patient, pharmacist" /><Field label="Hospital ID" value={form.hospitalId} onChange={(v) => setForm({ ...form, hospitalId: v })} placeholder={firstHospitalId(hospitals, user?.hospitalId)} /><Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} /><Field label="Specialty" value={form.specialty} onChange={(v) => setForm({ ...form, specialty: v })} /><Button className="w-full">Create user</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{users.length === 0 ? <Empty text="No users yet" /> : <Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Hospital</TableHead></TableRow></TableHeader><TableBody>{users.map((u) => <TableRow key={u.id}><TableCell>{u.name}</TableCell><TableCell>{u.email}</TableCell><TableCell><Badge variant="secondary">{u.role.replace("_", " ")}</Badge></TableCell><TableCell className="font-mono text-xs">{u.hospitalId || "All"}</TableCell></TableRow>)}</TableBody></Table>}</Shell>;
}

export function PatientsPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data = [] } = useListPatients(); const [form, setForm] = useState({ name: "", email: "", phone: "", age: "", gender: "", address: "" }); const create = useCreatePatient({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Patient created"); setForm({ name: "", email: "", phone: "", age: "", gender: "", address: "" }); }, onError: showError } });
  return <Shell title="Patients" description="Create patients only from real user input." aside={<Card><CardHeader><CardTitle>Add patient</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: { ...form, age: form.age ? Number(form.age) : undefined as any } }); }}><Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required /><Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required /><Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} required /><Field label="Age" type="number" value={form.age} onChange={(v) => setForm({ ...form, age: v })} /><Field label="Gender" value={form.gender} onChange={(v) => setForm({ ...form, gender: v })} /><Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} /><Button className="w-full">Create patient</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{data.length === 0 ? <Empty text="No patients yet" /> : <Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead></TableRow></TableHeader><TableBody>{data.map((p) => <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell>{p.email}</TableCell><TableCell>{p.phone}</TableCell></TableRow>)}</TableBody></Table>}</Shell>;
}

export function AppointmentsPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data: appointments = [] } = useListAppointments(); const { data: patients = [] } = useListPatients(); const { data: users = [] } = useListUsers(); const doctors = users.filter((u) => u.role === "doctor"); const [form, setForm] = useState({ patientId: "", doctorId: "", scheduledAt: "", reason: "" }); const create = useCreateAppointment({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Appointment created"); }, onError: showError } }); const update = useUpdateAppointment({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Appointment updated"); }, onError: showError } });
  return <Shell title="Appointments" description="Appointments are created manually and reflected in real time." aside={<Card><CardHeader><CardTitle>Create appointment</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: form }); }}><Field label="Patient ID" value={form.patientId} placeholder={patients[0]?.id || ""} onChange={(v) => setForm({ ...form, patientId: v })} required /><Field label="Doctor ID" value={form.doctorId} placeholder={doctors[0]?.id || ""} onChange={(v) => setForm({ ...form, doctorId: v })} required /><Field label="Date and time" type="datetime-local" value={form.scheduledAt} onChange={(v) => setForm({ ...form, scheduledAt: v })} required /><Field label="Reason" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} /><Button className="w-full">Create appointment</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{appointments.length === 0 ? <Empty text="No appointments yet" /> : <Table><TableHeader><TableRow><TableHead>Patient</TableHead><TableHead>Doctor</TableHead><TableHead>Status</TableHead><TableHead>Time</TableHead><TableHead /></TableRow></TableHeader><TableBody>{appointments.map((a) => <TableRow key={a.id}><TableCell className="font-mono text-xs">{a.patientId}</TableCell><TableCell className="font-mono text-xs">{a.doctorId}</TableCell><TableCell>{a.status}</TableCell><TableCell>{new Date(a.scheduledAt).toLocaleString()}</TableCell><TableCell><Button size="sm" variant="outline" onClick={() => update.mutate({ id: a.id, data: { status: "completed" } })}>Mark completed</Button></TableCell></TableRow>)}</TableBody></Table>}</Shell>;
}

export function PharmacyPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const [search, setSearch] = useState(""); const { data = [] } = useListMedicines({ search }); const [form, setForm] = useState({ medicineName: "", category: "", batchNumber: "", expiryDate: "", quantityAvailable: "", unitPrice: "", gstPercentage: "", supplierDetails: "" }); const create = useCreateMedicine({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Medicine saved"); }, onError: showError } }); const update = useUpdateMedicine({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Medicine updated"); }, onError: showError } }); const payload = { ...form, quantityAvailable: Number(form.quantityAvailable), unitPrice: Number(form.unitPrice), gstPercentage: Number(form.gstPercentage) };
  return <Shell title="Pharmacy inventory" description="Prevent expired and out-of-stock medicine sales." aside={<Card><CardHeader><CardTitle>Add medicine</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: payload }); }}><Field label="Medicine name" value={form.medicineName} onChange={(v) => setForm({ ...form, medicineName: v })} required /><Field label="Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })} required /><Field label="Batch number" value={form.batchNumber} onChange={(v) => setForm({ ...form, batchNumber: v })} required /><Field label="Expiry date" type="date" value={form.expiryDate} onChange={(v) => setForm({ ...form, expiryDate: v })} required /><Field label="Quantity" type="number" value={form.quantityAvailable} onChange={(v) => setForm({ ...form, quantityAvailable: v })} required /><Field label="Unit price" type="number" value={form.unitPrice} onChange={(v) => setForm({ ...form, unitPrice: v })} required /><Field label="GST percentage" type="number" value={form.gstPercentage} onChange={(v) => setForm({ ...form, gstPercentage: v })} required /><Field label="Supplier details" value={form.supplierDetails} onChange={(v) => setForm({ ...form, supplierDetails: v })} required /><Button className="w-full">Add medicine</Button></form></CardContent></Card>}><div className="space-y-4"><Message notice={notice} error={error} /><Input placeholder="Search medicines by name" value={search} onChange={(e) => setSearch(e.target.value)} />{data.length === 0 ? <Empty text="No medicines yet" /> : <Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Stock</TableHead><TableHead>Expiry</TableHead><TableHead>Price</TableHead><TableHead /></TableRow></TableHeader><TableBody>{data.map((m) => <TableRow key={m.id} className={new Date(m.expiryDate) < new Date() ? "bg-red-50" : m.quantityAvailable <= 10 ? "bg-amber-50" : ""}><TableCell>{m.medicineName}</TableCell><TableCell>{m.category}</TableCell><TableCell>{m.quantityAvailable}</TableCell><TableCell>{new Date(m.expiryDate).toLocaleDateString()}</TableCell><TableCell>₹{m.unitPrice}</TableCell><TableCell><Button size="sm" variant="outline" onClick={() => update.mutate({ id: m.id, data: { medicineName: m.medicineName, category: m.category, batchNumber: m.batchNumber, expiryDate: m.expiryDate, quantityAvailable: m.quantityAvailable, unitPrice: m.unitPrice, gstPercentage: m.gstPercentage, supplierDetails: m.supplierDetails } })}>Save current</Button></TableCell></TableRow>)}</TableBody></Table>}</div></Shell>;
}

export function PrescriptionsPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data = [] } = useListPrescriptions(); const { data: patients = [] } = useListPatients(); const { data: users = [] } = useListUsers(); const doctors = users.filter((u) => u.role === "doctor"); const [form, setForm] = useState({ patientId: "", doctorId: "", diagnosis: "", medicines: "" }); const create = useCreatePrescription({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Prescription created"); }, onError: showError } }); const medicines = useMemo(() => form.medicines.split("\n").filter(Boolean).map((line) => { const [name, quantity = "1", dosage = "", duration = "", notes = ""] = line.split("|").map((x) => x.trim()); return { name, quantity: Number(quantity), dosage, duration, notes }; }), [form.medicines]);
  return <Shell title="Prescriptions" description="Doctors add diagnosis and medicines before billing." aside={<Card><CardHeader><CardTitle>Create prescription</CardTitle><CardDescription>Enter one medicine per line: name | quantity | dosage | duration | notes</CardDescription></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: { patientId: form.patientId, doctorId: form.doctorId, diagnosis: form.diagnosis, medicines } }); }}><Field label="Patient ID" value={form.patientId} placeholder={patients[0]?.id || ""} onChange={(v) => setForm({ ...form, patientId: v })} required /><Field label="Doctor ID" value={form.doctorId} placeholder={doctors[0]?.id || ""} onChange={(v) => setForm({ ...form, doctorId: v })} required /><Field label="Diagnosis" value={form.diagnosis} onChange={(v) => setForm({ ...form, diagnosis: v })} required /><Textarea value={form.medicines} onChange={(e) => setForm({ ...form, medicines: e.target.value })} required /><Button className="w-full">Create prescription</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{data.length === 0 ? <Empty text="No prescriptions yet" /> : data.map((p) => <Card key={p.id}><CardHeader><CardTitle>{p.diagnosis}</CardTitle><CardDescription>{p.medicines.length} medicine lines</CardDescription></CardHeader><CardContent><p className="font-mono text-xs">{p.id}</p></CardContent></Card>)}</Shell>;
}

export function BillingPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data: prescriptions = [] } = useListPrescriptions(); const { data: bills = [] } = useListBills(); const [prescriptionId, setPrescriptionId] = useState(""); const create = useGenerateBillFromPrescription({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Bill generated and inventory reduced"); }, onError: showError } });
  return <Shell title="Billing" description="Bills are generated from prescriptions and real inventory only." aside={<Card><CardHeader><CardTitle>Generate bill</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); create.mutate({ data: { prescriptionId } }); }}><Field label="Prescription ID" value={prescriptionId} placeholder={prescriptions[0]?.id || ""} onChange={setPrescriptionId} required /><Button className="w-full">Generate bill</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{bills.length === 0 ? <Empty text="No bills yet" /> : <Table><TableHeader><TableRow><TableHead>Receipt</TableHead><TableHead>Hospital</TableHead><TableHead>Total</TableHead><TableHead>Date</TableHead></TableRow></TableHeader><TableBody>{bills.map((b) => <TableRow key={b.id}><TableCell>{b.receiptNumber}</TableCell><TableCell>{b.hospitalName}</TableCell><TableCell>₹{b.totalAmount}</TableCell><TableCell>{new Date(b.createdAt).toLocaleString()}</TableCell></TableRow>)}</TableBody></Table>}</Shell>;
}

export function AiPage() {
  const { notice, error, setNotice, showError, clear } = useNotice(); const [symptoms, setSymptoms] = useState(""); const [result, setResult] = useState<any>(null); const triage = useAiTriage({ mutation: { onSuccess: (data) => { setResult(data); setNotice("Triage questions generated"); }, onError: showError } });
  return <Shell title="AI triage" description="AI runs only after a user submits symptoms."><Message notice={notice} error={error} /><Card><CardContent className="space-y-4 pt-6"><Textarea value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Describe symptoms" /><Button onClick={() => { clear(); triage.mutate({ data: { symptoms } }); }}>Generate triage</Button>{result ? <div className="rounded-2xl border p-4"><h3 className="font-semibold">Recommended specialty: {result.recommendedSpecialty}</h3><ul className="mt-3 list-disc pl-5 text-slate-600">{result.questions.map((q: string) => <li key={q}>{q}</li>)}</ul><p className="mt-3 text-sm text-slate-500">{result.guidance}</p></div> : <Empty text="No AI triage generated yet" />}</CardContent></Card></Shell>;
}

export function ChatPage() {
  const qc = useQueryClient(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data: users = [] } = useListUsers(); const { data: messages = [] } = useListChatMessages(); const [form, setForm] = useState({ recipientId: "", message: "" }); const send = useSendChatMessage({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Message sent"); setForm({ recipientId: "", message: "" }); }, onError: showError } });
  return <Shell title="Chat" description="Messages start only after real users exist." aside={<Card><CardHeader><CardTitle>Send message</CardTitle></CardHeader><CardContent><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); clear(); send.mutate({ data: form }); }}><Field label="Recipient ID" value={form.recipientId} placeholder={users[0]?.id || ""} onChange={(v) => setForm({ ...form, recipientId: v })} required /><Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /><Button className="w-full">Send</Button></form></CardContent></Card>}><Message notice={notice} error={error} />{messages.length === 0 ? <Empty text="No chats yet" /> : messages.map((m) => <Card key={m.id}><CardContent className="pt-6"><p>{m.message}</p><p className="mt-2 font-mono text-xs text-slate-500">{m.senderId} to {m.recipientId}</p></CardContent></Card>)}</Shell>;
}

export function SettingsPage() {
  const qc = useQueryClient(); const { user } = useAuth(); const { notice, error, setNotice, showError, clear } = useNotice(); const { data: hospitals = [] } = useListHospitals(); const current = hospitals.find((h) => h.id === user?.hospitalId) || hospitals[0]; const update = useUpdateHospital({ mutation: { onSuccess: () => { qc.invalidateQueries(); setNotice("Hospital details updated"); }, onError: showError } });
  if (!current) return <Shell title="Settings" description="Hospital details can be updated after creation."><Empty text="No hospital available to update" /></Shell>;
  return <Shell title="Settings" description="Replace old hospital values with new values anytime."><Message notice={notice} error={error} /><Card><CardContent className="pt-6"><Button onClick={() => { clear(); update.mutate({ id: current.id, data: { name: current.name, address: current.address, phone: current.phone, email: current.email, gst: current.gst, logo: current.logo || "", currency: current.currency } }); }}>Save current hospital details</Button><div className="mt-4 text-sm text-slate-600">{current.name} · {current.email} · {current.currency}</div></CardContent></Card></Shell>;
}
