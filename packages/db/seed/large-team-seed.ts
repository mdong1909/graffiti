import { closeNodeDb } from '../src/client';
import { seedTeam } from './teams';

/**
 * One-off seed script: creates a team with a large number of members.
 *
 * Run via:
 *   tsx --env-file=apps/graffiti/.env packages/db/seed/large-team-seed.ts
 *
 * Produces 1 owner and TEAM_MEMBER_COUNT members.
 */

const TEAM_MEMBER_COUNT = 200;

const seedLargeTeam = async () => {
  console.log(`[SEEDING]: Creating team with ${TEAM_MEMBER_COUNT} members...`);

  const { owner, team, members } = await seedTeam({
    createTeamMembers: TEAM_MEMBER_COUNT,
  });

  console.log(`[SEEDING]: Done.`);
  console.log(`  Owner email:      ${owner.email}`);
  console.log(`  Owner password:   password`);
  console.log(`  Team URL:         ${team.url} (id ${team.id})`);
  console.log(`  Team members:     ${members.length}`);
};

const main = async () => {
  try {
    await seedLargeTeam();
  } catch (error) {
    console.error('[SEEDING]: Failed to seed large team.');
    console.error(error);
    process.exitCode = 1;
  } finally {
    await closeNodeDb();
  }
};

if (require.main === module) {
  void main();
}
