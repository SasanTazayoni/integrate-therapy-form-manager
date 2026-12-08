import { AuditEventType, ClientStatus, FormStatus, type Form, type FormType } from "../generated/prisma/client";
import prisma from "./client";
import { recordAudit } from "../utils/audit";
import { computeExpiry, generateToken, hashToken } from "../utils/tokens";
import { scoreBai, scoreBdi, scoreSmi, scoreYsq } from "../utils/scoring";
import { BAI_ITEM_IDS, BDI_ITEM_IDS, SMI_ITEM_IDS, YSQ_ITEM_IDS } from "../data/questionnaireItems";
import type { YSQSchemaCode } from "../data/ysqSchemaCodes";
import type { SchemaType } from "../data/YSQBoundariesBackend";
import { smiBoundaries } from "../data/SMIBoundariesBackend";
import getBecksScoreCategory from "../utils/becksScoreUtils";
import getBurnsScoreCategory from "../utils/burnsScoreUtils";
import { getScoreCategory } from "../utils/YSQScoreUtils";
import { classifyScore } from "../utils/SMIScoreUtilsBackend";

type Answers = Record<string, number>;
type YsqRating = "Low" | "Medium" | "High" | "Very High";
type SmiRating = "Very Low" | "Average" | "Moderate" | "High" | "Very High" | "Severe";
type SmiKey = keyof typeof smiBoundaries;

const DAY_MS = 24 * 60 * 60 * 1000;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, offset) => from + offset);

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(now = new Date()) {
  const random = mulberry32(20261205);
  const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const pickOne = <T>(options: T[], description: string): T => {
    if (options.length === 0) throw new Error(`Seed: no answers can produce ${description}`);
    return options[Math.floor(random() * options.length)]!;
  };
  const shuffle = <T>(items: T[]) => [...items].sort(() => random() - 0.5);
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

  const answersSumming = (ids: string[], min: number, max: number, total: number): Answers => {
    const values = ids.map(() => min);
    let remaining = total - min * ids.length;
    while (remaining > 0) {
      const index = Math.floor(random() * ids.length);
      const current = values[index]!;
      if (current < max) {
        values[index] = current + 1;
        remaining--;
      }
    }
    return Object.fromEntries(ids.map((id, index) => [id, values[index]!]));
  };

  const totalAnswers = (ids: string[], max: number, rated: (total: number) => string, rating: string): Answers => {
    const total = pickOne(range(0, max * ids.length).filter((total) => rated(total) === rating), rating);
    return answersSumming(ids, 0, max, total);
  };
  const bdiAnswers = (rating: string) => totalAnswers(BDI_ITEM_IDS, 3, getBecksScoreCategory, rating);
  const baiAnswers = (rating: string) => totalAnswers(BAI_ITEM_IDS, 3, getBurnsScoreCategory, rating);

  const ysqSchemaAnswers = (code: YSQSchemaCode, ids: string[], rating: YsqRating): Answers => {
    const options = range(0, ids.length).flatMap((endorsed) =>
      range(endorsed * 4, endorsed * 6)
        .filter((score456) => getScoreCategory(code.toUpperCase() as SchemaType, score456) === rating)
        .map((score456) => ({ endorsed, score456 }))
    );
    const { endorsed, score456 } = pickOne(options, `YSQ ${code} ${rating}`);
    const order = shuffle(ids);
    return {
      ...answersSumming(order.slice(0, endorsed), 4, 6, score456),
      ...Object.fromEntries(order.slice(endorsed).map((id) => [id, between(1, 3)])),
    };
  };
  const ysqAnswers = (ratings: Partial<Record<YSQSchemaCode, YsqRating>>): Answers =>
    Object.assign(
      {},
      ...Object.entries(YSQ_ITEM_IDS).map(([code, ids]) =>
        ysqSchemaAnswers(code as YSQSchemaCode, ids, ratings[code as YSQSchemaCode] ?? "Low")
      )
    );

  const smiModeAnswers = (key: SmiKey, ids: string[], rating: SmiRating): Answers => {
    const boundaries = smiBoundaries[key];
    if (!boundaries) throw new Error(`Seed: no SMI boundaries for ${key}`);
    const total = pickOne(
      range(ids.length, ids.length * 6).filter(
        (total) => classifyScore(Number((total / ids.length).toFixed(2)), boundaries) === rating
      ),
      `SMI ${key} ${rating}`
    );
    return answersSumming(ids, 1, 6, total);
  };
  const smiAnswers = (ratings: Partial<Record<SmiKey, SmiRating>>, fallback: SmiRating = "Average"): Answers =>
    Object.assign(
      {},
      ...Object.entries(SMI_ITEM_IDS).map(([key, ids]) => smiModeAnswers(key, ids, ratings[key] ?? fallback))
    );

  const createClient = async (data: { email: string; name?: string; dob?: string; createdDaysAgo: number }) => {
    const client = await prisma.client.create({
      data: {
        email: data.email,
        name: data.name ?? null,
        dob: data.dob ? new Date(`${data.dob}T00:00:00.000Z`) : null,
        created_at: daysAgo(data.createdDaysAgo),
      },
    });
    await recordAudit(prisma, [{ event: AuditEventType.client_created, client_id: client.id }]);
    return client;
  };

  const sendForm = async (client_id: string, formType: FormType, sentDaysAgo: number, token: string = generateToken()) => {
    const sentAt = daysAgo(sentDaysAgo);
    const form = await prisma.form.create({
      data: {
        client_id,
        form_type: formType,
        token_hash: hashToken(token),
        token_sent_at: sentAt,
        token_expires_at: computeExpiry(sentAt),
        created_at: sentAt,
      },
    });
    await recordAudit(prisma, [{ event: AuditEventType.form_sent, client_id, form_id: form.id, form_type: formType }]);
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
      { event: AuditEventType.form_submitted, client_id: form.client_id, form_id: form.id, form_type: form.form_type },
    ]);
  };

  const revoke = async (form: Form, daysAfterSent: number) => {
    await prisma.form.update({
      where: { id: form.id },
      data: { status: FormStatus.revoked, revoked_at: new Date(form.token_sent_at.getTime() + daysAfterSent * DAY_MS) },
    });
    await recordAudit(prisma, [
      { event: AuditEventType.form_revoked, client_id: form.client_id, form_id: form.id, form_type: form.form_type },
    ]);
  };

  const deactivate = async (client_id: string, inactiveDaysAgo: number) => {
    const inactivatedAt = daysAgo(inactiveDaysAgo);
    await prisma.client.update({ where: { id: client_id }, data: { status: ClientStatus.inactive, inactivated_at: inactivatedAt } });
    const revoked = await prisma.form.updateManyAndReturn({
      where: { client_id, status: FormStatus.pending },
      data: { status: FormStatus.revoked, revoked_at: inactivatedAt },
      select: { id: true, form_type: true },
    });
    await recordAudit(prisma, [
      { event: AuditEventType.client_deactivated, client_id },
      ...revoked.map((form) => ({
        event: AuditEventType.form_revoked_on_deactivation,
        client_id,
        form_id: form.id,
        form_type: form.form_type,
      })),
    ]);
  };

  await prisma.auditEvent.deleteMany({});
  await prisma.client.deleteMany({});

  const alice = await createClient({ email: "alice@ysq.com", name: "Alice Morgan", dob: "1990-01-01", createdDaysAgo: 30 });
  const aliceYsq = await sendForm(alice.id, "YSQ", 10);
  await submit(aliceYsq.form, ysqAnswers({ ab: "Very High", us: "Very High", ed: "High", ss: "High", ds: "Medium", fa: "Medium", as: "Medium" }), 2);

  const bob = await createClient({ email: "bob@smi.com", name: "Bob Turner", dob: "1985-05-10", createdDaysAgo: 120 });
  const bobSmiHistory: [number, Partial<Record<SmiKey, SmiRating>>][] = [
    [90, { smi_vc_score: "Severe", smi_pp_score: "Severe", smi_ec_score: "Severe", smi_ha_score: "Severe", smi_ac_score: "Very High", smi_cc_score: "Very High" }],
    [60, { smi_vc_score: "Very High", smi_pp_score: "Very High", smi_ha_score: "Very High", smi_ac_score: "High", smi_cc_score: "High" }],
    [30, { smi_vc_score: "High", smi_pp_score: "High", smi_ha_score: "High", smi_ac_score: "Moderate", smi_cc_score: "Moderate" }],
    [7, { smi_vc_score: "Moderate" }],
  ];
  for (const [sentDaysAgo, ratings] of bobSmiHistory) {
    const { form } = await sendForm(bob.id, "SMI", sentDaysAgo);
    await submit(form, smiAnswers(ratings), between(1, 3));
  }

  const carol = await createClient({ email: "carol@becks.com", name: "Carol Evans", dob: "1992-03-15", createdDaysAgo: 5 });
  await sendForm(carol.id, "BECKS", 2, "token-becks-active");

  const dave = await createClient({ email: "dave@burns.com", name: "Dave Patel", dob: "1988-08-22", createdDaysAgo: 4 });
  await sendForm(dave.id, "BURNS", 1, "token-burns-active");

  const emma = await createClient({ email: "emma@multi.com", name: "Emma Clarke", dob: "1993-07-10", createdDaysAgo: 40 });
  const emmaYsq = await sendForm(emma.id, "YSQ", 25);
  await submit(emmaYsq.form, ysqAnswers({ et: "Very High", is: "High", us: "High", vu: "Medium", np: "Medium" }), 3);
  const emmaBdi = await sendForm(emma.id, "BECKS", 25);
  await submit(emmaBdi.form, bdiAnswers("Borderline clinical depression"), 1);
  await sendForm(emma.id, "SMI", 4, "emma-smi-active");
  await sendForm(emma.id, "BURNS", 4, "emma-burns-active");

  const olivia = await createClient({ email: "olivia@complete.com", name: "Olivia Bennett", dob: "1987-09-14", createdDaysAgo: 50 });
  const oliviaBdi = await sendForm(olivia.id, "BECKS", 21);
  await submit(oliviaBdi.form, bdiAnswers("Severe depression"), 1);
  const oliviaBai = await sendForm(olivia.id, "BURNS", 21);
  await submit(oliviaBai.form, baiAnswers("Mild anxiety"), 2);
  const oliviaYsq = await sendForm(olivia.id, "YSQ", 21);
  await submit(
    oliviaYsq.form,
    ysqAnswers({ ab: "Very High", ds: "Very High", ma: "High", sb: "High", pu: "High", ed: "Medium", vu: "Medium", ei: "Medium", np: "Medium" }),
    3
  );
  const oliviaSmi = await sendForm(olivia.id, "SMI", 14);
  await submit(oliviaSmi.form, smiAnswers({ smi_vc_score: "Severe", smi_dp_score: "Very High", smi_pp_score: "High", smi_ha_score: "Very High" }), 2);

  const frank = await createClient({ email: "frank@expired.com", name: "Frank Hughes", dob: "1980-02-20", createdDaysAgo: 60 });
  await sendForm(frank.id, "BECKS", 20, "frank-expired-becks");
  const frankOldSmi = await sendForm(frank.id, "SMI", 40);
  await prisma.form.update({ where: { id: frankOldSmi.form.id }, data: { status: FormStatus.expired } });
  await sendForm(frank.id, "SMI", 3, "frank-smi-active");
  const frankYsq = await sendForm(frank.id, "YSQ", 5, "frank-revoked-ysq");
  await revoke(frankYsq.form, 1);

  const grace = await createClient({ email: "grace@inactive.com", name: "Grace Lee", dob: "1975-11-30", createdDaysAgo: 120 });
  const graceBai = await sendForm(grace.id, "BURNS", 92);
  await submit(graceBai.form, baiAnswers("Severe anxiety"), 2);
  await sendForm(grace.id, "YSQ", 62);
  await deactivate(grace.id, 60);

  const henry = await createClient({ email: "henry@cleanup.com", name: "Henry Ward", dob: "1969-04-02", createdDaysAgo: 450 });
  const henryBdi = await sendForm(henry.id, "BECKS", 420);
  await submit(henryBdi.form, bdiAnswers("Normal"), 1);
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
