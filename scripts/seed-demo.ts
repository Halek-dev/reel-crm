/**
 * Fills an empty database with demo models, accounts and reels so the app
 * can be shown before real data is entered. Run with: npm run seed:demo
 * Does nothing if any model already exists. Users are not created here:
 * open the app and the setup page creates the first Admin.
 *
 * For local testing, create logins with `npm run user:login` (see README).
 */
import { db } from "../src/db";
import { accounts, models, reelLists, reels, variants } from "../src/db/schema";

async function main() {
  const existing = await db.select({ id: models.id }).from(models).limit(1);
  if (existing.length) {
    console.log("Models already exist; demo seed skipped.");
    return;
  }

  const [nova, ana] = await db
    .insert(models)
    .values([{ name: "Nova" }, { name: "Ana" }])
    .returning();
  const [guitar, cosplay, v2, fitness] = await db
    .insert(variants)
    .values([
      { modelId: nova.id, name: "Guitar" },
      { modelId: nova.id, name: "Cosplay" },
      { modelId: nova.id, name: "V2" },
      { modelId: ana.id, name: "Fitness" },
    ])
    .returning();

  await db.insert(accounts).values([
    { handle: "nova.guitar.a", variantId: guitar.id },
    { handle: "nova.guitar.b", variantId: guitar.id },
    { handle: "nova.guitar.c", variantId: guitar.id },
    { handle: "nova.cosplay.a", variantId: cosplay.id },
    { handle: "nova.cosplay.b", variantId: cosplay.id },
    { handle: "nova.v2", variantId: v2.id },
    { handle: "ana.fit.a", variantId: fitness.id },
    { handle: "ana.fit.b", variantId: fitness.id },
  ]);

  const [main] = await db.insert(reelLists).values({ name: "Main", position: 1 }).returning();
  const pattern: (number | null)[] = [
    guitar.id, guitar.id, guitar.id, null, null, v2.id,
    cosplay.id, fitness.id, null, guitar.id, fitness.id, null,
    cosplay.id, v2.id, null, guitar.id, null, fitness.id, null, null,
  ];
  await db.insert(reels).values(
    pattern.map((variantId, i) => ({
      listId: main.id,
      position: i + 1,
      variantId,
      title: `Demo reel ${i + 1}`,
      referenceLink: `https://www.instagram.com/reel/demo${String(i + 1).padStart(3, "0")}/`,
    })),
  );

  console.log("Demo data added: 2 models, 4 variants, 8 accounts, 20 reels.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
