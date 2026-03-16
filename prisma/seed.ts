import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  const aliceHash = await bcrypt.hash('Password1', 12)
  const bobHash = await bcrypt.hash('Password1', 12)

  const alice = await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: {
      name: 'Alice Chen',
      email: 'alice@example.com',
      passwordHash: aliceHash,
    },
  })

  const bob = await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: {
      name: 'Bob Martinez',
      email: 'bob@example.com',
      passwordHash: bobHash,
    },
  })

  const sampleCase = await prisma.case.upsert({
    where: { inviteToken: 'demo-invite-token-1234567890abcdef' },
    update: {},
    create: {
      title: "$300 golf wager from Saturday's round — Bob claims he won",
      disputeType: 'GOLF_WAGER',
      status: 'ACTIVE',
      amountInDispute: 300,
      currency: 'USD',
      claimantId: alice.id,
      respondentName: 'Bob Martinez',
      respondentEmail: 'bob@example.com',
      inviteToken: 'demo-invite-token-1234567890abcdef',
      inviteExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  })

  await prisma.caseParticipation.upsert({
    where: { caseId_userId: { caseId: sampleCase.id, userId: alice.id } },
    update: {},
    create: { caseId: sampleCase.id, userId: alice.id, role: 'CLAIMANT' },
  })

  await prisma.caseParticipation.upsert({
    where: { caseId_userId: { caseId: sampleCase.id, userId: bob.id } },
    update: {},
    create: { caseId: sampleCase.id, userId: bob.id, role: 'RESPONDENT' },
  })

  await prisma.claim.upsert({
    where: { caseId_partyRole: { caseId: sampleCase.id, partyRole: 'CLAIMANT' } },
    update: {},
    create: {
      caseId: sampleCase.id,
      partyId: alice.id,
      partyRole: 'CLAIMANT',
      whatHappened: `We played 18 holes at Pebble Ridge Golf Club on Saturday March 7th. Before teeing off, Bob proposed a $300 Nassau bet at 5/5/5 with his handicap of 12 vs my handicap of 8. I shot 82 (net 74) and Bob shot 91 (net 79). I won all three bets — front 9, back 9, and overall. After the round Bob shook my hand and said "nice round, I'll Venmo you tomorrow." He has not paid.`,
      whenItHappened: 'March 7, 2025',
      whatWasAgreed: `$300 Nassau — $100 for front 9, $100 for back 9, $100 overall. Stroke play using GHIN handicaps. Bob offered the bet on the first tee.`,
      whatProofExists: `Scorecard signed by both of us. Text messages from Friday agreeing to the Nassau terms. Bob's Grint app showing his round score.`,
      requestedRemedy: 'Payment of $300 as agreed',
      desiredOutcome: `Bob pays the $300 he owes from the wager we both agreed to and he confirmed he lost.`,
    },
  })

  await prisma.claim.upsert({
    where: { caseId_partyRole: { caseId: sampleCase.id, partyRole: 'RESPONDENT' } },
    update: {},
    create: {
      caseId: sampleCase.id,
      partyId: bob.id,
      partyRole: 'RESPONDENT',
      whatHappened: `We did play Saturday and yes we had a Nassau. But Alice recorded my score incorrectly on the 7th hole — I made a 5, not a 7. That changes the front 9 result. Also the overall match should be void because Alice conceded my putt on 17 then tried to take it back. The $300 is way too much for a casual round between friends.`,
      whenItHappened: 'March 7, 2025',
      whatWasAgreed: `We agreed to a Nassau but I don't think we ever settled on exactly $300. I thought it was $100 total.`,
      whatProofExists: `My Grint app shows my actual score. No written agreement on the exact dollar amount.`,
      requestedRemedy: `At most I owe $50 for the back 9 if we agree on the correct scores.`,
      desiredOutcome: `A fair review of the scorecard. I'm happy to pay a fair amount but $300 is not what we agreed.`,
    },
  })

  await prisma.auditLog.create({
    data: {
      caseId: sampleCase.id,
      userId: alice.id,
      action: 'CASE_CREATED',
      details: JSON.stringify({ seeded: true }),
    },
  })

  console.log('Seed complete!')
  console.log('Demo accounts:')
  console.log('  alice@example.com / Password1')
  console.log('  bob@example.com / Password1')
  console.log(`Sample case ID: ${sampleCase.id}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
