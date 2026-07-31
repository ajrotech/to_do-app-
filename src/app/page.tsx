'use client';

import { useAuthStore } from '@/store/auth-store';
import { AuthForm } from '@/components/auth-form';
import { TaskBoard } from '@/components/task-board';

export default function Home() {
  const { user, token } = useAuthStore();

  if (!user || !token) {
    return <AuthForm />;
  }

  return <TaskBoard />;
}
