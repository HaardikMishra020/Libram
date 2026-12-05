import { PrismaService } from '../prisma/prisma.service';
import { SettingsController } from './settings';

it('shows the latest effective version of each setting', async () => {
  const rows = [
    { id: 'new', key: 'fine_per_day', value: '5.00' },
    { id: 'old', key: 'fine_per_day', value: '2.50' },
    { id: 'duration', key: 'loan_duration_days', value: '14' },
  ];
  const db = {
    settingVersion: { findMany: jest.fn().mockResolvedValue(rows) },
  } as unknown as PrismaService;

  expect(await new SettingsController(db).list()).toEqual([rows[0], rows[2]]);
});
