import assert from "node:assert/strict";
import { PRESETS, cloneScene } from "../src/lib/presets";
import { getBuiltUpAreaSqft, SAMPLE_SCENE } from "../src/lib/scene";
import { validateScene } from "../src/lib/validator";
import { calculateCostEstimate } from "../src/lib/cost";
import { computeItemisedBoq } from "../src/lib/boq";
import { buildColumnGrid, buildWallSegments } from "../src/lib/geometry";
import {
  processChatCommand,
  runOfflineCommand,
  sanitizeChatReply,
} from "../src/lib/chatEngine";
import {
  decodeSceneFromHash,
  encodeSceneToHash,
} from "../src/lib/storage";
import { draftBoxesToRooms } from "../src/lib/planParser";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

// 1. All 6 presets valid + multi-storey walls/columns
for (const preset of PRESETS) {
  test(`preset "${preset.id}" has 0 validator errors`, () => {
    const errors = validateScene(preset.scene).filter((i) => i.level === "error");
    assert.deepEqual(errors, [], errors.map((e) => e.message).join("; "));
  });

  test(`preset "${preset.id}" builds valid 3D walls & columns on every floor`, () => {
    for (let fi = 0; fi < preset.scene.floors.length; fi++) {
      assert.ok(buildWallSegments(preset.scene, fi).length > 4);
      assert.ok(buildColumnGrid(preset.scene, fi).length > 4);
    }
  });
}

// 2. PROOF of 2D -> 3D sync: mutating room position/size/door changes actual 3D wall geometry
test("2D->3D sync: resizing room & moving door mutates 3D wall segment coordinates", () => {
  const before = cloneScene(SAMPLE_SCENE);
  const after = cloneScene(SAMPLE_SCENE);
  const living = after.floors[0].rooms.find((r) => r.id === "living")!;
  living.w = 12; // shrunk from 16 -> 12
  living.doors[0].pos = 1.5; // shifted from 3 -> 1.5

  const wallsBefore = buildWallSegments(before, 0);
  const wallsAfter = buildWallSegments(after, 0);
  assert.notDeepEqual(wallsBefore, wallsAfter, "Expected 3D wall geometry to change when 2D room mutates");

  const eastWallBefore = wallsBefore.find((w) => w.axis === "z" && w.coord === 24 && w.start === 24);
  assert.ok(eastWallBefore, "Original East wall at x=24 should exist before resize");
  const eastWallAfter = wallsAfter.find((w) => w.axis === "z" && w.coord === 20 && w.start === 24);
  assert.ok(eastWallAfter, "Resized Living East wall should now exist at x=20");
});

// 3. Real geometry-driven BOQ maths (no city rates)
test("simple cost estimate & 11-item BOQ recalculate when plan geometry changes", () => {
  const area = getBuiltUpAreaSqft(SAMPLE_SCENE);
  assert.equal(area, 924);
  const simple = calculateCostEstimate(area, 1850);
  assert.equal(simple.baseInr, 1709400);

  const boqBase = computeItemisedBoq(SAMPLE_SCENE, "standard");
  assert.equal(boqBase.items.length, 11);

  // Add a bathroom & resize kitchen -> plumbing, doors/windows, bricks, and total MUST increase
  const bigger = cloneScene(SAMPLE_SCENE);
  bigger.floors[0].rooms.push({
    id: "extra_bath",
    label: "Powder Bath",
    type: "bathroom",
    x: 24,
    y: 4,
    w: 5,
    d: 6,
    doors: [{ wall: "W", pos: 1, w: 2.5 }],
    windows: [{ wall: "E", pos: 1, w: 2 }],
  });
  const boqBigger = computeItemisedBoq(bigger, "standard");
  assert.ok(boqBigger.totalInr > boqBase.totalInr);
  assert.equal(boqBigger.metrics.wetAreaCount, boqBase.metrics.wetAreaCount + 1);
  assert.equal(boqBigger.metrics.doorCount, boqBase.metrics.doorCount + 1);

  // Overriding a single unit rate recalculates total accurately
  const cementDefault = boqBase.items.find((i) => i.key === "cement")!;
  const boqOverridden = computeItemisedBoq(SAMPLE_SCENE, "standard", {
    cement: cementDefault.unitRate + 100,
  });
  assert.equal(
    boqOverridden.totalInr - boqBase.totalInr,
    cementDefault.quantity * 100
  );
});

// 4. Real Hinglish geometry mutation commands (including all examples requested by Sid!)
const HINGLISH_CASES: {
  input: string;
  check: (res: NonNullable<ReturnType<typeof runOfflineCommand>>) => void;
}[] = [
  {
    input: "kitchen bada karo 2 feet",
    check: (r) => {
      const k = r.nextScene?.floors[0].rooms.find((rm) => rm.type === "kitchen");
      assert.equal(k?.w, 12);
      assert.equal(k?.d, 14);
      assert.ok(r.changes && r.changes.length > 0);
    },
  },
  {
    input: "bedroom 12x10 karo",
    check: (r) => {
      const b = r.nextScene?.floors[0].rooms.find((rm) => rm.type === "bedroom");
      assert.equal(b?.w, 12);
      assert.equal(b?.d, 10);
    },
  },
  {
    input: "ek bathroom add karo",
    check: (r) => {
      const baths = r.nextScene?.floors[0].rooms.filter((rm) => rm.type === "bathroom") ?? [];
      assert.equal(baths.length, 3);
    },
  },
  {
    input: "pooja room hatao",
    check: (r) => {
      // Run on family_3bhk which has a pooja room
      const fam = PRESETS.find((p) => p.id === "family_3bhk")!.scene;
      const del = runOfflineCommand("pooja room hatao", fam);
      assert.ok(del?.nextScene);
      assert.ok(!del.nextScene.floors[0].rooms.some((rm) => rm.type === "pooja"));
      assert.ok(r);
    },
  },
  {
    input: "main door east side lagao",
    check: (r) => {
      const liv = r.nextScene?.floors[0].rooms.find((rm) => rm.type === "living");
      assert.equal(liv?.doors[0]?.wall, "E");
    },
  },
  {
    input: "plot 30x40 karo",
    check: (r) => {
      assert.equal(r.nextScene?.plot.w, 30);
      assert.equal(r.nextScene?.plot.d, 40);
    },
  },
  { input: "Jaipur sand colour karo", check: (r) => assert.equal(r.nextScene?.style.frontColour, "sandstone") },
  { input: "exterior green sage", check: (r) => assert.equal(r.nextScene?.style.frontColour, "sage") },
  { input: "safed chalk paint", check: (r) => assert.equal(r.nextScene?.style.frontColour, "chalk") },
  { input: "cream colour wapas karo", check: (r) => assert.equal(r.nextScene?.style.frontColour, "cream") },
  { input: "raat ka view dusk mode", check: (r) => assert.equal(r.uiAction?.nightMode, true) },
  { input: "din ka sunlight", check: (r) => assert.equal(r.uiAction?.nightMode, false) },
  { input: "andar living room dikhao", check: (r) => assert.equal(r.uiAction?.stageProgress, 8) },
  { input: "kitna kharcha aayega?", check: (r) => assert.ok(r.reply.includes("₹")) },
  { input: "sasta basic tier", check: (r) => assert.equal(r.nextScene?.estimate.tier, "basic") },
  { input: "premium luxury finish", check: (r) => assert.equal(r.nextScene?.estimate.tier, "premium") },
  { input: "west facing road karo", check: (r) => assert.equal(r.nextScene?.plot.facing, "W") },
  { input: "ek aur floor add karo", check: (r) => assert.equal(r.nextScene?.floors.length, 2) },
  { input: "total area kitna hai", check: (r) => assert.ok(r.reply.includes("924")) },
];

for (const c of HINGLISH_CASES) {
  test(`chat edit: "${c.input}"`, () => {
    const base = c.input.includes("pooja room hatao")
      ? PRESETS.find((p) => p.id === "family_3bhk")!.scene
      : SAMPLE_SCENE;
    const res = runOfflineCommand(c.input, base);
    assert.ok(res, `Expected offline match for "${c.input}"`);
    c.check(res);
  });
}

// 5. Share-link round-trip + plan converter
test("URL hash share-link round-trips Duplex G+1 scene", () => {
  const duplex = PRESETS.find((p) => p.id === "duplex_2f")!.scene;
  const decoded = decodeSceneFromHash(`#scene=${encodeSceneToHash(duplex)}`);
  assert.ok(decoded);
  assert.equal(decoded.floors.length, 2);
  assert.equal(getBuiltUpAreaSqft(decoded), getBuiltUpAreaSqft(duplex));
});

test("plan upload draftBoxesToRooms generates valid openings", () => {
  const rooms = draftBoxesToRooms([
    { id: "t1", label: "Bed", type: "bedroom", x: 2, y: 2, w: 12, d: 10 },
    { id: "t2", label: "Balcony", type: "balcony", x: 14, y: 2, w: 8, d: 6 },
  ]);
  assert.equal(rooms[0].doors.length, 1);
  assert.equal(rooms[0].windows.length, 1);
  assert.equal(rooms[1].doors.length, 0);
});

// 6. JSON-in-chat regression tests (Utkarsh CMO bug report)
test("ghar dikhao / show my house requests a 3D snapshot", () => {
  const r1 = runOfflineCommand("ghar dikhao", SAMPLE_SCENE);
  const r2 = runOfflineCommand("show my house", SAMPLE_SCENE);
  assert.equal(r1?.wantSnapshot, true);
  assert.equal(r2?.wantSnapshot, true);
});

test("sanitizeChatReply strips fenced JSON, raw objects, and internal keys", () => {
  const dirty1 = 'Updated! ```json {"scene":{"version":1},"patch":{}} ``` Enjoy!';
  const dirty2 = '{"version":1,"scene":{"plot":{"w":30}},"patch":{"frontColour":"cream"}}';
  const dirty3 = 'Here is {"floors":[]} your plan `{"patch":{}}`';
  for (const d of [dirty1, dirty2, dirty3]) {
    const clean = sanitizeChatReply(d);
    assert.ok(!clean.includes("{"), `Found '{' in: ${clean}`);
    assert.ok(!clean.includes("}"), `Found '}' in: ${clean}`);
    assert.ok(!clean.includes('"scene"'), `Found '"scene"' in: ${clean}`);
    assert.ok(!clean.includes("```"), `Found code fence in: ${clean}`);
  }
});

async function runAsyncTests() {
  const cmds = [
    "ghar dikhao",
    "kitchen bada karo 2 feet",
    "bedroom 12x10 karo",
    "ek bathroom add karo",
    "unknown xyz gibberish command",
    '{"scene":{"version":1},"patch":{}}',
    "```json {\"floors\":[]} ```",
  ];
  for (const cmd of cmds) {
    const res = await processChatCommand(cmd, SAMPLE_SCENE, 0);
    assert.ok(!res.reply.includes("{"), `Reply leaked '{' for "${cmd}": ${res.reply}`);
    assert.ok(!res.reply.includes('"scene"'), `Reply leaked '"scene"' for "${cmd}": ${res.reply}`);
    assert.ok(!res.reply.includes("```"), `Reply leaked fence for "${cmd}": ${res.reply}`);
  }
  console.log(`PASS  async JSON-in-chat regression (${cmds.length} commands incl. unknown & raw JSON)`);
  console.log(`\nALL ${passed + 1} UNIT TESTS PASSED.`);
}

void runAsyncTests();
