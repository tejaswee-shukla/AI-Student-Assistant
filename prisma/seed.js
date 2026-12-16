/**
 * Prisma seed file for ASA development database
 * Creates realistic development data for users, chats, and documents
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create sample users
  const user1 = await prisma.user.create({
    data: {
      email: 'student1@university.edu',
      name: 'Alice Student',
      image: '/images/avatar1.png',
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'student2@university.edu',
      name: 'Bob Learner',
      image: '/images/avatar2.png',
    },
  });

  const user3 = await prisma.user.create({
    data: {
      email: 'instructor@university.edu',
      name: 'Dr. Smith',
      image: '/images/avatar3.png',
    },
  });

  // Create sample chats
  const chat1 = await prisma.chat.create({
    data: {
      title: 'Math Study Group',
      description: 'Discussion group for calculus problems',
      user: { connect: { id: user1.id } },
    },
  });

  const chat2 = await prisma.chat.create({
    data: {
      title: 'History Discussion',
      description: 'Medieval history questions and answers',
      user: { connect: { id: user2.id } },
    },
  });

  const chat3 = await prisma.chat.create({
    data: {
      title: 'Science Lab',
      description: 'Physics and chemistry experiments',
      user: { connect: { id: user3.id } },
    },
  });

  // Create sample messages
  await prisma.message.createMany({
    data: [
      // Chat 1 messages
      { content: 'Does anyone have questions on calculus chapter 4?', role: 'user', chatId: chat1.id },
      { content: 'I\'m struggling with derivatives', role: 'user', chatId: chat1.id },
      { content: 'The power rule is dx/dx = n*x^(n-1)', role: 'assistant', chatId: chat1.id },
      { content: 'Thanks! That helps a lot', role: 'user', chatId: chat1.id },

      // Chat 2 messages
      { content: 'Who won the Battle of Hastings?', role: 'user', chatId: chat2.id },
      { content: 'William the Conqueror in 1066', role: 'assistant', chatId: chat2.id },
      { content: 'Great, thanks for the history fact!', role: 'user', chatId: chat2.id },

      // Chat 3 messages
      { content: 'What is the speed of light?', role: 'user', chatId: chat3.id },
      { content: '299,792,458 m/s in vacuum', role: 'assistant', chatId: chat3.id },
    ],
  });

  // Create sample documents
  await prisma.document.createMany({
    data: [
      { filename: 'calc_chapter4.pdf', originalName: 'Chapter 4 - Derivatives.pdf', path: '/docs/calc_chapter4.pdf', size: 245760, mimeType: 'application/pdf', chatId: chat1.id },
      { filename: 'history_battle.pdf', originalName: 'Battle of Hastings.pdf', path: '/docs/history_battle.pdf', size: 102400, mimeType: 'application/pdf', chatId: chat2.id },
      { filename: 'physics_constants.pdf', originalName: 'Physics Constants.pdf', path: '/docs/physics_constants.pdf', size: 51200, mimeType: 'application/pdf', chatId: chat3.id },
    ],
  });

  console.log('✅ Database seeded with sample users, chats, messages, and documents');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error('❌ Seeding failed:', e);
    await prisma.$disconnect();
    process.exit(1);
  });