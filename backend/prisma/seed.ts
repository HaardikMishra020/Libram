import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaClient, PermissionScope } from '@prisma/client';

const prisma = new PrismaClient();

const permissionKeys = [
  'books.read',
  'books.create',
  'books.edit',
  'books.delete',
  'members.read',
  'members.create',
  'members.edit',
  'members.delete',
  'loans.read',
  'loans.manage',
  'loans.export',
  'settings.read',
  'settings.edit',
] as const;

const initialSettings: Record<string, string> = {
  loan_duration_days: '14',
  max_active_loans: '3',
  fine_per_day: '2.50',
  fine_currency: 'INR',
  login_max_failures: '5',
  login_lockout_minutes: '15',
  session_duration_minutes: '60',
  isbn_timeout_ms: '5000',
  isbn_retry_count: '2',
  isbn_retry_delay_ms: '500',
  cover_max_size_bytes: '2097152',
};

function requiredPassword(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 12) {
    throw new Error(`${name} must contain at least 12 characters`);
  }
  return value;
}

function seedUuid(number: number): string {
  return `00000000-0000-4000-8000-${number.toString(16).padStart(12, '0')}`;
}

async function main(): Promise<void> {
  // Validate before writing any seed records.
  const adminPassword = requiredPassword('SEED_ADMIN_PASSWORD');
  const librarianPassword = requiredPassword('SEED_LIBRARIAN_PASSWORD');
  const memberPassword = requiredPassword('SEED_MEMBER_PASSWORD');

  const [adminHash, librarianHash, memberHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(librarianPassword, 12),
    bcrypt.hash(memberPassword, 12),
  ]);

  await prisma.$transaction(async (tx) => {
    const roles = Object.fromEntries(
      await Promise.all(
        ['ADMIN', 'LIBRARIAN', 'MEMBER'].map(async (name) => {
          const landingScreen = name === 'LIBRARIAN' ? 'loans' : 'books';
          const role = await tx.role.upsert({
            where: { name },
            update: { landingScreen },
            create: { name, landingScreen },
          });
          return [name, role.id] as const;
        }),
      ),
    );

    const permissions = Object.fromEntries(
      await Promise.all(
        permissionKeys.map(async (key) => {
          const permission = await tx.permission.upsert({
            where: { key },
            update: {},
            create: { key },
          });
          return [key, permission.id] as const;
        }),
      ),
    );

    const grants: Array<{
      roleId: string;
      permissionId: string;
      scope: PermissionScope;
    }> = [];

    function grant(
      role: 'ADMIN' | 'LIBRARIAN' | 'MEMBER',
      key: (typeof permissionKeys)[number],
      scope: PermissionScope = PermissionScope.ALL,
    ): void {
      grants.push({
        roleId: roles[role],
        permissionId: permissions[key],
        scope,
      });
    }

    for (const key of permissionKeys) grant('ADMIN', key);

    for (const key of permissionKeys) {
      if (key !== 'settings.edit') grant('LIBRARIAN', key);
    }

    grant('MEMBER', 'books.read');
    grant('MEMBER', 'members.read', PermissionScope.OWN);
    grant('MEMBER', 'loans.read', PermissionScope.OWN);

    await tx.rolePermission.createMany({
      data: grants,
      skipDuplicates: true,
    });

    const accounts = [
      {
        email: 'admin@library.local',
        role: 'ADMIN',
        passwordHash: adminHash,
      },
      {
        email: 'librarian@library.local',
        role: 'LIBRARIAN',
        passwordHash: librarianHash,
      },
      ...[1, 2, 3].map((number) => ({
        email: `member${number}@library.local`,
        role: 'MEMBER',
        passwordHash: memberHash,
        fullName: `Sample Member ${number}`,
      })),
    ];

    for (const account of accounts) {
      const user = await tx.user.upsert({
        where: { email: account.email },
        update: {
          roleId: roles[account.role],
          passwordHash: account.passwordHash,
        },
        create: {
          email: account.email,
          roleId: roles[account.role],
          passwordHash: account.passwordHash,
        },
      });

      if ('fullName' in account && account.fullName) {
        await tx.member.upsert({
          where: { userId: user.id },
          update: { fullName: account.fullName },
          create: {
            userId: user.id,
            fullName: account.fullName,
          },
        });
      }
    }

    const effectiveAt = new Date('2020-01-01T00:00:00.000Z');
    for (const [key, value] of Object.entries(initialSettings)) {
      await tx.settingVersion.upsert({
        where: { key_version: { key, version: 1 } },
        update: {},
        create: { key, version: 1, value, effectiveAt },
      });
    }

    // Clearly labeled sample catalogue data; no fabricated ISBNs.
    await tx.book.createMany({
      data: Array.from({ length: 200 }, (_, index) => {
        const number = index + 1;
        return {
          id: seedUuid(number),
          title: `Sample Book ${number.toString().padStart(3, '0')}`,
          authors: ['Sample Author'],
          category: 'Sample',
        };
      }),
      skipDuplicates: true,
    });

    await tx.bookCopy.createMany({
      data: Array.from({ length: 400 }, (_, index) => {
        const bookNumber = Math.floor(index / 2) + 1;
        return {
          id: seedUuid(index + 1001),
          bookId: seedUuid(bookNumber),
          barcode: `SAMPLE-${(index + 1).toString().padStart(4, '0')}`,
        };
      }),
      skipDuplicates: true,
    });
  });

  console.log('Seeded 200 sample books, 400 copies, roles, users, and settings.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
