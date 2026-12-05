import { AuditEventType, ClientStatus, FormStatus, type Form, type FormType } from "@prisma/client";
import prisma from "./client";
import { recordAudit } from "../utils/audit";
import { computeExpiry, generateToken, hashToken } from "../utils/tokens";
import { scoreBai, scoreBdi, scoreSmi, scoreYsq } from "../utils/scoring";
import { BAI_ITEM_IDS, BDI_ITEM_IDS, SMI_ITEM_IDS, YSQ_ITEM_IDS } from "../data/questionnaireItems";
import type { YSQSchemaCode } from "../data/ysqSchemaCodes";

type Level = "low" | "medium" | "high";
type Answers = Record<string, number>;

const DAY_MS = 24 * 60 * 60 * 1000;

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(now = new Date()) {
  const random = mulberry32(20261205);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

  const answer = (ids: string[], pick: () => number): Answers =>
    Object.fromEntries(ids.map((id) => [id, pick()]));
  const zeroToThree = (level: Level) => () =>
    level === "low" ? between(0, 1) : level === "medium" ? between(1, 2) : between(2, 3);
  const oneToSix = (level: Level) => () =>
    level === "low" ? between(1, 2) : level === "medium" ? between(2, 4) : between(4, 6);

  const ysqAnswers = (high: YSQSchemaCode[], medium: YSQSchemaCode[] = []): Answers =>
    Object.assign(
      {},
      ...Object.entries(YSQ_ITEM_IDS).map(([code, ids]) =>
        answer(ids, oneToSix(high.includes(code as YSQSchemaCode) ? "high" : medium.includes(code as YSQSchemaCode) ? "medium" : "low"))
      )
    );
  const smiAnswers = (levels: Record<string, Level>, fallback: Level = "medium"): Answers =>
    Object.assign({}, ...Object.entries(SMI_ITEM_IDS).map(([key, ids]) => answer(ids, oneToSix(levels[key] ?? fallback))));

  const createClient = async (data: { email: string; name?: string; dob?: string; createdDaysAgo: number }) => {
    const client = await prisma.client.create({
      data: {
        email: data.email,
        name: data.name ?? null,
        dob: data.dob ? new Date(`${data.dob}T00:00:00.000Z`) : null,
        created_at: daysAgo(data.createdDaysAgo),
      },
    });
    await recordAudit(prisma, [{ event: AuditEventType.client_created, clientId: client.id }]);
    return client;
  };

  const sendForm = async (clientId: string, formType: FormType, sentDaysAgo: number, token: string = generateToken()) => {
    const sentAt = daysAgo(sentDaysAgo);
    const form = await prisma.form.create({
      data: {
        clientId,
        form_type: formType,
        token_hash: hashToken(token),
        token_sent_at: sentAt,
        token_expires_at: computeExpiry(sentAt),
        created_at: sentAt,
      },
    });
    await recordAudit(prisma, [{ event: AuditEventType.form_sent, clientId, formId: form.id, formType }]);
    return { form, token };
  };

  const submit = async (form: Form, answers: Answers, daysAfterSent: number) => {
    const submittedAt = new Date(form.token_sent_at.getTime() + daysAfterSent * DAY_MS);
    const result = (() => {
      switch (form.form_type) {
        case "BECKS": return { bdiResult: { create: scoreBdi(answers)! } };
        case "BURNS": return { baiResult: { create: scoreBai(answers)! } };
        case "YSQ": return { ysqResult: { create: scoreYsq(answers)! } };
        case "SMI": return { smiResult: { create: scoreSmi(answers)! } };
      }
    })();
    await prisma.form.update({
      where: { id: form.id },
      data: { status: FormStatus.submitted, submitted_at: submittedAt, ...result },
    });
    await recordAudit(prisma, [
      { event: AuditEventType.form_submitted, clientId: form.clientId, formId: form.id, formType: form.form_type },
    ]);
  };

  const revoke = async (form: Form, daysAfterSent: number) => {
    await prisma.form.update({
      where: { id: form.id },
      data: { status: FormStatus.revoked, revoked_at: new Date(form.token_sent_at.getTime() + daysAfterSent * DAY_MS) },
    });
    await recordAudit(prisma, [
      { event: AuditEventType.form_revoked, clientId: form.clientId, formId: form.id, formType: form.form_type },
    ]);
  };

  const deactivate = async (clientId: string, inactiveDaysAgo: number) => {
    const at = daysAgo(inactiveDaysAgo);
    await prisma.client.update({ where: { id: clientId }, data: { status: ClientStatus.inactive, inactivated_at: at } });
    const revoked = await prisma.form.updateManyAndReturn({
      where: { clientId, status: FormStatus.pending },
      data: { status: FormStatus.revoked, revoked_at: at },
      select: { id: true, form_type: true },
    });
    await recordAudit(prisma, [
      { event: AuditEventType.client_deactivated, clientId },
      ...revoked.map((form) => ({
        event: AuditEventType.form_revoked_on_deactivation,
        clientId,
        formId: form.id,
        formType: form.form_type,
      })),
    ]);
  };

  await prisma.auditEvent.deleteMany({});
  await prisma.client.deleteMany({});

  const alice = await createClient({ email: "alice@ysq.com", name: "Alice Morgan", dob: "1990-01-01", createdDaysAgo: 30 });
  const aliceYsq = await sendForm(alice.id, "YSQ", 10);
  await submit(aliceYsq.form, ysqAnswers(["ab", "ed", "us", "ss"], ["ds", "fa", "as"]), 2);

  const bob = await createClient({ email: "bob@smi.com", name: "Bob Turner", dob: "1985-05-10", createdDaysAgo: 90 });
  const bobSmiHistory: [number, Record<string, Level>][] = [
    [60, { smi_vc_score: "high", smi_ac_score: "high", smi_pp_score: "high", smi_ha_score: "low", smi_cc_score: "low" }],
    [30, { smi_vc_score: "high", smi_ac_score: "medium", smi_pp_score: "medium", smi_ha_score: "medium", smi_cc_score: "low" }],
    [7, { smi_vc_score: "medium", smi_ac_score: "low", smi_pp_score: "low", smi_ha_score: "high", smi_cc_score: "medium" }],
  ];
  for (const [sentDaysAgo, levels] of bobSmiHistory) {
    const { form } = await sendForm(bob.id, "SMI", sentDaysAgo);
    await submit(form, smiAnswers(levels), between(1, 3));
  }

  const carol = await createClient({ email: "carol@becks.com", name: "Carol Evans", dob: "1992-03-15", createdDaysAgo: 5 });
  await sendForm(carol.id, "BECKS", 2, "token-becks-active");

  const dave = await createClient({ email: "dave@burns.com", name: "Dave Patel", dob: "1988-08-22", createdDaysAgo: 4 });
  await sendForm(dave.id, "BURNS", 1, "token-burns-active");

  const emma = await createClient({ email: "emma@multi.com", name: "Emma Clarke", dob: "1993-07-10", createdDaysAgo: 40 });
  const emmaYsq = await sendForm(emma.id, "YSQ", 25);
  await submit(emmaYsq.form, ysqAnswers(["et", "is", "us"], ["vu", "np"]), 3);
  const emmaBdi = await sendForm(emma.id, "BECKS", 25);
  await submit(emmaBdi.form, answer(BDI_ITEM_IDS, zeroToThree("medium")), 1);
  await sendForm(emma.id, "SMI", 4, "emma-smi-active");
  await sendForm(emma.id, "BURNS", 4, "emma-burns-active");

  const frank = await createClient({ email: "frank@expired.com", name: "Frank Hughes", dob: "1980-02-20", createdDaysAgo: 60 });
  await sendForm(frank.id, "BECKS", 20, "frank-expired-becks");
  const frankOldSmi = await sendForm(frank.id, "SMI", 40);
  await prisma.form.update({ where: { id: frankOldSmi.form.id }, data: { status: FormStatus.expired } });
  await sendForm(frank.id, "SMI", 3, "frank-smi-active");
  const frankYsq = await sendForm(frank.id, "YSQ", 5, "frank-revoked-ysq");
  await revoke(frankYsq.form, 1);

  const grace = await createClient({ email: "grace@inactive.com", name: "Grace Lee", dob: "1975-11-30", createdDaysAgo: 120 });
  const graceBai = await sendForm(grace.id, "BURNS", 92);
  await submit(graceBai.form, answer(BAI_ITEM_IDS, zeroToThree("high")), 2);
  await sendForm(grace.id, "YSQ", 62);
  await deactivate(grace.id, 60);

  const henry = await createClient({ email: "henry@cleanup.com", name: "Henry Ward", dob: "1969-04-02", createdDaysAgo: 450 });
  const henryBdi = await sendForm(henry.id, "BECKS", 420);
  await submit(henryBdi.form, answer(BDI_ITEM_IDS, zeroToThree("low")), 1);
  await deactivate(henry.id, 400);

  await createClient({ email: "new@client.com", createdDaysAgo: 0 });

  return { clients: await prisma.client.count(), forms: await prisma.form.count() };
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed: NODE_ENV is production and seeding deletes all data.");
    process.exit(1);
  }

  const { clients, forms } = await seed();
  const base = process.env.FRONTEND_BASE_URL ?? "http://localhost:5173";
  console.log(`Seeded ${clients} clients and ${forms} forms.`);
  console.log("Pending links you can open:");
  for (const [type, token] of [
    ["BECKS", "token-becks-active"],
    ["BURNS", "token-burns-active"],
    ["SMI", "emma-smi-active"],
    ["BURNS", "emma-burns-active"],
    ["SMI", "frank-smi-active"],
  ]) {
    console.log(`  ${base}/${type}/${token}`);
  }
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error("Seed failed:", error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
