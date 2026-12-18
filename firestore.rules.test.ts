/**
 * Phase 0/5 Security Contract Tests for Kingdom of ABSaras Firestore Rules.
 * Verifies blueprint-to-rules-to-client validation synchronicity and that all
 * 12 "Dirty Dozen" adversarial invariants from security_spec.md are enforced.
 *
 * Run with: npx tsx firestore.rules.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8'));
const clientSrc = fs.readFileSync(path.join(root, 'src/game/cloudSync.ts'), 'utf8');
const firebaseSrc = fs.readFileSync(path.join(root, 'src/firebase.ts'), 'utf8');

// Helper: evaluate a Firestore match block slice
function getMatchBlock(collectionPath: string): string {
  const marker = `match ${collectionPath} {`;
  const start = rules.indexOf(marker);
  assert.ok(start >= 0, `Missing match block for ${collectionPath}`);
  let depth = 0;
  for (let i = start + marker.length - 1; i < rules.length; i++) {
    if (rules[i] === '{') depth++;
    else if (rules[i] === '}') {
      depth--;
      if (depth === 0) return rules.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed match block for ${collectionPath}`);
}

// 1. Rules version & global default-deny catch-all first
assert.match(rules, /^rules_version = '2';/, 'Must declare rules_version 2');
const catchAllIdx = rules.indexOf('match /{document=**}');
const firstColIdx = rules.indexOf('match /cloudSaves/{userId}');
assert.ok(catchAllIdx > 0 && catchAllIdx < firstColIdx, 'Default-deny catch-all must precede collection rules');
assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/, 'Catch-all must deny all');

// 2. Explicit database ID passed to getFirestore
assert.match(firebaseSrc, /getFirestore\(app,\s*firebaseConfig\.firestoreDatabaseId\)/, 'Must pass firestoreDatabaseId');
assert.match(firebaseSrc, /getDocFromServer\(doc\(db,\s*'test',\s*'connection'\)\)/, 'Must run startup testConnection');

// 3. Every blueprint collection has a dedicated match block
for (const bpPath of Object.keys(blueprint.firestore)) {
  assert.ok(rules.includes(`match ${bpPath} {`), `Blueprint path ${bpPath} must be matched in firestore.rules`);
}

// 4. Blueprint schema strictness (only allowed PropertyDefinition keys)
const allowedPropKeys = new Set(['type', 'format', 'description', 'enum', '$ref', 'maxLength', 'minLength', 'pattern']);
for (const [entityName, entity] of Object.entries<any>(blueprint.entities)) {
  for (const [propName, propDef] of Object.entries<any>(entity.properties)) {
    for (const k of Object.keys(propDef)) {
      assert.ok(allowedPropKeys.has(k), `Disallowed blueprint key ${entityName}.${propName}.${k}`);
    }
  }
}

// 5. Validation synchronicity: regex & maxLength mirrored verbatim across blueprint, rules, client
const bpDisplayPattern = blueprint.entities.SpeedrunRecord.properties.displayName.pattern;
assert.equal(bpDisplayPattern, blueprint.entities.EmpireRanking.properties.displayName.pattern);
assert.equal(blueprint.entities.SpeedrunRecord.properties.displayName.maxLength, 40);
assert.ok(rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"), 'isValidId regex must match blueprint');
assert.ok(rules.includes("name.matches('^[a-zA-Z0-9 _.\\'-]+$')"), 'isValidDisplayName regex must match blueprint');
assert.ok(clientSrc.includes("DISPLAY_NAME_PATTERN = /^[a-zA-Z0-9 _.'-]+$/"), 'Client DISPLAY_NAME_PATTERN must match blueprint');
assert.ok(clientSrc.includes('DISPLAY_NAME_MAX_LENGTH = 40'), 'Client DISPLAY_NAME_MAX_LENGTH must match blueprint');

// 6. Dirty Dozen enforcement checks
const cloudBlock = getMatchBlock('/cloudSaves/{userId}');
const speedrunBlock = getMatchBlock('/speedrunRecords/{userId}');
const empireBlock = getMatchBlock('/empireRankings/{userId}');

// #1 & #2 & #3: Cloud save private get & no list
assert.match(cloudBlock, /allow list:\s*if false;/, 'Cloud saves must forbid list');
assert.match(cloudBlock, /allow get:\s*if isSignedIn\(\) && isValidId\(userId\) && isOwner\(userId\);/);

// #4: Verified email required on all writes
for (const block of [cloudBlock, speedrunBlock, empireBlock]) {
  assert.match(block, /allow create:[\s\S]*?isVerified\(\)/);
  assert.match(block, /allow update:[\s\S]*?isVerified\(\)/);
  assert.match(block, /allow delete:[\s\S]*?isVerified\(\)/);
}
assert.match(rules, /request\.auth\.token\.email_verified == true/);

// #5: Identity spoofing blocked in validation helpers
assert.ok(rules.includes('data.ownerId == request.auth.uid'), 'Validation helpers must bind ownerId to auth.uid');

// #6: Shadow field injection blocked via hasAll + hasOnly and affectedKeys().hasOnly
assert.ok(rules.includes('isValidCloudSave(incoming())'));
assert.ok(rules.includes('isValidSpeedrunRecord(incoming())'));
assert.ok(rules.includes('isValidEmpireRanking(incoming())'));
assert.match(cloudBlock, /affectedKeys\(\)\.hasOnly\(\[/);
assert.match(speedrunBlock, /affectedKeys\(\)\.hasOnly\(\[/);
assert.match(empireBlock, /affectedKeys\(\)\.hasOnly\(\[/);

// #7: Immutable ownerId and createdAt on update
for (const block of [cloudBlock, speedrunBlock, empireBlock]) {
  assert.match(block, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(block, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
}

// #8: Server timestamps enforced
for (const block of [cloudBlock, speedrunBlock, empireBlock]) {
  assert.match(block, /incoming\(\)\.createdAt == request\.time/);
  assert.match(block, /incoming\(\)\.updatedAt == request\.time/);
}

// #9: ID poisoning blocked on all single-doc ops
assert.ok(rules.includes('id.size() >= 1 && id.size() <= 128'));

// #10: Native map required for saveData (not JSON string) + bounded arrays
assert.ok(rules.includes('sd is map'));
assert.ok(rules.includes('sd.clearedStages.size() <= 12'));
assert.ok(rules.includes('sd.codex.chronicle.size() <= 60'));
assert.ok(!clientSrc.includes('JSON.stringify(save'), 'Never store saveData as JSON string');

// #11: Speedrun lower bound & non-regression on update
assert.ok(rules.includes('isIntInRange(data.bestFullRunMs, 10000, 86400000)'));
assert.match(speedrunBlock, /incoming\(\)\.bestFullRunMs <= existing\(\)\.bestFullRunMs/);

// #12: Bounded authenticated list queries with resource.data filter & null-safe owner get
assert.match(speedrunBlock, /allow get:[\s\S]*?isOwner\(userId\) \|\| \(resource != null/);
assert.match(empireBlock, /allow get:[\s\S]*?isOwner\(userId\) \|\| \(resource != null/);
assert.match(speedrunBlock, /allow list:\s*if isSignedIn\(\)[\s\S]*?request\.query\.limit <= 50[\s\S]*?resource\.data\.bestFullRunMs >= 10000/);
assert.match(empireBlock, /allow list:\s*if isSignedIn\(\)[\s\S]*?request\.query\.limit <= 50[\s\S]*?resource\.data\.empireScore >= 1/);

// Verify regex accepts/rejects Dirty Dozen names & IDs
const displayRegex = new RegExp(bpDisplayPattern);
const idRegex = /^[a-zA-Z0-9_\-]+$/;
assert.equal(displayRegex.test('Prince of ABSaras'), true);
assert.equal(displayRegex.test("Kaveh_II-The.Bold's"), true);
assert.equal(displayRegex.test('<script>alert(1)</script>'), false);
assert.equal(displayRegex.test('user@example.com'), false);
assert.equal(idRegex.test('bad$id/traversal'), false);
assert.equal(idRegex.test('aB3_uid-99'), true);

console.log('ALL FIRESTORE SECURITY CONTRACT TESTS PASSED');
