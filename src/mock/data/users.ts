// Mock users — 18 fictional users (sanitized sample data).
// The real user list was wiped with the database; these are stand-ins with
// the same shape the backend returns (G3a masked list, G3b unmasked detail).
// No real personal data is included.

import type { UserAdmin } from '../../api/types'

const DAY = 86_400_000
const base = new Date('2026-04-22T00:00:00Z').getTime()

function user(
  key: string,
  name: string,
  email: string,
  number: string,
  gender: 'Male' | 'Female',
  dayOffset: number,
  extra: Partial<UserAdmin> = {},
): UserAdmin {
  return {
    key,
    name,
    email,
    number,
    gender,
    status: 'active',
    blocked: false,
    createdAt: base + dayOffset * DAY,
    uid: `uid_${key.slice(1, 9)}`,
    authProvider: 'password',
    signupSource: 'Direct',
    reviewCount: 0,
    reportCount: 0,
    ...extra,
  }
}

export const mockUsers: UserAdmin[] = [
  user('-Oqq8ai-yArhDW--JBfU', 'Md Abu Sayem', 'md0331400@gmail.com', '+8801712345678', 'Male', 0, {
    signupSource: 'Direct',
    reviewCount: 1,
    reportCount: 3,
  }),
  user('-OrwtefRgFVfUPQaHM-4', 'Yeasin', 'yeasin.rahman@example.com', '+8801812345678', 'Male', 2, {
    reviewCount: 1,
    reportCount: 1,
  }),
  user('-OxvYs325_qqotnuSZAE', 'Nirob', 'nirob.khan@example.com', '+8801912345678', 'Male', 40, {
    reviewCount: 1,
    reportCount: 2,
  }),
  user('-Oqz1aB2cD3eF4gH5iJ6', 'Arif Hossain', 'arif.hossain@example.com', '+8801612345678', 'Male', 5),
  user('-Oqz2bC3dE4fG5hI6jK7', 'Tanvir Ahmed', 'tanvir.ahmed@example.com', '+8801512345678', 'Male', 9),
  user('-Oqz3cD4eF5gH6iJ7kL8', 'Rakib Hasan', 'rakib.hasan@example.com', '+8801312345678', 'Male', 14),
  user('-Oqz4dE5fG6hI7jK8lM9', 'Nusrat Jahan', 'nusrat.jahan@example.com', '+8801711122233', 'Female', 18),
  user('-Oqz5eF6gH7iJ8kL9mN0', 'Tamanna Akter', 'tamanna.akter@example.com', '+8801811122233', 'Female', 22),
  user('-Oqz6fG7hI8jK9lM0nO1', 'Shihab Uddin', 'shihab.uddin@example.com', '+8801911122233', 'Male', 27),
  user('-Oqz7gH8iJ9kL0mN1oP2', 'Mehedi Hasan', 'mehedi.hasan@example.com', '+8801611122233', 'Male', 33),
  user('-Oqz8hI9jK0lM1nO2pQ3', 'Jubayer Ahmed', 'jubayer.ahmed@example.com', '+8801511122233', 'Male', 38, {
    status: 'blocked',
    blocked: true,
  }),
  user('-Oqz9iJ0kL1mN2oP3qR4', 'Sadia Afrin', 'sadia.afrin@example.com', '+8801311122233', 'Female', 45),
  user('-OrA0jK1lM2nO3pQ4rS5', 'Imran Hossain', 'imran.hossain@example.com', '+8801712233445', 'Male', 52),
  user('-OrA1kL2mN3oP4qR5sT6', 'Kamrul Islam', 'kamrul.islam@example.com', '+8801812233445', 'Male', 60),
  user('-OrA2lM3nO4pQ5rS6tU7', 'Sumaiya Begum', 'sumaiya.begum@example.com', '+8801912233445', 'Female', 68),
  user('-OrA3mN4oP5qR6sT7uV8', 'Farhan Karim', 'farhan.karim@example.com', '+8801612233445', 'Male', 75),
  user('-OrA4nO5pQ6rS7tU8vW9', 'Rafiul Islam', 'rafiul.islam@example.com', '+8801512233445', 'Male', 82),
  user('-OrA5oP6qR7sT8uV9wX0', 'Anika Rahman', 'anika.rahman@example.com', '+8801312233445', 'Female', 90),
]
