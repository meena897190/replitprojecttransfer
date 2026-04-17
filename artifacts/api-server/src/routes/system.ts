import { Router, type Request, type Response, type NextFunction } from "express";
import bcrypt from "bcryptjs";
import { and, count, desc, eq, ilike, lte, ne, or, sql } from "drizzle-orm";
import { createHmac, randomBytes } from "node:crypto";
import { db, hospitals, users, patients, appointments, medicines, prescriptions, bills, chatMessages } from "@workspace/db";
import {
  AiTriageBody,
  CreateAppointmentBody,
  CreateHospitalBody,
  CreateMedicineBody,
  CreatePatientBody,
  CreatePrescriptionBody,
  CreateUserBody,
  GenerateBillFromPrescriptionBody,
  LoginBody,
  RefreshTokenBody,
  SendChatMessageBody,
  SignupBody,
  UpdateAppointmentBody,
  UpdateHospitalBody,
  UpdateMedicineBody,
  UpdateUserBody,
} from "@workspace/api-zod";

const router = Router();
const accessTtlSeconds = 60 * 15;
const refreshTtlSeconds = 60 * 60 * 24 * 7;
const secret = process.env.SESSION_SECRET ?? "development-session-secret";

type Role = "super_admin" | "admin" | "doctor" | "patient" | "pharmacist";
type AuthedRequest = Request & { user?: { id: string; hospitalId: string | null; role: Role; email: string } };

type ApiError = Error & { status?: number };

function fail(message: string, status = 400): ApiError {
  const err = new Error(message) as ApiError;
  err.status = status;
  return err;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function ok(res: Response, data: unknown) {
  res.json(data);
}

function base64url(input: string | Buffer) {
  return Buffer.from(input).toString("base64url");
}

function signToken(payload: Record<string, unknown>, ttlSeconds: number) {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyToken(token: string) {
  const [header, body, sig] = token.split(".");
  if (!header || !body || !sig) throw fail("Invalid token", 401);
  const expected = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  if (expected !== sig) throw fail("Invalid token", 401);
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw fail("Session expired, login again", 401);
  return payload as { id: string; hospitalId: string | null; role: Role; email: string };
}

function tokenHash(token: string) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

function userPublic(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    hospitalId: user.hospitalId,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    specialty: user.specialty,
    createdAt: user.createdAt.toISOString(),
  };
}

function hospitalPublic(row: typeof hospitals.$inferSelect) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function patientPublic(row: typeof patients.$inferSelect) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function appointmentPublic(row: typeof appointments.$inferSelect) {
  return { ...row, scheduledAt: row.scheduledAt.toISOString(), createdAt: row.createdAt.toISOString() };
}

function medicinePublic(row: typeof medicines.$inferSelect) {
  return {
    ...row,
    expiryDate: row.expiryDate.toISOString(),
    unitPrice: Number(row.unitPrice),
    gstPercentage: Number(row.gstPercentage),
    createdAt: row.createdAt.toISOString(),
  };
}

function prescriptionPublic(row: typeof prescriptions.$inferSelect) {
  return { ...row, medicines: row.medicines as unknown[], createdAt: row.createdAt.toISOString() };
}

function billPublic(row: typeof bills.$inferSelect) {
  return { ...row, totalAmount: Number(row.totalAmount), items: row.items as unknown[], createdAt: row.createdAt.toISOString() };
}

function chatPublic(row: typeof chatMessages.$inferSelect) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

function createAuthResponse(user: typeof users.$inferSelect) {
  const token = signToken({ id: user.id, email: user.email, role: user.role, hospitalId: user.hospitalId }, accessTtlSeconds);
  const refreshToken = signToken({ id: user.id, kind: "refresh", nonce: randomBytes(12).toString("hex") }, refreshTtlSeconds);
  return { token, refreshToken, user: userPublic(user) };
}

async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const raw = req.headers.authorization;
    if (!raw?.startsWith("Bearer ")) throw fail("Session expired, login again", 401);
    req.user = verifyToken(raw.slice("Bearer ".length));
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return next(fail("You do not have permission for this action", 403));
    next();
  };
}

function tenantWhere(req: AuthedRequest, column: any) {
  if (!req.user) throw fail("Session expired, login again", 401);
  if (req.user.role === "super_admin") return undefined;
  if (!req.user.hospitalId) throw fail("Your account is not assigned to a hospital", 403);
  return eq(column, req.user.hospitalId);
}

function tenantHospitalId(req: AuthedRequest, requested?: string | null) {
  if (!req.user) throw fail("Session expired, login again", 401);
  if (req.user.role === "super_admin") {
    if (!requested) throw fail("Hospital is required", 400);
    if (!isUuid(requested)) throw fail("Please select a valid hospital from the list", 400);
    return requested;
  }
  if (!req.user.hospitalId) throw fail("Your account is not assigned to a hospital", 403);
  if (requested && requested !== req.user.hospitalId) throw fail("Cannot access another hospital", 403);
  return req.user.hospitalId;
}

async function ensureHospitalVisible(req: AuthedRequest, hospitalId: string) {
  if (!isUuid(hospitalId)) throw fail("Please select a valid hospital from the list", 400);
  if (req.user?.role !== "super_admin" && req.user?.hospitalId !== hospitalId) throw fail("Cannot access another hospital", 403);
  const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, hospitalId)).limit(1);
  if (!hospital) throw fail("Hospital not found", 404);
  return hospital;
}

router.post("/auth/signup", async (req, res, next) => {
  try {
    const body = SignupBody.parse(req.body);
    if (body.role !== "super_admin") throw fail("Only Super Admin can sign up directly", 400);
    if (body.password.length < 8) throw fail("Password must be at least 8 characters", 400);
    const [existing] = await db.select().from(users).where(eq(users.email, body.email.toLowerCase())).limit(1);
    if (existing) throw fail("Email is already registered", 409);
    const passwordHash = await bcrypt.hash(body.password, 12);
    const [created] = await db.insert(users).values({ name: body.name, email: body.email.toLowerCase(), passwordHash, role: "super_admin" }).returning();
    const response = createAuthResponse(created);
    await db.update(users).set({ refreshTokenHash: tokenHash(response.refreshToken) }).where(eq(users.id, created.id));
    ok(res, response);
  } catch (err) {
    next(err);
  }
});

router.post("/auth/login", async (req, res, next) => {
  try {
    const body = LoginBody.parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.email, body.email.toLowerCase())).limit(1);
    if (!user) throw fail("Invalid email or password", 401);
    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) throw fail("Invalid email or password", 401);
    const response = createAuthResponse(user);
    await db.update(users).set({ refreshTokenHash: tokenHash(response.refreshToken) }).where(eq(users.id, user.id));
    ok(res, response);
  } catch (err) {
    next(err);
  }
});

router.post("/auth/refresh", async (req, res, next) => {
  try {
    const body = RefreshTokenBody.parse(req.body);
    const payload = verifyToken(body.refreshToken);
    const [user] = await db.select().from(users).where(eq(users.id, payload.id)).limit(1);
    if (!user || user.refreshTokenHash !== tokenHash(body.refreshToken)) throw fail("Session expired, login again", 401);
    const response = createAuthResponse(user);
    await db.update(users).set({ refreshTokenHash: tokenHash(response.refreshToken) }).where(eq(users.id, user.id));
    ok(res, response);
  } catch (err) {
    next(err);
  }
});

router.get("/auth/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
    if (!user) throw fail("User not found", 404);
    ok(res, userPublic(user));
  } catch (err) {
    next(err);
  }
});

router.get("/hospitals", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, hospitals.id);
    const rows = where ? await db.select().from(hospitals).where(where).orderBy(desc(hospitals.createdAt)) : await db.select().from(hospitals).orderBy(desc(hospitals.createdAt));
    ok(res, rows.map(hospitalPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/hospitals", requireAuth, requireRole("super_admin"), async (req, res, next) => {
  try {
    const body = CreateHospitalBody.parse(req.body);
    const [created] = await db.insert(hospitals).values(body).returning();
    ok(res, hospitalPublic(created));
  } catch (err) {
    next(err);
  }
});

router.patch("/hospitals/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = UpdateHospitalBody.parse(req.body);
    await ensureHospitalVisible(req, req.params.id);
    const [updated] = await db.update(hospitals).set(body).where(eq(hospitals.id, req.params.id)).returning();
    ok(res, hospitalPublic(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/users", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = req.user!.role === "super_admin" ? undefined : eq(users.hospitalId, req.user!.hospitalId!);
    const rows = where ? await db.select().from(users).where(where).orderBy(desc(users.createdAt)) : await db.select().from(users).orderBy(desc(users.createdAt));
    ok(res, rows.map(userPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/users", requireAuth, requireRole("super_admin", "admin"), async (req: AuthedRequest, res, next) => {
  try {
    const body = CreateUserBody.parse(req.body);
    if (body.password.length < 8) throw fail("Password must be at least 8 characters", 400);
    if (body.role === "super_admin") throw fail("Super Admin accounts must sign up manually", 400);
    if (req.user!.role === "admin" && (body.role === "admin" || body.hospitalId !== req.user!.hospitalId)) throw fail("Admin can only add users to their own hospital", 403);
    await ensureHospitalVisible(req, body.hospitalId);
    const [existing] = await db.select().from(users).where(eq(users.email, body.email.toLowerCase())).limit(1);
    if (existing) throw fail("Email is already registered", 409);
    const passwordHash = await bcrypt.hash(body.password, 12);
    const [created] = await db.insert(users).values({ ...body, email: body.email.toLowerCase(), passwordHash }).returning();
    ok(res, userPublic(created));
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = UpdateUserBody.parse(req.body);
    const [target] = await db.select().from(users).where(eq(users.id, req.params.id)).limit(1);
    if (!target) throw fail("User not found", 404);
    if (req.user!.role !== "super_admin" && target.hospitalId !== req.user!.hospitalId) throw fail("Cannot update another hospital's user", 403);
    if (req.user!.role === "admin" && body.hospitalId && body.hospitalId !== req.user!.hospitalId) throw fail("Cannot move user to another hospital", 403);
    const allowed = { name: body.name, phone: body.phone, specialty: body.specialty, role: body.role, hospitalId: body.hospitalId };
    const [updated] = await db.update(users).set(allowed).where(eq(users.id, req.params.id)).returning();
    ok(res, userPublic(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/patients", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, patients.hospitalId);
    const rows = where ? await db.select().from(patients).where(where).orderBy(desc(patients.createdAt)) : await db.select().from(patients).orderBy(desc(patients.createdAt));
    ok(res, rows.map(patientPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/patients", requireAuth, requireRole("super_admin", "admin"), async (req: AuthedRequest, res, next) => {
  try {
    const body = CreatePatientBody.parse(req.body);
    const hospitalId = tenantHospitalId(req, (req.body as { hospitalId?: string }).hospitalId);
    await ensureHospitalVisible(req, hospitalId);
    const [created] = await db.insert(patients).values({ ...body, hospitalId }).returning();
    ok(res, patientPublic(created));
  } catch (err) {
    next(err);
  }
});

router.get("/appointments", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, appointments.hospitalId);
    const rows = where ? await db.select().from(appointments).where(where).orderBy(desc(appointments.createdAt)) : await db.select().from(appointments).orderBy(desc(appointments.createdAt));
    ok(res, rows.map(appointmentPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/appointments", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = CreateAppointmentBody.parse(req.body);
    const hospitalId = tenantHospitalId(req, (req.body as { hospitalId?: string }).hospitalId);
    await ensureHospitalVisible(req, hospitalId);
    const [patient] = await db.select().from(patients).where(and(eq(patients.id, body.patientId), eq(patients.hospitalId, hospitalId))).limit(1);
    const [doctor] = await db.select().from(users).where(and(eq(users.id, body.doctorId), eq(users.hospitalId, hospitalId), eq(users.role, "doctor"))).limit(1);
    if (!patient) throw fail("Patient not found in this hospital", 404);
    if (!doctor) throw fail("Doctor not found in this hospital", 404);
    const [created] = await db.insert(appointments).values({ ...body, hospitalId, scheduledAt: new Date(body.scheduledAt) }).returning();
    req.app.get("io")?.to(hospitalId).emit("appointment:created", appointmentPublic(created));
    ok(res, appointmentPublic(created));
  } catch (err) {
    next(err);
  }
});

router.patch("/appointments/:id", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = UpdateAppointmentBody.parse(req.body);
    const [existing] = await db.select().from(appointments).where(eq(appointments.id, req.params.id)).limit(1);
    if (!existing) throw fail("Appointment not found", 404);
    await ensureHospitalVisible(req, existing.hospitalId);
    const patch: Record<string, unknown> = { ...body };
    if (body.scheduledAt) patch.scheduledAt = new Date(body.scheduledAt);
    const [updated] = await db.update(appointments).set(patch).where(eq(appointments.id, req.params.id)).returning();
    req.app.get("io")?.to(updated.hospitalId).emit("appointment:updated", appointmentPublic(updated));
    ok(res, appointmentPublic(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/inventory", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const filters = [] as unknown[];
    const tenant = tenantWhere(req, medicines.hospitalId);
    if (tenant) filters.push(tenant);
    if (typeof req.query.search === "string" && req.query.search) filters.push(ilike(medicines.medicineName, `%${req.query.search}%`));
    if (typeof req.query.category === "string" && req.query.category) filters.push(eq(medicines.category, req.query.category));
    const where = filters.length ? and(...(filters as any[])) : undefined;
    const rows = where ? await db.select().from(medicines).where(where).orderBy(desc(medicines.createdAt)) : await db.select().from(medicines).orderBy(desc(medicines.createdAt));
    ok(res, rows.map(medicinePublic));
  } catch (err) {
    next(err);
  }
});

router.post("/inventory", requireAuth, requireRole("super_admin", "admin", "pharmacist"), async (req: AuthedRequest, res, next) => {
  try {
    const body = CreateMedicineBody.parse(req.body);
    const hospitalId = tenantHospitalId(req, (req.body as { hospitalId?: string }).hospitalId);
    await ensureHospitalVisible(req, hospitalId);
    if (body.quantityAvailable < 0) throw fail("Quantity cannot be negative", 400);
    if (body.unitPrice < 0) throw fail("Unit price cannot be negative", 400);
    const [created] = await db.insert(medicines).values({ ...body, hospitalId, expiryDate: new Date(body.expiryDate), unitPrice: String(body.unitPrice), gstPercentage: String(body.gstPercentage) }).returning();
    req.app.get("io")?.to(hospitalId).emit("inventory:updated", medicinePublic(created));
    ok(res, medicinePublic(created));
  } catch (err) {
    next(err);
  }
});

router.patch("/inventory/:id", requireAuth, requireRole("super_admin", "admin", "pharmacist"), async (req: AuthedRequest, res, next) => {
  try {
    const body = UpdateMedicineBody.parse(req.body);
    const [existing] = await db.select().from(medicines).where(eq(medicines.id, req.params.id)).limit(1);
    if (!existing) throw fail("Medicine not found", 404);
    await ensureHospitalVisible(req, existing.hospitalId);
    const [updated] = await db.update(medicines).set({ ...body, expiryDate: new Date(body.expiryDate), unitPrice: String(body.unitPrice), gstPercentage: String(body.gstPercentage) }).where(eq(medicines.id, req.params.id)).returning();
    req.app.get("io")?.to(updated.hospitalId).emit("inventory:updated", medicinePublic(updated));
    ok(res, medicinePublic(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/prescriptions", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, prescriptions.hospitalId);
    const rows = where ? await db.select().from(prescriptions).where(where).orderBy(desc(prescriptions.createdAt)) : await db.select().from(prescriptions).orderBy(desc(prescriptions.createdAt));
    ok(res, rows.map(prescriptionPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/prescriptions", requireAuth, requireRole("super_admin", "admin", "doctor"), async (req: AuthedRequest, res, next) => {
  try {
    const body = CreatePrescriptionBody.parse(req.body);
    const hospitalId = tenantHospitalId(req, (req.body as { hospitalId?: string }).hospitalId);
    await ensureHospitalVisible(req, hospitalId);
    const [patient] = await db.select().from(patients).where(and(eq(patients.id, body.patientId), eq(patients.hospitalId, hospitalId))).limit(1);
    const [doctor] = await db.select().from(users).where(and(eq(users.id, body.doctorId), eq(users.hospitalId, hospitalId), eq(users.role, "doctor"))).limit(1);
    if (!patient) throw fail("Patient not found in this hospital", 404);
    if (!doctor) throw fail("Doctor not found in this hospital", 404);
    const [created] = await db.insert(prescriptions).values({ ...body, hospitalId, medicines: body.medicines }).returning();
    ok(res, prescriptionPublic(created));
  } catch (err) {
    next(err);
  }
});

router.get("/bills", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, bills.hospitalId);
    const rows = where ? await db.select().from(bills).where(where).orderBy(desc(bills.createdAt)) : await db.select().from(bills).orderBy(desc(bills.createdAt));
    ok(res, rows.map(billPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/bills/from-prescription", requireAuth, requireRole("super_admin", "admin", "pharmacist"), async (req: AuthedRequest, res, next) => {
  try {
    const body = GenerateBillFromPrescriptionBody.parse(req.body);
    const [prescription] = await db.select().from(prescriptions).where(eq(prescriptions.id, body.prescriptionId)).limit(1);
    if (!prescription) throw fail("Prescription not found", 404);
    await ensureHospitalVisible(req, prescription.hospitalId);
    const [hospital] = await db.select().from(hospitals).where(eq(hospitals.id, prescription.hospitalId)).limit(1);
    if (!hospital) throw fail("Hospital not found", 404);
    const prescribed = prescription.medicines as Array<{ name: string; quantity: number }>;
    const items = [] as Array<{ medicineName: string; quantity: number; price: number; gstPercentage: number; lineTotal: number }>;
    for (const item of prescribed) {
      const [medicine] = await db.select().from(medicines).where(and(eq(medicines.hospitalId, prescription.hospitalId), ilike(medicines.medicineName, item.name))).limit(1);
      if (!medicine) throw fail(`Medicine not in inventory: ${item.name}`, 400);
      if (medicine.expiryDate <= new Date()) throw fail(`Cannot sell expired medicine: ${medicine.medicineName}`, 400);
      if (medicine.quantityAvailable < item.quantity) throw fail(`Insufficient stock for ${medicine.medicineName}`, 400);
      const price = Number(medicine.unitPrice);
      const gstPercentage = Number(medicine.gstPercentage);
      const lineTotal = Number((item.quantity * price * (1 + gstPercentage / 100)).toFixed(2));
      items.push({ medicineName: medicine.medicineName, quantity: item.quantity, price, gstPercentage, lineTotal });
    }
    for (const item of items) {
      const [medicine] = await db.select().from(medicines).where(and(eq(medicines.hospitalId, prescription.hospitalId), ilike(medicines.medicineName, item.medicineName))).limit(1);
      await db.update(medicines).set({ quantityAvailable: medicine.quantityAvailable - item.quantity }).where(eq(medicines.id, medicine.id));
    }
    const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const receiptNumber = `QHDS-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const [created] = await db.insert(bills).values({
      hospitalId: prescription.hospitalId,
      receiptNumber,
      patientId: prescription.patientId,
      doctorId: prescription.doctorId,
      prescriptionId: prescription.id,
      hospitalName: hospital.name,
      items,
      totalAmount: String(totalAmount.toFixed(2)),
    }).returning();
    req.app.get("io")?.to(prescription.hospitalId).emit("inventory:updated");
    req.app.get("io")?.to(prescription.hospitalId).emit("bill:created", billPublic(created));
    ok(res, billPublic(created));
  } catch (err) {
    next(err);
  }
});

router.get("/analytics/summary", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const hospitalWhere = req.user!.role === "super_admin" ? undefined : eq(hospitals.id, req.user!.hospitalId!);
    const tenant = req.user!.role === "super_admin" ? undefined : req.user!.hospitalId!;
    const soon = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
    const [[h], [u], [p], [a], [m], [low], [exp], [sales]] = await Promise.all([
      hospitalWhere ? db.select({ value: count() }).from(hospitals).where(hospitalWhere) : db.select({ value: count() }).from(hospitals),
      tenant ? db.select({ value: count() }).from(users).where(eq(users.hospitalId, tenant)) : db.select({ value: count() }).from(users),
      tenant ? db.select({ value: count() }).from(patients).where(eq(patients.hospitalId, tenant)) : db.select({ value: count() }).from(patients),
      tenant ? db.select({ value: count() }).from(appointments).where(eq(appointments.hospitalId, tenant)) : db.select({ value: count() }).from(appointments),
      tenant ? db.select({ value: count() }).from(medicines).where(eq(medicines.hospitalId, tenant)) : db.select({ value: count() }).from(medicines),
      tenant ? db.select({ value: count() }).from(medicines).where(and(eq(medicines.hospitalId, tenant), lte(medicines.quantityAvailable, 10))) : db.select({ value: count() }).from(medicines).where(lte(medicines.quantityAvailable, 10)),
      tenant ? db.select({ value: count() }).from(medicines).where(and(eq(medicines.hospitalId, tenant), lte(medicines.expiryDate, soon))) : db.select({ value: count() }).from(medicines).where(lte(medicines.expiryDate, soon)),
      tenant ? db.select({ value: sql<string>`coalesce(sum(${bills.totalAmount}), 0)` }).from(bills).where(eq(bills.hospitalId, tenant)) : db.select({ value: sql<string>`coalesce(sum(${bills.totalAmount}), 0)` }).from(bills),
    ]);
    const recentRows = tenant ? await db.select().from(bills).where(eq(bills.hospitalId, tenant)).orderBy(desc(bills.createdAt)).limit(5) : await db.select().from(bills).orderBy(desc(bills.createdAt)).limit(5);
    const payload = {
      hasData: [h.value, u.value, p.value, a.value, m.value].some((v) => Number(v) > 0),
      hospitals: Number(h.value),
      users: Number(u.value),
      patients: Number(p.value),
      appointments: Number(a.value),
      medicines: Number(m.value),
      lowStock: Number(low.value),
      expiringSoon: Number(exp.value),
      salesTotal: Number(sales.value),
      recentActivity: recentRows.map((row) => `Bill ${row.receiptNumber} generated for ${row.hospitalName}`),
    };
    ok(res, payload);
  } catch (err) {
    next(err);
  }
});

router.post("/ai/triage", requireAuth, async (req, res, next) => {
  try {
    const body = AiTriageBody.parse(req.body);
    const symptoms = body.symptoms.toLowerCase();
    const specialty = symptoms.includes("chest") ? "Cardiology" : symptoms.includes("skin") ? "Dermatology" : symptoms.includes("child") ? "Pediatrics" : symptoms.includes("bone") || symptoms.includes("joint") ? "Orthopedics" : "General Medicine";
    ok(res, {
      questions: [
        "How long have these symptoms been present?",
        "Is the symptom getting worse, improving, or staying the same?",
        "Do you have fever, severe pain, breathing trouble, or dizziness?",
      ],
      recommendedSpecialty: specialty,
      guidance: body.language ? `Please answer these triage questions in ${body.language}. This is not a diagnosis; book a doctor visit for medical advice.` : "This is not a diagnosis; book a doctor visit for medical advice.",
    });
  } catch (err) {
    next(err);
  }
});

router.get("/chat/messages", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const where = tenantWhere(req, chatMessages.hospitalId);
    const rows = where ? await db.select().from(chatMessages).where(where).orderBy(desc(chatMessages.createdAt)) : await db.select().from(chatMessages).orderBy(desc(chatMessages.createdAt));
    ok(res, rows.map(chatPublic));
  } catch (err) {
    next(err);
  }
});

router.post("/chat/messages", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = SendChatMessageBody.parse(req.body);
    const hospitalId = tenantHospitalId(req, (req.body as { hospitalId?: string }).hospitalId);
    const [recipient] = await db.select().from(users).where(and(eq(users.id, body.recipientId), eq(users.hospitalId, hospitalId))).limit(1);
    if (!recipient) throw fail("Recipient not found in this hospital", 404);
    const [created] = await db.insert(chatMessages).values({ hospitalId, senderId: req.user!.id, recipientId: body.recipientId, message: body.message }).returning();
    req.app.get("io")?.to(hospitalId).emit("chat:message", chatPublic(created));
    ok(res, chatPublic(created));
  } catch (err) {
    next(err);
  }
});

router.delete("/hospitals/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    await ensureHospitalVisible(req, req.params.id);
    await db.delete(users).where(eq(users.hospitalId, req.params.id));
    const [deleted] = await db.delete(hospitals).where(eq(hospitals.id, req.params.id)).returning();
    if (!deleted) throw fail("Hospital not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/users/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid user from the list", 400);
    if (req.params.id === req.user!.id) throw fail("You cannot delete your own Super Admin account while signed in", 400);
    const [deleted] = await db.delete(users).where(eq(users.id, req.params.id)).returning();
    if (!deleted) throw fail("User not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/patients/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid patient from the list", 400);
    const [deleted] = await db.delete(patients).where(eq(patients.id, req.params.id)).returning();
    if (!deleted) throw fail("Patient not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/appointments/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid appointment from the list", 400);
    const [deleted] = await db.delete(appointments).where(eq(appointments.id, req.params.id)).returning();
    if (!deleted) throw fail("Appointment not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/inventory/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid medicine from the list", 400);
    const [deleted] = await db.delete(medicines).where(eq(medicines.id, req.params.id)).returning();
    if (!deleted) throw fail("Medicine not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/prescriptions/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid prescription from the list", 400);
    const [deleted] = await db.delete(prescriptions).where(eq(prescriptions.id, req.params.id)).returning();
    if (!deleted) throw fail("Prescription not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/bills/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid bill from the list", 400);
    const [deleted] = await db.delete(bills).where(eq(bills.id, req.params.id)).returning();
    if (!deleted) throw fail("Bill not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

router.delete("/chat/messages/:id", requireAuth, requireRole("super_admin"), async (req: AuthedRequest, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw fail("Please select a valid chat message from the list", 400);
    const [deleted] = await db.delete(chatMessages).where(eq(chatMessages.id, req.params.id)).returning();
    if (!deleted) throw fail("Chat message not found", 404);
    ok(res, { success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
